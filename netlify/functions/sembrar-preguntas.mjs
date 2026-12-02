// POST /api/sembrar-preguntas (con la sesión del administrador): pone, una sola vez, las preguntas del borrador
// (netlify/lib/preguntas-borrador.json, que va solo con esta función: no se publica en el sitio) en preguntas/{id}, todas
// sin aprobar. La marca meta/preguntas se escribe en la misma transacción: si ya existe, no hace nada. Lo llama el panel
// al abrir Contenido → Preguntas frecuentes (admin/js/preguntas-panel.js) cuando no hay marca.
// Ya puestas: las del borrador con `rellenar` (respuestas que el dueño dictó después) cambian su respuesta solo si la
// guardada sigue sin aprobar y con «[completar»; lo que él ya escribió o aprobó no se toca.
import { json, staffUser } from '../lib/auth.mjs';
import { transaccion, escrituraConfigurada } from '../lib/firestore-escritura.mjs';
import borrador from '../lib/preguntas-borrador.json' with { type: 'json' };

const CAMPOS = ['grupo', 'pregunta', 'respuesta', 'preguntaEn', 'respuestaEn', 'destacada', 'orden'];

export default async (req) => {
	if (req.method !== 'POST') return json(405, { error: 'Método no permitido.' });
	let quien;
	try { quien = await staffUser(req); } catch { quien = null; }
	if (!quien?.admin) return json(403, { error: 'Solo el administrador.' });
	if (!escrituraConfigurada()) return json(503, { error: 'Falta la cuenta de escritura del servidor.' });
	try {
		const n = await transaccion(async ({ leer, crear, cambiar }) => {
			if (await leer('meta/preguntas')) {
				let n = 0;
				for (const q of borrador.preguntas.filter((x) => x.rellenar)) {
					const hoy = await leer(`preguntas/${q.id}`);
					if (!hoy || hoy.aprobada || !String(hoy.respuesta || '').includes('[completar')) continue;
					cambiar(`preguntas/${q.id}`, { respuesta: q.respuesta, respuestaEn: q.respuestaEn }, { ahora: ['updatedAt'] });
					n++;
				}
				return n;
			}
			for (const q of borrador.preguntas) {
				const datos = Object.fromEntries(CAMPOS.map((k) => [k, q[k]]));
				crear(`preguntas/${q.id}`, { ...datos, aprobada: false }, { ahora: ['updatedAt'] });
			}
			crear('meta/preguntas', { sembradas: borrador.preguntas.length }, { ahora: ['cuando'] });
			return borrador.preguntas.length;
		});
		return json(200, { sembradas: n });
	} catch (err) {
		console.error('Sembrar preguntas:', err.message);
		return json(503, { error: 'No se pudieron poner las preguntas.' });
	}
};

export const config = { path: '/api/sembrar-preguntas' };
