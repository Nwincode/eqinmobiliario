// «Preguntas» del sitio (Netlify Functions v2), sin sesión:
//  POST /api/pregunta { pregunta, lang } → { id } de la pregunta aprobada que la responde, o 422 si ninguna. La IA solo
//    elige un id de la lista (netlify/lib/pregunta.mjs); la página muestra la respuesta aprobada que ya trae. Solo corre
//    encendida en Contenido → Herramientas (settings/site → ia.respuestasPreguntas, leída aquí) y con la llave de su IA (netlify/lib/ia-cliente.mjs).
//  POST /api/pregunta-voto { id, voto: 'si' | 'no' } → 204. «¿Te sirvió?»: suma 1 a votosPreguntas/{id} (anónimo; una
//    vez por respuesta y por IP al día, y con topes). No necesita la IA.
// Sin la cuenta de escritura, 503: los topes viven en la base (uno en memoria no aguanta a varias instancias).
// Cualquier falla responde la línea fija, sin texto de la IA: el sitio muestra la lista y el WhatsApp.
import { clientFrase, MODEL_FRASE, Anthropic, iaFraseConfigurada } from '../lib/ia-cliente.mjs';
import { json } from '../lib/auth.mjs';
import { leerPublico, donde } from '../lib/firestore.mjs';
import { escrituraConfigurada, sumar } from '../lib/firestore-escritura.mjs';
import { limitadorDurable, limitadorContador, ipDe } from '../lib/limite.mjs';
import { preguntaValida, idiomaDe, listaParaIA, idDePregunta } from '../lib/pregunta.mjs';

// Topes de gasto (cada pregunta es una llamada a la IA que se paga). Los mismos números que la búsqueda por frase
// (netlify/functions/buscar-frase.mjs), con contadores propios: una no le gasta el cupo a la otra. Se cambian aquí.
export const TOPES = { porIpPorMinuto: 8, porIpPorHora: 30, porIpPorDia: 60, porHoraEnElSitio: 300, porDiaEnElSitio: 2000 };
// «¿Te sirvió?»: una vez por respuesta y por IP al día; 30 votos por IP al día; 1,000 en el sitio al día.
export const TOPES_VOTO = { porIpPorDia: 30, porDiaEnElSitio: 1000 };
const HORA = 3_600_000, DIA = 24 * HORA;
const porIp = limitadorDurable('pregunta-ip', TOPES.porIpPorMinuto, 60_000, { siFalla: 'memoria' });
const porIpHora = limitadorContador('pregunta-ip-hora', TOPES.porIpPorHora, HORA);
const porIpDia = limitadorContador('pregunta-ip-dia', TOPES.porIpPorDia, DIA);
const porHora = limitadorContador('pregunta-sitio', TOPES.porHoraEnElSitio, HORA, { avisar: true });
const porDia = limitadorContador('pregunta-sitio-dia', TOPES.porDiaEnElSitio, DIA, { avisar: true });
const votoUno = limitadorContador('pregunta-voto-uno', 1, DIA);
const votoIp = limitadorContador('pregunta-voto-ip', TOPES_VOTO.porIpPorDia, DIA);
const votoSitio = limitadorContador('pregunta-voto-sitio', TOPES_VOTO.porDiaEnElSitio, DIA, { avisar: true });
const MAX_PEDIDO = 1_024;
const ERROR = { error: 'No encontramos esa respuesta.' };
const ID_OK = /^[a-z0-9-]{1,60}$/;

