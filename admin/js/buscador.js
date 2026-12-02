// El buscador de los listados del sitio (búsqueda sencilla y avanzada): el estado, la dirección (?…), qué casas pasan,
// los lugares que se sugieren y los filtros puestos. Puro: lo usa js/site.js como window.EQBuscador (lo empaqueta
// scripts/lib/assets.mjs) y lo prueba scripts/test-buscador.mjs. Sin la tabla de lugares (admin/js/lugares.js, 340
// municipios): la lista de lugares con casas viene en la página (lugaresPublicados, al publicar).
//
// Una casa, como la lee js/site.js de los data-* de su tarjeta (scripts/lib/templates.mjs propertyCard):
//   { operacion, tipo, departamento, ciudad, zona, precio (US$), habitaciones, banos, parqueos, m2c, m2t,
//     amenidades: [claves], condicion, texto }
import { enUSD, TIPO_CAMBIO } from './formato.js';

// Todo lo que se puede filtrar. `moneda`: la de los precios escritos (min y max). `area`: qué área miden amin y amax.
export const VACIO = Object.freeze({ dep: '', mun: '', zona: '', q: '', operacion: '', tipo: '', moneda: 'USD', min: '', max: '', area: 'construccion', amin: '', amax: '',
	habitaciones: '', banos: '', parqueos: '', condicion: '', amenidades: [], orden: 'recientes' });
export const vacio = () => ({ ...VACIO, amenidades: [] });
// Los que van plegados en «Más filtros (N)».
export const DE_MAS_FILTROS = ['q', 'area', 'condicion', 'amenidades'];
const MINIMOS = ['habitaciones', 'banos', 'parqueos'];
const ORDENES = ['recientes', 'precio-asc', 'precio-desc'];

const sinTildes = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// Un número escrito («1,250,000», «500000») o 0.
export const numero = (v) => parseFloat(String(v ?? '').replace(/[^\d.]/g, '')) || 0;
const textoNumero = (v) => (numero(v) ? String(numero(v)) : '');
// El tipo terreno o finca mide el terreno; los demás, la construcción.
export const areaDeTipo = (tipo) => (tipo === 'terreno' || tipo === 'finca' ? 'terreno' : 'construccion');

// La condición (nueva, usada, preventa) es de una venta: con otra operación no cuenta (ni filtra, ni sale como filtro
// puesto, ni va en la dirección). Una sola regla para pasa, activos, estadoDeUrl y urlDeEstado.
export const condicionDe = (s) => (s.operacion === 'venta' ? s.condicion || '' : '');

// Un monto escrito en una moneda, pasado a la otra al cambio único (formato.js TIPO_CAMBIO), sin centavos.
export const cambiarMoneda = (v, a) => (numero(v) ? String(Math.round(a === 'GTQ' ? numero(v) * TIPO_CAMBIO : numero(v) / TIPO_CAMBIO)) : '');

// ¿La casa pasa con estos filtros?
export function pasa(c, s) {
	const q = sinTildes(String(s.q || '').trim());
	const texto = sinTildes(c.texto);
	const precio = Number(c.precio) || 0;
	// El precio de la tarjeta va en US$ redondeado (templates.mjs propertyCard): el límite escrito se pasa igual, así
	// «hasta Q 1,250,000» deja la casa de Q 1,250,000.
	const min = s.min ? Math.round(enUSD(numero(s.min), s.moneda)) : 0, max = s.max ? Math.round(enUSD(numero(s.max), s.moneda)) : Infinity;
	const area = Number(s.area === 'terreno' ? c.m2t : c.m2c) || 0;
	return (!q || q.split(/\s+/).every((w) => texto.includes(w)))
		&& (!s.operacion || c.operacion === s.operacion) && (!s.tipo || c.tipo === s.tipo)
		&& (!s.dep || c.departamento === s.dep) && (!s.mun || c.ciudad === s.mun) && (!s.zona || c.zona === s.zona)
		// Sin precio (a consultar) no la descarta ni un mínimo ni un máximo (como antes).
		&& (precio >= min || !precio) && precio <= max
		&& MINIMOS.every((k) => !s[k] || (Number(c[k]) || 0) >= Number(s[k]))
		&& (!s.amin || area >= numero(s.amin)) && (!s.amax || (area > 0 && area <= numero(s.amax)))
		&& (!condicionDe(s) || c.condicion === condicionDe(s))
		&& (s.amenidades || []).every((a) => (c.amenidades || []).includes(a));
}

