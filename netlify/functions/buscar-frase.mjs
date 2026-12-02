// Búsqueda por frase del sitio (Netlify Functions v2). POST /api/buscar-frase { frase, operacion?, tipo?, zona? } →
// { filtros } con la forma del estado del buscador (admin/js/buscador.js). Sin sesión. La página solo dice su operación,
// tipo o zona fijos; las listas permitidas las arma el servidor con las casas publicadas.
// Solo corre si está encendida en Contenido (settings/site → ia.busquedaFrase, leída aquí y no de quien llama) y con
// ANTHROPIC_API_KEY en Netlify. Las reglas y la revisión de lo que responde la IA: netlify/lib/buscar-frase.mjs.
// Cualquier falla responde un error sin texto de la IA: el sitio dice una sola línea y los filtros siguen funcionando.
import { client, MODEL_FRASE, Anthropic, iaConfigurada } from '../lib/ia-cliente.mjs';
import { json } from '../lib/auth.mjs';
import { leerPublico, donde } from '../lib/firestore.mjs';
import { limitadorDurable, limitadorContador, ipDe } from '../lib/limite.mjs';
import { seOfrece, esDePrueba } from '../../admin/js/estados.js';
import { fraseValida, paginaDe, casaParaListas, listasDe, filtrosDeFrase } from '../lib/buscar-frase.mjs';

// Topes de gasto (cada frase es una llamada a la IA que se paga). Se cambian aquí.
export const TOPES = { porIpPorMinuto: 8, porHoraEnElSitio: 300, porDiaEnElSitio: 2000 };
// Por IP, en la base (lo comparten las instancias; si la base falla, cuenta el de memoria).
const porIp = limitadorDurable('buscar-frase-ip', TOPES.porIpPorMinuto, 60_000, { siFalla: 'memoria' });
// Todo el sitio: por hora (contador sin choques: una ráfaga queda contada) y por día (como solicitud-sin-prueba-sitio).
// Al llegar al tope, lo dicen el registro y «Estado del sistema».
const porHora = limitadorContador('buscar-frase-sitio', TOPES.porHoraEnElSitio, 3_600_000, { avisar: true });
const porDia = limitadorDurable('buscar-frase-sitio-dia', TOPES.porDiaEnElSitio, 24 * 3_600_000, { avisar: true });
// El pedido: una frase y la operación, tipo y zona de la página.
const MAX_PEDIDO = 1_024;
const ERROR = { error: 'No pude entender la frase: usa los filtros' };

// Encendida en Contenido. Se recuerda 5 minutos por instancia.
let activa = { hasta: 0, si: false };
async function encendida() {
	if (Date.now() < activa.hasta) return activa.si;
	const site = await leerPublico('settings/site').catch(() => null);
	activa = { hasta: Date.now() + 5 * 60_000, si: Boolean(site?.ia?.busquedaFrase) };
	return activa.si;
}

// Las casas publicadas que muestran los listados (las mismas que el build: se ofrecen y no son de prueba), solo con lo
// que piden las listas. Se recuerdan 5 minutos por instancia. Si no se pueden leer, se lanza (503).
let catalogo = { hasta: 0, casas: null };
async function casasPublicadas() {
	if (catalogo.casas && Date.now() < catalogo.hasta) return catalogo.casas;
	const casas = (await donde('properties', 'publicado', true)).filter((p) => seOfrece(p) && !esDePrueba(p)).map(casaParaListas);
	catalogo = { hasta: Date.now() + 5 * 60_000, casas };
	return casas;
}

export default async (req, context) => {
	if (req.method !== 'POST') return json(405, ERROR);
	if (!iaConfigurada()) return json(503, ERROR);

	let body;
	try {
		const crudo = await req.text();
		if (crudo.length > MAX_PEDIDO) return json(413, ERROR);
		body = JSON.parse(crudo);
	} catch {
		return json(400, ERROR);
	}
	const frase = fraseValida(body?.frase);
	const pagina = paginaDe(body);
	if (!frase || !pagina) return json(400, ERROR);
	if (!(await encendida())) return json(403, ERROR);
	// Los topes, antes de leer nada más y de llamar a la IA.
	if (await porIp(ipDe(req, context))) return json(429, ERROR);
	if (await porHora('todas')) return json(429, ERROR);
	if (await porDia('todas')) return json(429, ERROR);

	let listas;
	try {
		listas = listasDe(await casasPublicadas(), pagina);
	} catch (err) {
		console.error('Buscar frase (casas publicadas):', err.message);
		return json(503, ERROR);
	}

	try {
		const { filtros } = await filtrosDeFrase(client, MODEL_FRASE, frase, listas);
		return filtros ? json(200, { filtros }) : json(422, ERROR);
	} catch (err) {
		if (err instanceof Anthropic.APIConnectionTimeoutError) return json(504, ERROR);
		if (err instanceof Anthropic.RateLimitError) return json(429, ERROR);
		if (err instanceof Anthropic.APIError) return json(502, ERROR);
		console.error('Buscar frase:', err);
		return json(500, ERROR);
	}
};

export const config = { path: '/api/buscar-frase' };
