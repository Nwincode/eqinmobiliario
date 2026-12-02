// netlify/lib/firestore.mjs simulado (scripts/simulado/cargador.mjs).
import { S, leer, hijos } from './base.mjs';
export const datosConfigurados = () => true;
export const SCOPE_DATOS = 'https://www.googleapis.com/auth/datastore';
export const leerPublico = async (ruta) => leer(ruta);
// `S.lecturaDemora` (ms): cada lectura tarda eso, como una función recién despertada en Netlify.
export const leerPrivado = async (ruta) => { if (S.lecturaDemora) await new Promise((r) => setTimeout(r, S.lecturaDemora)); if (S.lecturaFalla) throw new Error('Error 503 al leer'); return leer(ruta); };
export const listar = async (col) => hijos(col);
export const desde = async (col, campo, fecha) => hijos(col).filter((d) => d[campo] instanceof Date && d[campo] > fecha).sort((a, b) => a[campo] - b[campo]);
// Como el real: igualdad (texto) y un rango «desde» ordenado por el campo (texto o número).
const en = (d, campo) => campo.split('.').reduce((o, k) => o?.[k], d);
// `S.dondeFalla`: la consulta falla (la base no responde).
// `S.lecturasDonde`: cuántas consultas se hicieron (y con qué campos).
export const donde = async (col, campo, valor, { campos = null } = {}) => {
	(S.lecturasDonde ||= []).push({ col, campos });
	if (S.dondeFalla) throw new Error('Error 503 al consultar');
	const docs = donde_(col, campo, valor);
	return campos ? docs.map((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k === 'id' || campos.includes(k)))) : docs;
};
const donde_ = (col, campo, valor) => hijos(col).filter((d) => (typeof valor === 'boolean' ? en(d, campo) === valor : typeof en(d, campo) === 'string' && en(d, campo) === String(valor)));
export const consultar = async (col, campo, valor, { tope = 3000 } = {}) => hijos(col)
	.filter((d) => (typeof valor === 'number' ? typeof d[campo] === 'number' && d[campo] >= valor : typeof d[campo] === 'string' && d[campo] >= String(valor)))
	.sort((a, b) => (a[campo] < b[campo] ? -1 : a[campo] > b[campo] ? 1 : 0)).slice(0, tope);
// Las rutas de los documentos de las subcolecciones llamadas `col`, estén donde estén (como la consulta de grupo).
export const rutasDeGrupo = async (col) => [...S.docs.keys()].filter((k) => k.split('/').at(-2) === col).sort();