// Las casas que pasarían con un cambio (los números de los lugares: «Zona 10 (4)» con los demás filtros puestos).
export const conCambio = (casas, s, cambio) => casas.filter((c) => pasa(c, { ...s, ...cambio }));
export function contar(lista, fn) {
	const n = {};
	for (const c of lista) { const k = fn(c); if (k) n[k] = (n[k] || 0) + 1; }
	return n;
}

// Las zonas de un municipio con casas (las que trae la página: lugaresPublicados). Solo llaves propias: un lugar escrito
// a mano en la dirección («constructor») no es una.
// (hasOwnProperty y no Object.hasOwn: el sitio corre también en Safari de antes de 2022.)
const propio = (o, k) => Boolean(o) && typeof o === 'object' && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
export const hayLugar = (lugares, dep, mun = '') => propio(lugares, dep) && (!mun || propio(lugares[dep], mun));
export const zonasDe = (lugares, dep, mun) => (hayLugar(lugares, dep, mun) && mun && Array.isArray(lugares[dep][mun]) ? lugares[dep][mun] : []);

// El lugar elegido, como se escribe en el campo: «Zona 10, Guatemala», «Antigua Guatemala, Sacatepéquez», «Petén».
export const lugarNombre = (s) => (s.zona ? [s.zona, s.mun].filter(Boolean).join(', ') : s.mun ? `${s.mun}, ${s.dep}` : s.dep);
// En el filtro puesto, más corto: la zona con su municipio, el municipio solo, el departamento.
export const lugarCorto = (s) => (s.zona ? [s.zona, s.mun].filter(Boolean).join(', ') : s.mun || s.dep);

// Sugerencias del campo de lugar: departamentos, municipios y zonas que contienen lo escrito (sin tildes), los que tienen
// casas con los demás filtros primero, después los que empiezan con lo escrito y los de más casas. Hasta 6.
export function sugerir(lugares, casas, s, escrito, { maximo = 6 } = {}) {
	const t = sinTildes(String(escrito || '').trim());
	if (t.length < 2) return [];
	const base = conCambio(casas, s, { dep: '', mun: '', zona: '' });
	const todos = [];
	for (const [dep, muns] of Object.entries(lugares || {})) {
		if (!muns || typeof muns !== 'object') continue;
		todos.push({ dep, mun: '', zona: '', nombre: dep, tipo: 'departamento' });
		for (const [mun, zonas] of Object.entries(muns)) {
			todos.push({ dep, mun, zona: '', nombre: mun, tipo: 'municipio' });
			for (const zona of Array.isArray(zonas) ? zonas : []) todos.push({ dep, mun, zona, nombre: zona, tipo: 'zona' });
		}
	}
	return todos.filter((x) => sinTildes(`${x.nombre} ${x.mun} ${x.dep}`).includes(t)).map((x) => ({
		...x,
		n: base.filter((c) => c.departamento === x.dep && (!x.mun || c.ciudad === x.mun) && (!x.zona || c.zona === x.zona)).length,
		empieza: sinTildes(x.nombre).startsWith(t)
	})).sort((a, b) => (b.n > 0) - (a.n > 0) || b.empieza - a.empieza || b.n - a.n || a.nombre.localeCompare(b.nombre, 'es', { numeric: true })).slice(0, maximo);
}

