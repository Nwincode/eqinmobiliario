// Contenido del sitio → Preguntas frecuentes (diseño aprobado «Preguntas»). La lista por grupo, con «Aprobada» en cada
// fila (una sin respuesta no se aprueba: «Falta la respuesta») y, al tocar una, su ficha: pregunta y respuesta en
// español e inglés, grupo, «Destacada» (sale en el «?» del sitio) y borrar. Solo las aprobadas salen en el sitio, tal
// cual, al publicar. Guarda en preguntas/{id} (firestore.rules `preguntaValida`); lo puro está en admin/js/preguntas.js.
// La primera vez que se abre (sin meta/preguntas), el servidor pone las preguntas del borrador, todas sin aprobar
// (/api/sembrar-preguntas: el borrador va solo con esa función, no se publica). Arriba, el interruptor «Armar la página
// de preguntas frecuentes con las respuestas aprobadas» (settings/site → preguntas.armarPagina; apagado de inicio).
import { db, doc, getDoc, getDocs, setDoc, deleteDoc, collection, runTransaction, serverTimestamp } from './firebase.js';
import { h, toast, showError, nombreYDatos, badge, confirmDialog, spinner } from './ui.js';
import { markPending, session } from './session.js';
import { GRUPOS, grupoDe, faltaRespuesta, rellenar, marcasQueFaltan, publicas, destacadas, revisarPregunta, MAX_PREGUNTA, MAX_RESPUESTA, MIN_PAGINA } from './preguntas.js';
import { slugify } from './formato.js';

const ico = (cls) => h('span', { class: cls, 'aria-hidden': 'true' });
const orden = (a, b) => GRUPOS.findIndex((g) => g.id === a.grupo) - GRUPOS.findIndex((g) => g.id === b.grupo) || (a.orden || 0) - (b.orden || 0);

// Las del borrador, sin aprobar, una sola vez (la marca meta/preguntas no se vuelve a escribir: las reglas solo la crean).
// Sin marca, pone el borrador; con marca, solo si queda alguna «[completar» sin aprobar (el servidor la rellena si el
// borrador ya trae la respuesta: netlify/functions/sembrar-preguntas.mjs).
async function sembrar() {
	if ((await getDoc(doc(db, 'meta', 'preguntas'))).exists()
		&& !(await getDocs(collection(db, 'preguntas'))).docs.some((x) => !x.data().aprobada && String(x.data().respuesta || '').includes('[completar'))) return;
	const r = await fetch('/api/sembrar-preguntas', { method: 'POST', headers: { Authorization: `Bearer ${await session.user.getIdToken()}` } });
	if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'No se pudieron poner las preguntas del borrador.');
}

// Nombres de lo que falta en Contenido para que una respuesta salga (las llaves de admin/js/preguntas.js MARCAS).
const NOMBRE_MARCA = { telefono: 'el teléfono', correo: 'el correo', horario: 'el horario', redes: 'las redes' };

