// Búsqueda por frase del sitio (Netlify Functions v2). POST /api/buscar-frase { frase, operacion?, tipo?, zona? } →
// { filtros } con la forma del estado del buscador (admin/js/buscador.js). Sin sesión. La página solo dice su operación,
// tipo o zona fijos; las listas permitidas las arma el servidor con las casas publicadas.
// Solo corre si está encendida en Contenido (settings/site → ia.busquedaFrase, leída aquí y no de quien llama) y con
// la llave de su IA en Netlify (ANTHROPIC_API_KEY, o DEEPSEEK_API_KEY con IA_PROVEEDOR=deepseek: netlify/lib/ia-cliente.mjs). Las reglas y la revisión de lo que responde la IA: netlify/lib/buscar-frase.mjs.
// Cualquier falla responde un error sin texto de la IA: el sitio dice una sola línea y los filtros siguen funcionando.
import { clientFrase, MODEL_FRASE, Anthropic, iaFraseConfigurada } from '../lib/ia-cliente.mjs';
import { json } from '../lib/auth.mjs';
import { leerPublico, donde } from '../lib/firestore.mjs';
import { escrituraConfigurada } from '../lib/firestore-escritura.mjs';
import siteConfig from '../../site.config.json' with { type: 'json' };
import { limitadorDurable, limitadorContador, ipDe } from '../lib/limite.mjs';
import { seOfrece, esDePrueba } from '../../admin/js/estados.js';
import { fraseValida, paginaDe, casaParaListas, listasDe, filtrosDeFrase } from '../lib/buscar-frase.mjs';

// Topes de gasto (cada frase es una llamada a la IA que se paga). Se cambian aquí. Todos en la base (sin la cuenta de
// escritura, la función no corre: un tope en memoria no aguanta a varias instancias).
export const TOPES = { porIpPorMinuto: 8, porIpPorHora: 30, porIpPorDia: 60, porHoraEnElSitio: 300, porDiaEnElSitio: 2000 };
const HORA = 3_600_000, DIA = 24 * HORA;
// Por IP: ráfagas (por minuto) y una sola IP no se acaba el cupo del sitio (por hora y por día).
const porIp = limitadorDurable('buscar-frase-ip', TOPES.porIpPorMinuto, 60_000, { siFalla: 'memoria' });
const porIpHora = limitadorContador('buscar-frase-ip-hora', TOPES.porIpPorHora, HORA);
const porIpDia = limitadorContador('buscar-frase-ip-dia', TOPES.porIpPorDia, DIA);
// Todo el sitio, por hora y por día (contadores sin choques: una ráfaga queda contada). Al llegar al tope, lo dicen el
// registro y «Estado del sistema».
const porHora = limitadorContador('buscar-frase-sitio', TOPES.porHoraEnElSitio, HORA, { avisar: true });
const porDia = limitadorContador('buscar-frase-sitio-dia', TOPES.porDiaEnElSitio, DIA, { avisar: true });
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

// Las casas publicadas que muestran los listados (las mismas que el build: se ofrecen, no son de prueba y no son por
// noche de un socio pausado por mora: los de /pausados.txt, que publica el build), solo con lo que piden las listas. Se
// recuerdan 5 minutos por instancia; pedidos a la vez comparten la misma lectura. Si no se pueden leer, se lanza (503).
const CAMPOS = ['operacion', 'tipo', 'zona', 'ciudad', 'departamento', 'direccion', 'amenidades', 'publicado', 'estado', 'titulo', '_prueba', 'demo', 'propietarioId'];
const SITE_URL = siteConfig.siteUrl.replace(/\/$/, '');
async function pausadosPublicados() {
	try {
		const r = await fetch(`${SITE_URL}/pausados.txt`, { signal: AbortSignal.timeout(2_000) });
		return r.ok ? new Set((await r.text()).trim().split(',').filter(Boolean)) : new Set();
	} catch {
		return new Set();
	}
}
let catalogo = { hasta: 0, casas: null, leyendo: null };
function casasPublicadas() {
	if (catalogo.casas && Date.now() < catalogo.hasta) return Promise.resolve(catalogo.casas);
	if (catalogo.leyendo) return catalogo.leyendo;
	catalogo.leyendo = Promise.all([donde('properties', 'publicado', true, { campos: CAMPOS }), pausadosPublicados()])
		.then(([docs, pausados]) => {
			const casas = docs.filter((p) => seOfrece(p) && !esDePrueba(p) && !(p.operacion === 'vacacional' && pausados.has(p.propietarioId))).map(casaParaListas);
			catalogo = { hasta: Date.now() + 5 * 60_000, casas, leyendo: null };
			return casas;
		})
		.finally(() => { catalogo.leyendo = null; });
	return catalogo.leyendo;
}

export default async (req, context) => {
	if (req.method !== 'POST') return json(405, ERROR);
	if (!iaFraseConfigurada() || !escrituraConfigurada()) return json(503, ERROR);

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
	const ip = ipDe(req, context);
	if (await porIp(ip) || await porIpHora(ip) || await porIpDia(ip)) return json(429, ERROR);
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
		const { filtros } = await filtrosDeFrase(clientFrase, MODEL_FRASE, frase, listas);
		return filtros ? json(200, { filtros }) : json(422, ERROR);
	} catch (err) {
		if (err instanceof Anthropic.APIConnectionTimeoutError) return json(504, ERROR);
		if (err instanceof Anthropic.RateLimitError) return json(429, ERROR);
		// Llave mala, saldo agotado o modelo que ya no existe: que quede en el registro de Netlify (sin el texto de la IA).
		if (err instanceof Anthropic.APIError) { console.error(`Buscar frase (IA ${MODEL_FRASE}):`, err.status || '', err.constructor.name); return json(502, ERROR); }
		console.error('Buscar frase:', err);
		return json(500, ERROR);
	}
};

export const config = { path: '/api/buscar-frase' };