// Lo puesto, en el orden de los filtros, cada uno con lo que lo quita y si es de «Más filtros».
// `fijos`: lo que la página ya trae (su operación, zona o tipo) también se muestra: quitarlo lleva a la página de arriba.
export function activos(s) {
	const r = [];
	if (s.dep || s.mun || s.zona) r.push({ k: 'lugar', cambio: { dep: '', mun: '', zona: '' } });
	if (s.operacion) r.push({ k: 'operacion', cambio: { operacion: '' } });
	if (s.tipo) r.push({ k: 'tipo', cambio: { tipo: '' } });
	for (const k of MINIMOS) if (s[k]) r.push({ k, cambio: { [k]: '' } });
	if (s.min || s.max) r.push({ k: 'precio', cambio: { min: '', max: '' } });
	if (s.q) r.push({ k: 'q', cambio: { q: '' }, mas: true });
	if (s.amin || s.amax) r.push({ k: 'area', cambio: { amin: '', amax: '', area: areaDeTipo(s.tipo) }, mas: true });
	if (condicionDe(s)) r.push({ k: 'condicion', cambio: { condicion: '' }, mas: true });
	for (const a of s.amenidades || []) r.push({ k: 'amenidad', valor: a, cambio: { amenidades: s.amenidades.filter((x) => x !== a) }, mas: true });
	return r;
}

// ---------------------------------------------------------------- La dirección (?…)
// Lo que se comparte y sobrevive a volver atrás. Lo que la página ya trae (`fijos`: su operación, zona o tipo) no se
// repite. Los nombres de antes siguen sirviendo (q, tipo, zona, habitaciones, min, max, orden, pagina).
const CAMPOS_URL = ['dep', 'mun', 'zona', 'q', 'operacion', 'tipo', 'moneda', 'min', 'max', 'area', 'amin', 'amax', 'habitaciones', 'banos', 'parqueos', 'condicion', 'amenidades', 'orden'];

// `lugares`: los de la página (lugaresPublicados); un departamento, municipio o zona que no está ahí se descarta.
export function estadoDeUrl(busqueda, fijos = {}, lugares = null) {
	const p = new URLSearchParams(busqueda || '');
	const s = vacio();
	for (const k of CAMPOS_URL) {
		const v = String(p.get(k) || '').trim().slice(0, 120);
		if (!v) continue;
		if (k === 'amenidades') s.amenidades = [...new Set(v.split(',').map((x) => x.trim()).filter(Boolean))].slice(0, 30);
		else if (['min', 'max', 'amin', 'amax'].includes(k)) s[k] = textoNumero(v);
		else if (MINIMOS.includes(k)) s[k] = /^[1-4]$/.test(v) ? v : '';
		else if (k === 'moneda') s.moneda = v === 'GTQ' ? 'GTQ' : 'USD';
		else if (k === 'area') s.area = v === 'terreno' ? 'terreno' : 'construccion';
		else if (k === 'orden') s.orden = ORDENES.includes(v) ? v : 'recientes';
		else s[k] = v;
	}
	for (const k of ['operacion', 'tipo', 'zona']) if (fijos[k]) s[k] = fijos[k];
	// La página de una zona abre con su lugar (departamento, municipio y zona de sus casas).
	if (fijos.lugar) Object.assign(s, fijos.lugar);
	else if (lugares) {
		if (!hayLugar(lugares, s.dep)) s.dep = '';
		if (!s.dep || !hayLugar(lugares, s.dep, s.mun)) s.mun = '';
		// Una zona sola (las direcciones de antes: ?zona=Zona 10) toma el municipio que la tiene.
		if (s.zona && !s.mun) {
			const donde = Object.keys(lugares).flatMap((d) => Object.keys(lugares[d] || {}).map((m) => [d, m])).find(([d, m]) => (!s.dep || d === s.dep) && zonasDe(lugares, d, m).includes(s.zona));
			if (donde) [s.dep, s.mun] = donde;
		}
		if (s.zona && !zonasDe(lugares, s.dep, s.mun).includes(s.zona) && s.zona !== fijos.zona) s.zona = '';
	}
	if (!p.get('area')) s.area = areaDeTipo(s.tipo);
	s.condicion = condicionDe(s);
	return s;
}