export function panelPreguntas(site = {}) {
	const raiz = h('div', { class: 'pq-adm' }, spinner());
	let lista = [], votos = {}, elegida = null;
	let armar = Boolean(site.preguntas && site.preguntas.armarPagina);
	const pagina = h('div', { class: 'pq-adm-pagina' });
	const listaEl = h('div', { class: 'pq-adm-lista' });
	const ficha = h('section', { class: 'card pq-adm-ficha', hidden: true });
	const nueva = h('button', { type: 'button', class: 'btn btn-primary btn-toque btn-icono', title: 'Nueva pregunta', 'aria-label': 'Nueva pregunta', onclick: () => abrir(null) }, ico('icon-plus'));

	async function guardar(id, datos, mensaje) {
		const error = revisarPregunta(datos);
		if (error) throw new Error(error);
		await setDoc(doc(db, 'preguntas', id), { ...datos, updatedAt: serverTimestamp() });
		await markPending('Preguntas frecuentes');
		if (mensaje) toast(mensaje);
	}

	function fila(q) {
		const falta = faltaRespuesta(q.respuesta);
		const v = votos[q.id] || {};
		const voto = (icono, n, nombre) => h('span', { class: 'pq-voto', title: nombre }, ico(icono), String(n || 0));
		// Aprobada pero no sale: le falta un dato de Contenido o no cabe entre las 8 destacadas del «?».
		const aviso = (texto) => h('span', { class: 'chip-falta' }, ico('icon-warning'), texto);
		const faltan = q.aprobada && !falta ? marcasQueFaltan(q.respuesta, site) : [];
		const marcas = falta ? [aviso('Falta la respuesta')]
			: [faltan.length ? aviso(`Falta ${faltan.map((k) => NOMBRE_MARCA[k]).join(' y ')} en Contenido`) : null,
				q.aprobada && q.destacada > 0 && !faltan.length && !enEl8.has(q.id) ? aviso('Solo salen 8 destacadas') : null,v.si || v.no ? [voto('icon-thumbs-o-up', v.si, 'Le sirvió'), voto('icon-thumbs-o-down', v.no, 'No le sirvió')] : null,
				q.preguntaEn && !faltaRespuesta(q.respuestaEn) ? badge('EN', 'light') : null];
		const vista = falta ? null : rellenar(q.respuesta, site, 'es') ?? q.respuesta;
		const sw = h('input', {
			class: 'form-check-input', type: 'checkbox', role: 'switch', checked: Boolean(q.aprobada), disabled: falta, 'aria-label': 'Aprobada',
			onclick: (e) => e.stopPropagation(),
			onchange: async (e) => {
				const input = e.currentTarget;
				input.disabled = true;
				try {
					const { id, ...datos } = q;
					await guardar(id, { ...datos, aprobada: input.checked }, input.checked ? 'Aprobada: sale en el sitio al publicar.' : 'Ya no sale en el sitio al publicar.');
					q.aprobada = input.checked;
					if (elegida === q.id) abrir(q);
				} catch (err) { input.checked = !input.checked; showError(err); }
				finally { input.disabled = false; }
			}
		});
		return h('div', {
			class: `pq-adm-fila${elegida === q.id ? ' pq-adm-elegida' : ''}`, role: 'button', tabindex: '0',
			onclick: () => abrir(q), onkeydown: (e) => { if (e.key === 'Enter') abrir(q); }
		},
		h('div', { class: 'pq-adm-txt' }, nombreYDatos(q.pregunta, vista, marcas)),
		h('label', { class: 'pq-adm-switch form-check form-switch', title: falta ? 'Sin respuesta no se puede aprobar' : 'Aprobada', onclick: (e) => e.stopPropagation() }, sw));
	}

	// Las destacadas que sí salen en el «?» (en alguna página): las demás llevan su aviso.
	let enEl8 = new Set();
	function pintarLista() {
		const salen = publicas(lista, site, 'es');
		enEl8 = new Set([...destacadas(salen, false), ...destacadas(salen, true)].map((q) => q.id));
		pintarPagina(salen.length);
		listaEl.replaceChildren(...GRUPOS.flatMap((g) => {
			const qs = lista.filter((q) => q.grupo === g.id);
			return qs.length ? [h('h3', { class: 'pq-adm-sec' }, g.es, h('span', {}, String(qs.length))), h('div', { class: 'pq-adm-filas' }, qs.map(fila))] : [];
		}));
	}

	// «Armar la página de preguntas frecuentes con las respuestas aprobadas»: apagado, /preguntas-frecuentes/ y /en/faq/
	// quedan con lo escrito en Páginas. Se enciende con MIN_PAGINA aprobadas o más (las que salen en el sitio).
	function pintarPagina(n) {
		const input = h('input', { class: 'form-check-input', type: 'checkbox', role: 'switch', id: 'pq-armar', checked: armar, disabled: !armar && n < MIN_PAGINA,
			'aria-describedby': 'pq-armar-nota',
			onchange: async (e) => {
				const sw = e.currentTarget;
				sw.disabled = true;
				try {
					await runTransaction(db, async (tx) => {
						const ref = doc(db, 'settings', 'site');
						const ahora = await tx.get(ref);
						const d = ahora.exists() ? ahora.data() : {};
						tx.set(ref, { ...d, preguntas: { ...(d.preguntas || {}), armarPagina: sw.checked }, updatedAt: serverTimestamp() });
					});
					armar = sw.checked;
					await markPending('Página de preguntas frecuentes');
					toast(armar ? 'Al publicar, la página de preguntas frecuentes sale con las aprobadas.' : 'Al publicar, la página de preguntas frecuentes vuelve a lo escrito en Páginas.');
				} catch (err) { sw.checked = !sw.checked; showError(err); }
				pintarPagina(n);
			}
		});
		pagina.replaceChildren(
			h('div', { class: 'form-check form-switch switch-fila mb-0' }, input, h('label', { class: 'form-check-label fw-semibold', for: 'pq-armar' }, 'Armar la página de preguntas frecuentes con las respuestas aprobadas')),
			h('p', { class: 'pq-adm-ayuda mb-0', id: 'pq-armar-nota' }, `Al encenderla, la página muestra solo las aprobadas (${n}) y lo escrito en Páginas deja de usarse, salvo la introducción.`));
	}

	// La ficha de una pregunta (null: una nueva). En la computadora va al lado de la lista; en el celular, en su lugar.
	function abrir(q) {
		elegida = q ? q.id : '';
		const d = q || { grupo: 'empresa', pregunta: '', respuesta: '', preguntaEn: '', respuestaEn: '', destacada: 0, aprobada: false };
		const campo = (etiqueta, nombre, filas, max) => h('label', { class: 'form-label pq-adm-campo' }, etiqueta,
			h('textarea', { class: 'form-control', name: nombre, rows: filas, maxlength: max }, d[nombre] || ''));
		const grupo = h('select', { class: 'form-select', name: 'grupo' }, GRUPOS.map((g) => h('option', { value: g.id, selected: g.id === d.grupo }, g.es)));
		const destacada = h('input', { class: 'form-check-input', type: 'checkbox', name: 'destacada', checked: d.destacada > 0 });
		const aprobada = h('input', { class: 'form-check-input', type: 'checkbox', role: 'switch', name: 'aprobada', checked: Boolean(d.aprobada) });
		const form = h('form', { class: 'pq-adm-form' },
			h('div', { class: 'pq-adm-cab' }, h('h2', { class: 'h5 mb-0' }, q ? 'Editar pregunta' : 'Nueva pregunta'),
				h('button', { type: 'button', class: 'btn-close', 'aria-label': 'Cerrar', title: 'Cerrar', onclick: cerrar })),
			h('div', { class: 'pq-adm-2' },
				h('label', { class: 'form-label pq-adm-campo' }, 'Grupo', grupo),
				h('label', { class: 'form-check pq-adm-check' }, destacada, h('span', { class: 'form-check-label' }, 'Destacada'))),
			campo('Pregunta', 'pregunta', 1, MAX_PREGUNTA),
			campo('Respuesta', 'respuesta', 6, MAX_RESPUESTA),
			campo('Pregunta en inglés', 'preguntaEn', 1, MAX_PREGUNTA),
			campo('Respuesta en inglés', 'respuestaEn', 6, MAX_RESPUESTA),
			h('div', { class: 'pq-adm-pie' },
				h('label', { class: 'form-check form-switch switch-fila mb-0 me-auto' }, aprobada, h('span', { class: 'form-check-label fw-semibold' }, 'Aprobada')),
				q ? h('button', { type: 'button', class: 'btn btn-outline-danger btn-toque btn-icono', title: 'Borrar', 'aria-label': 'Borrar', onclick: () => borrar(q) }, ico('icon-trash')) : null,
				h('button', { class: 'btn btn-primary' }, 'Guardar')));
		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			const f = Object.fromEntries(new FormData(form));
			const mismo = q && q.grupo === f.grupo;
			const delGrupo = lista.filter((x) => x.grupo === f.grupo && x.id !== elegida);
			const datos = {
				grupo: f.grupo, pregunta: f.pregunta.trim(), respuesta: f.respuesta.trim(), preguntaEn: f.preguntaEn.trim(), respuestaEn: f.respuestaEn.trim(),
				// Destacada: conserva su lugar; una nueva va al final de las destacadas de su grupo.
				destacada: destacada.checked ? (d.destacada > 0 && mismo ? d.destacada : Math.max(0, ...delGrupo.map((x) => x.destacada || 0)) + 1) : 0,
				orden: mismo ? d.orden : Math.max(0, ...delGrupo.map((x) => x.orden || 0)) + 1,
				aprobada: aprobada.checked
			};
			const boton = form.querySelector('.btn-primary');
			boton.disabled = true;
			try {
				let id = q ? q.id : slugify(datos.pregunta).slice(0, 40).replace(/-+$/, '') || 'pregunta';
				if (!q) while (lista.some((x) => x.id === id)) id = `${id}-2`;
				await guardar(id, datos, datos.aprobada ? 'Guardada: sale en el sitio al publicar.' : 'Guardada sin aprobar: no sale en el sitio.');
				const nuevo = { id, ...datos };
				lista = [...lista.filter((x) => x.id !== id), nuevo].sort(orden);
				pintarLista();
				abrir(nuevo);
			} catch (err) { showError(err); }
			finally { boton.disabled = false; }
		});
		// Sin respuesta, «Aprobada» no se puede encender (como en la fila).
		const respuesta = form.querySelector('[name="respuesta"]');
		const revisar = () => { aprobada.disabled = faltaRespuesta(respuesta.value); if (aprobada.disabled) aprobada.checked = false; };
		respuesta.addEventListener('input', revisar);
		revisar();
		ficha.replaceChildren(h('div', { class: 'card-body' }, form));
		ficha.hidden = false;
		raiz.classList.add('pq-adm-con-ficha');
		pintarLista();
	}

	function cerrar() {
		elegida = null;
		ficha.hidden = true;
		raiz.classList.remove('pq-adm-con-ficha');
		pintarLista();
	}

	async function borrar(q) {
		if (!await confirmDialog(`¿Borrar «${q.pregunta}»?${q.aprobada ? ' Deja de salir en el sitio al publicar.' : ''}`, { okText: 'Borrar' })) return;
		try {
			await deleteDoc(doc(db, 'preguntas', q.id));
			await markPending('Preguntas frecuentes');
			lista = lista.filter((x) => x.id !== q.id);
			toast('Pregunta borrada.');
			cerrar();
		} catch (err) { showError(err); }
	}

	(async () => {
		try {
			await sembrar();
			const [qs, vs] = await Promise.all([getDocs(collection(db, 'preguntas')), getDocs(collection(db, 'votosPreguntas')).catch(() => null)]);
			lista = qs.docs.map((x) => ({ id: x.id, ...x.data() })).map(({ updatedAt, ...q }) => ({ ...q, grupo: grupoDe(q.grupo).id })).sort(orden);
			votos = Object.fromEntries((vs ? vs.docs : []).map((x) => [x.id, x.data()]));
			raiz.replaceChildren(
				h('div', { class: 'pq-adm-col' },
					h('div', { class: 'pq-adm-tit' }, h('p', { class: 'pq-adm-ayuda mb-0' }, 'Solo las aprobadas salen en el sitio, tal cual. «Falta la respuesta»: preguntas que tú escribiste y aún no respondes.'), nueva),
					pagina,
					listaEl),
				ficha);
			pintarLista();
		} catch (err) {
			raiz.replaceChildren(h('p', { class: 'text-danger mb-0' }, 'No se pudieron leer las preguntas.'));
			showError(err);
		}
	})();
	return raiz;
}
