// «Preguntas»: las preguntas frecuentes que el equipo escribe y aprueba (Contenido → Preguntas frecuentes). Puro: lo usan
// el panel (admin/js/preguntas-panel.js), el build (scripts/build.mjs: el «?» de cada página, /feeds/preguntas-{es,en}.json
// y las páginas de preguntas frecuentes) y el servidor (netlify/lib/pregunta.mjs: la lista que ve la IA).
// Cada una vive en preguntas/{id}: { grupo, pregunta, respuesta, preguntaEn, respuestaEn, destacada (0 = no; 1, 2… su
// orden entre las destacadas), orden, aprobada }. Las reglas dejan leer al público solo las aprobadas y no dejan aprobar
// una sin respuesta (firestore.rules `preguntaValida`).
import { horarioEn } from './formato.js';

export const GRUPOS = [
	{ id: 'noche', es: 'Reservar por noche', en: 'Nightly stays' },
	{ id: 'comprar', es: 'Comprar o rentar', en: 'Buy or rent' },
	{ id: 'publicar', es: 'Publicar tu propiedad', en: 'List your property' },
	{ id: 'empresa', es: 'La empresa y contacto', en: 'About us and contact' }
];
export const grupoDe = (id) => GRUPOS.find((g) => g.id === id) || GRUPOS[GRUPOS.length - 1];
// Topes de cada texto (los mismos en firestore.rules `preguntaValida`).
export const MAX_PREGUNTA = 200;
export const MAX_RESPUESTA = 2000;
// Las destacadas que salen en el «?»: 8, con lo de la página primero (en una casa por noche, lo de reservar).
export const DESTACADAS = 8;
// La página de preguntas frecuentes se arma con las aprobadas solo con el interruptor encendido y al menos estas.
export const MIN_PAGINA = 2;
const ORDEN = { noche: ['noche', 'empresa', 'comprar', 'publicar'], otra: ['comprar', 'publicar', 'empresa', 'noche'] };

