// Búsqueda por frase del sitio (Netlify Functions v2). POST /api/buscar-frase { frase, lugares, residenciales,
// operaciones, tipos } → { filtros } con la forma del estado del buscador (admin/js/buscador.js). Sin sesión.
// Solo corre si está encendida en Contenido (settings/site → ia.busquedaPublica, leída aquí y no de quien llama) y con
// ANTHROPIC_API_KEY en Netlify. Las reglas y la revisión de lo que responde la IA: netlify/lib/buscar-frase.mjs.
// Cualquier falla responde un error sin texto de la IA: el sitio dice una sola línea y los filtros siguen funcionando.
import { client, MODEL, Anthropic, iaConfigurada } from '../lib/ia-cliente.mjs';
import { json } from '../lib/auth.mjs';
import { leerPublico } from '../lib/firestore.mjs';
import { limitador, ipDe } from '../lib/limite.mjs';
import { fraseValida, listasDe, filtrosDeFrase } from '../lib/buscar-frase.mjs';

// Por IP y por instancia: 8 frases por minuto (frena ráfagas; un pedido rechazado no cuenta).
const porIp = limitador(8, 60_000);
// El pedido: la frase y las listas de lugares y residenciales de la página, nunca más.
const MAX_PEDIDO = 24_000;

// Encendida en Contenido. Se recuerda 5 minutos por instancia.
let activa = { hasta: 0, si: false };
async function encendida() {
	if (Date.now() < activa.hasta) return activa.si;
	const site = await leerPublico('settings/site').catch(() => null);
	activa = { hasta: Date.now() + 5 * 60_000, si: Boolean(site?.ia?.busquedaPublica) };
	return activa.si;
}

export default async (req, context) => {
	if (req.method !== 'POST') return json(405, { error: 'Método no permitido' });
	if (!iaConfigurada()) return json(503, { error: 'Sin IA' });
	if (!(await encendida())) return json(403, { error: 'Apagada' });
	if (porIp(ipDe(req, context))) return json(429, { error: 'Demasiadas' });

	let body;
	try {
		const crudo = await req.text();
		if (crudo.length > MAX_PEDIDO) return json(413, { error: 'Demasiado largo' });
		body = JSON.parse(crudo);
	} catch {
		return json(400, { error: 'Inválido' });
	}
	const frase = fraseValida(body?.frase);
	if (!frase) return json(400, { error: 'Frase inválida' });
	const listas = listasDe(body);

	try {
		const { filtros } = await filtrosDeFrase(client, MODEL, frase, listas);
		return filtros ? json(200, { filtros }) : json(422, { error: 'Sin filtros' });
	} catch (err) {
		if (err instanceof Anthropic.APIConnectionTimeoutError) return json(504, { error: 'Tardó' });
		if (err instanceof Anthropic.RateLimitError) return json(429, { error: 'Ocupada' });
		if (err instanceof Anthropic.APIError) return json(502, { error: 'Error de la IA' });
		console.error('Buscar frase:', err);
		return json(500, { error: 'Error' });
	}
};

export const config = { path: '/api/buscar-frase' };