export function urlDeEstado(s, fijos = {}, pagina = 1) {
	const p = new URLSearchParams();
	const fijo = (k) => fijos[k] || (fijos.lugar && fijos.lugar[k]);
	for (const k of CAMPOS_URL) {
		const v = k === 'amenidades' ? (s.amenidades || []).join(',') : String(s[k] ?? '');
		if (!v || (k !== 'area' && v === String(VACIO[k])) || fijo(k) === v) continue;
		// El área solo cuenta con una medida escrita, y si no es la que ya dice el tipo.
		if (k === 'area') { if ((s.amin || s.amax) && v !== areaDeTipo(s.tipo)) p.set(k, v); continue; }
		if (k === 'condicion' && !condicionDe(s)) continue;
		// La moneda solo con un precio escrito.
		if (k === 'moneda' && !(s.min || s.max)) continue;
		p.set(k, v);
	}
	if (pagina > 1) p.set('pagina', String(pagina));
	return p.toString();
}

// ¿El estado pide casas que esta página no tiene? (la del listado de venta no tiene las de renta). Entonces se va a la
// página de su operación, con la búsqueda en la dirección. `fijos`: lo que la página ya trae (operacion, zona, tipo) y
// el lugar con que abrió su zona (`lugar`: { dep, mun, zona }).
export function pideOtraPagina(s, fijos = {}) {
	if (fijos.operacion && s.operacion !== fijos.operacion) return true;
	if (fijos.tipo && s.tipo !== fijos.tipo) return true;
	if (fijos.zona) {
		const l = fijos.lugar || { dep: '', mun: '', zona: fijos.zona };
		return s.zona !== l.zona || s.mun !== l.mun || s.dep !== l.dep;
	}
	return false;
}

// ---------------------------------------------------------------- La búsqueda por frase (IA)
// Los filtros que devolvió /api/buscar-frase (netlify/functions/buscar-frase.mjs, ya revisados allá), puestos sobre
// `base` (lo que la página ya trae: una frase nueva es una búsqueda nueva). Aquí se revisan otra vez contra los datos de
// esta página (`permitidos`: { lugares, operaciones, tipos, condiciones, amenidades, residenciales }, de #buscador-datos)
// y con la forma de la dirección (estadoDeUrl): lo que no está en sus listas se descarta. null si no queda ningún filtro.
const JUNTOS = { dep: ['dep', 'mun', 'zona'], min: ['min', 'max', 'moneda'], max: ['min', 'max', 'moneda'], amin: ['amin', 'amax', 'area'], amax: ['amin', 'amax', 'area'] };
export function conFiltros(base, filtros, permitidos = {}) {
	const lista = (k) => (Array.isArray(permitidos[k]) ? permitidos[k] : []);
	if (!filtros || typeof filtros !== 'object' || Array.isArray(filtros)) return null;
	const p = new URLSearchParams();
	for (const k of CAMPOS_URL) {
		const v = filtros[k];
		if (k === 'orden' || !propio(filtros, k)) continue;
		if (k === 'amenidades' ? Array.isArray(v) && v.every((x) => typeof x === 'string') : typeof v === 'string') p.set(k, k === 'amenidades' ? v.join(',') : v);
	}
	// La condición solo cuenta en venta: sin operación en la frase, la de la página.
	if (!p.get('operacion') && base.operacion) p.set('operacion', base.operacion);
	const leido = estadoDeUrl(p.toString(), {}, permitidos.lugares || {});
	for (const [k, de] of [['operacion', 'operaciones'], ['tipo', 'tipos'], ['condicion', 'condiciones'], ['q', 'residenciales']]) if (!lista(de).includes(leido[k])) leido[k] = '';
	leido.amenidades = leido.amenidades.filter((a) => lista('amenidades').includes(a));
	const s = { ...base, amenidades: [...(base.amenidades || [])] };
	let puestos = 0;
	for (const k of ['dep', 'operacion', 'tipo', 'habitaciones', 'banos', 'parqueos', 'min', 'max', 'amin', 'amax', 'condicion', 'q']) {
		if (!leido[k] || !propio(filtros, k)) continue;
		for (const j of JUNTOS[k] || [k]) s[j] = leido[j];
		puestos++;
	}
	if (propio(filtros, 'amenidades') && leido.amenidades.length) { s.amenidades = leido.amenidades; puestos++; }
	if (!puestos) return null;
	if (!s.amin && !s.amax) s.area = areaDeTipo(s.tipo);
	s.condicion = condicionDe(s);
	return s;
}