// Sin respuesta, o con un hueco «[completar: …]» del borrador: no se puede aprobar.
export const faltaRespuesta = (texto) => !String(texto || '').trim() || /\[completar|\[to complete/i.test(String(texto));

// Lo que sale de Contenido → Contacto y redes, puesto al publicar: {telefono}, {correo}, {horario} y {redes}. Si falta el
// dato, null (esa respuesta no sale hasta que se llene).
// Lo que falta en Contenido para que salga una respuesta con llaves: ['redes'], [] si no falta nada.
export function marcasQueFaltan(texto, site = {}, lang = 'es') {
	return [...new Set([...String(texto || '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].filter((k) => MARCAS.includes(k) && rellenar(`{${k}}`, site, lang) === null);
}

// Las respuestas son texto simple: el formato de Markdown que se cuele (**negrita**, [enlace](url), # título, `código`)
// se quita, para que el «?», la página y sus datos para Google digan exactamente lo mismo.
export const textoSimple = (t) => String(t || '')
	.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
	.replace(/(\*\*|__|`)/g, '')
	.replace(/^\s{0,3}#{1,6}\s+/gm, '')
	.replace(/^\s{0,3}[*+-]\s+/gm, '');

const REDES = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['linkedin', 'LinkedIn'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']];
export const MARCAS = ['telefono', 'correo', 'horario', 'redes'];
export function rellenar(texto, site = {}, lang = 'es') {
	const c = site.contacto || {}, r = site.redes || {};
	const redes = REDES.filter(([k]) => String(r[k] || '').trim()).map(([, n]) => n);
	const y = lang === 'en' ? ' and ' : ' y ';
	const horario = String(c.horario || '').trim();
	const valores = {
		telefono: String(c.telefono || '').trim(),
		correo: String(c.email || '').trim(),
		horario: horario && (lang === 'en' ? horarioEn(horario) : horario.charAt(0).toLowerCase() + horario.slice(1)),
		redes: redes.length > 1 ? `${redes.slice(0, -1).join(', ')}${y}${redes.at(-1)}` : redes[0] || ''
	};
	let falta = false;
	const fuera = String(texto || '').replace(/\{(\w+)\}/g, (m, k, i, todo) => {
		if (!MARCAS.includes(k)) return m;
		if (!valores[k]) falta = true;
		// «… 6:00 p.m.» al final de la frase: un solo punto.
		return todo[i + m.length] === '.' && valores[k].endsWith('.') ? valores[k].slice(0, -1) : valores[k];
	});
	return falta ? null : fuera;
}

const texto = (v, max) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : '');
// Las aprobadas de un idioma, listas para el sitio: [{ id, g, p, r, d }] en el orden de los grupos y de `orden`. En
// inglés, solo las que tienen su pregunta y su respuesta en inglés. Un documento mal formado no sale (no tumba el build).
export function publicas(docs = [], site = {}, lang = 'es') {
	const en = lang === 'en';
	const grupos = GRUPOS.map((g) => g.id);
	return (Array.isArray(docs) ? docs : [])
		.filter((q) => q && q.aprobada === true && typeof q.id === 'string')
		.map((q) => {
			const p = textoSimple(texto(en ? q.preguntaEn : q.pregunta, MAX_PREGUNTA));
			const crudo = texto(en ? q.respuestaEn : q.respuesta, MAX_RESPUESTA);
			const r = crudo && !faltaRespuesta(crudo) ? rellenar(textoSimple(crudo), site, lang) : null;
			return p && r ? { id: q.id, g: grupos.includes(q.grupo) ? q.grupo : 'empresa', p, r, d: Number(q.destacada) > 0 ? Number(q.destacada) : 0, o: Number(q.orden) || 0 } : null;
		})
		.filter(Boolean)
		.sort((a, b) => grupos.indexOf(a.g) - grupos.indexOf(b.g) || a.o - b.o)
		.map(({ o, ...q }) => q);
}

// Las 8 del «?» de una página: las destacadas, con los grupos de esa página primero.
export function destacadas(lista = [], noche = false) {
	return (noche ? ORDEN.noche : ORDEN.otra).flatMap((g) => lista.filter((q) => q.g === g && q.d).sort((a, b) => a.d - b.d)).slice(0, DESTACADAS);
}

// La página de preguntas frecuentes armada con las aprobadas: la introducción que ya tenía (lo de antes del primer «##»)
// y cada pregunta con su respuesta, en el orden de los grupos, con el mismo formato que la escrita a mano («## pregunta»).
// Así la página y sus datos para Google (FAQPage) dicen lo mismo que el «?».
export function contenidoFaq(introDe, lista) {
	const intro = String(introDe || '').split(/^##\s+/m)[0].trim();
	// Cada renglón de la respuesta, su párrafo (como se ve en el «?»).
	return [intro, ...lista.map((q) => `## ${q.p}\n\n${q.r.split('\n').filter((x) => x.trim()).join('\n\n')}`)].filter(Boolean).join('\n\n');
}

// Lo que el panel revisa antes de guardar (las reglas revisan lo mismo). '' si está bien.
export function revisarPregunta(q = {}) {
	if (!String(q.pregunta || '').trim()) return 'Escribe la pregunta.';
	for (const [k, max, nombre] of [['pregunta', MAX_PREGUNTA, 'La pregunta'], ['preguntaEn', MAX_PREGUNTA, 'La pregunta en inglés'], ['respuesta', MAX_RESPUESTA, 'La respuesta'], ['respuestaEn', MAX_RESPUESTA, 'La respuesta en inglés']]) {
		if (String(q[k] || '').length > max) return `${nombre} es muy larga (máximo ${max.toLocaleString('en-US')} letras).`;
	}
	if (q.aprobada && faltaRespuesta(q.respuesta)) return 'Sin respuesta no se puede aprobar.';
	return '';
}