// Lo de Contenido (encendida y el contacto, para saber qué respuestas salen), recordado 5 minutos por instancia, como en
// la búsqueda por frase: si no se puede leer, cuenta como apagada.
let ajuste = { hasta: 0, site: {} };
async function contenido() {
	if (Date.now() < ajuste.hasta) return ajuste.site;
	ajuste = { hasta: Date.now() + 5 * 60_000, site: (await leerPublico('settings/site').catch(() => null)) || {} };
	return ajuste.site;
}
// Las aprobadas, recordadas 5 minutos por instancia; pedidos a la vez comparten la misma lectura. Si no se pueden leer,
// se lanza (503).
let catalogo = { hasta: 0, docs: null, leyendo: null };
function aprobadas() {
	if (catalogo.docs && Date.now() < catalogo.hasta) return Promise.resolve(catalogo.docs);
	if (catalogo.leyendo) return catalogo.leyendo;
	catalogo.leyendo = donde('preguntas', 'aprobada', true)
		.then((docs) => {
			catalogo = { hasta: Date.now() + 5 * 60_000, docs, leyendo: null };
			return docs;
		})
		.finally(() => { catalogo.leyendo = null; });
	return catalogo.leyendo;
}

async function cuerpo(req) {
	const crudo = await req.text();
	if (crudo.length > MAX_PEDIDO) return { status: 413 };
	try { return { body: JSON.parse(crudo) }; } catch { return { status: 400 }; }
}

async function votar(req, context) {
	if (!escrituraConfigurada()) return json(503, ERROR);
	const { body, status } = await cuerpo(req);
	if (status) return json(status, ERROR);
	const id = typeof body?.id === 'string' && ID_OK.test(body.id) ? body.id : '';
	const voto = body?.voto;
	if (!id || !['si', 'no'].includes(voto)) return json(400, ERROR);
	// Solo de una pregunta aprobada, antes de contar nada en la base (un id inventado no escribe nada).
	try {
		if (!(await aprobadas()).some((q) => q.id === id)) return json(404, ERROR);
	} catch (err) {
		console.error('Pregunta (voto, aprobadas):', err.message);
		return json(503, ERROR);
	}
	const ip = ipDe(req, context);
	if (await votoUno(`${ip}:${id}`) || await votoIp(ip) || await votoSitio('todas')) return json(429, ERROR);
	try {
		await sumar([{ ruta: `votosPreguntas/${id}`, n: 1, campo: voto }]);
		return new Response(null, { status: 204 });
	} catch (err) {
		console.error('Pregunta (voto):', err.message);
		return json(503, ERROR);
	}
}

export default async (req, context) => {
	if (req.method !== 'POST') return json(405, ERROR);
	if (new URL(req.url).pathname === '/api/pregunta-voto') return votar(req, context);
	if (!iaFraseConfigurada() || !escrituraConfigurada()) return json(503, ERROR);
	const { body, status } = await cuerpo(req);
	if (status) return json(status, ERROR);
	const pregunta = preguntaValida(body?.pregunta);
	const lang = idiomaDe(body?.lang);
	if (!pregunta || !lang) return json(400, ERROR);

	const site = await contenido();
	if (!site.ia?.respuestasPreguntas) return json(403, ERROR);
	// Los topes, antes de leer las aprobadas y de llamar a la IA.
	const ip = ipDe(req, context);
	if (await porIp(ip) || await porIpHora(ip) || await porIpDia(ip)) return json(429, ERROR);
	if (await porHora('todas')) return json(429, ERROR);
	if (await porDia('todas')) return json(429, ERROR);
	let lista;
	try {
		lista = listaParaIA(await aprobadas(), site, lang);
	} catch (err) {
		console.error('Pregunta (aprobadas):', err.message);
		return json(503, ERROR);
	}

	try {
		const { id } = await idDePregunta(clientFrase, MODEL_FRASE, pregunta, lista);
		return id ? json(200, { id }) : json(422, ERROR);
	} catch (err) {
		if (err instanceof Anthropic.APIConnectionTimeoutError) return json(504, ERROR);
		if (err instanceof Anthropic.RateLimitError) return json(429, ERROR);
		// Llave mala, saldo agotado o modelo que ya no existe: que quede en el registro de Netlify (sin el texto de la IA).
		if (err instanceof Anthropic.APIError) { console.error(`Pregunta (IA ${MODEL_FRASE}):`, err.status || '', err.constructor.name); return json(502, ERROR); }
		console.error('Pregunta:', err);
		return json(500, ERROR);
	}
};

export const config = { path: ['/api/pregunta', '/api/pregunta-voto'] };
