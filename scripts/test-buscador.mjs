// Pruebas del buscador de los listados: qué casas pasan, la dirección (?…), las sugerencias de lugar, los filtros puestos
// (admin/js/buscador.js) y los lugares que van en la página (admin/js/lugares.js lugarBuscador / lugaresPublicados).
import assert from 'node:assert/strict';
import { pasa, estadoDeUrl, urlDeEstado, sugerir, activos, vacio, cambiarMoneda, pideOtraPagina, areaDeTipo, lugarNombre, zonasDe } from '../admin/js/buscador.js';
import { lugarBuscador, lugaresPublicados, opcionesZona } from '../admin/js/lugares.js';
import { amenidadComun, condicionDe } from '../admin/js/estados.js';
import { TIPO_CAMBIO } from '../admin/js/formato.js';

let ok = 0;
const t = (nombre, fn) => { fn(); ok++; console.log('✓', nombre); };
const casa = (x) => ({ operacion: 'venta', tipo: 'casa', departamento: 'Guatemala', ciudad: 'Guatemala', zona: 'Zona 16', precio: 300000, habitaciones: 3, banos: 2,
	parqueos: 2, m2c: 250, m2t: 300, amenidades: [], condicion: '', texto: 'casa en residencial san isidro', ...x });
const con = (x) => ({ ...vacio(), ...x });

t('pasa: lugar, operación, tipo y mínimos', () => {
	const c = casa();
	assert.ok(pasa(c, vacio()));
	assert.ok(pasa(c, con({ dep: 'Guatemala', mun: 'Guatemala', zona: 'Zona 16' })));
	assert.ok(!pasa(c, con({ zona: 'Zona 10' })));
	assert.ok(!pasa(c, con({ dep: 'Sacatepéquez' })));
	assert.ok(!pasa(c, con({ operacion: 'renta' })));
	assert.ok(pasa(c, con({ habitaciones: '3', banos: '2', parqueos: '1' })));
	assert.ok(!pasa(c, con({ banos: '3' })));
	assert.ok(!pasa(casa({ parqueos: 0 }), con({ parqueos: '1' })));
});

t('pasa: precio en Q o US$ al cambio único; sin precio no lo descarta un mínimo', () => {
	const c = casa({ precio: 500000 }); // US$
	assert.ok(pasa(c, con({ max: String(500000 * TIPO_CAMBIO), moneda: 'GTQ' })));
	assert.ok(!pasa(c, con({ max: '499999' })));
	assert.ok(pasa(c, con({ min: '1,000' })));
	assert.ok(pasa(casa({ precio: 0 }), con({ min: '100000' })));
	assert.ok(pasa(casa({ precio: 0 }), con({ max: '100000' })), 'ni un máximo (como antes)');
	assert.equal(cambiarMoneda('1,000', 'GTQ'), String(Math.round(1000 * TIPO_CAMBIO)));
	assert.equal(cambiarMoneda('7700', 'USD'), '1000');
	assert.equal(cambiarMoneda('', 'USD'), '');
});

t('pasa: el límite exacto deja la casa, en Q y en US$, mínimo y máximo (el mismo redondeo de la tarjeta)', () => {
	// La tarjeta lleva el precio en US$ redondeado (templates.mjs propertyCard: Math.round(enUSD)).
	const tarjeta = (monto, moneda) => casa({ precio: Math.round(moneda === 'GTQ' ? monto / TIPO_CAMBIO : monto) });
	for (const [monto, moneda] of [[1250000, 'GTQ'], [999999, 'GTQ'], [162338, 'USD'], [285000, 'USD']]) {
		assert.ok(pasa(tarjeta(monto, moneda), con({ max: String(monto), moneda })), `hasta ${moneda} ${monto}`);
		assert.ok(pasa(tarjeta(monto, moneda), con({ min: String(monto), moneda })), `desde ${moneda} ${monto}`);
	}
	assert.ok(!pasa(tarjeta(1250000, 'GTQ'), con({ max: '1240000', moneda: 'GTQ' })));
	assert.ok(!pasa(tarjeta(285000, 'USD'), con({ min: '285001' })));
});

t('pasa: área de construcción o de terreno; sin área no pasa un máximo', () => {
	assert.ok(pasa(casa(), con({ amin: '200', amax: '260' })));
	assert.ok(!pasa(casa(), con({ area: 'terreno', amax: '260' })));
	assert.ok(!pasa(casa({ m2c: 0 }), con({ amax: '500' })));
	assert.equal(areaDeTipo('terreno'), 'terreno');
	assert.equal(areaDeTipo('finca'), 'terreno');
	assert.equal(areaDeTipo('casa'), 'construccion');
});

t('pasa: frase sin tildes, condición y todas las amenidades pedidas', () => {
	assert.ok(pasa(casa(), con({ q: 'San Isídro' })));
	assert.ok(!pasa(casa(), con({ q: 'cumbres' })));
	assert.ok(pasa(casa({ condicion: 'nueva' }), con({ operacion: 'venta', condicion: 'nueva' })));
	assert.ok(!pasa(casa(), con({ operacion: 'venta', condicion: 'nueva' })));
	const c = casa({ amenidades: ['piscina', 'jardin'] });
	assert.ok(pasa(c, con({ amenidades: ['piscina'] })));
	assert.ok(!pasa(c, con({ amenidades: ['piscina', 'gimnasio'] })));
});

t('dirección: ida y vuelta, sin lo de siempre ni lo que la página ya trae', () => {
	const s = con({ dep: 'Guatemala', mun: 'Guatemala', zona: 'Zona 10', tipo: 'casa', habitaciones: '3', moneda: 'GTQ', max: '2000000', amenidades: ['piscina', 'jardin'], orden: 'precio-asc' });
	const qs = urlDeEstado(s);
	assert.equal(new URLSearchParams(qs).get('moneda'), 'GTQ');
	assert.equal(new URLSearchParams(qs).get('area'), null);
	const vuelta = estadoDeUrl(qs);
	assert.deepEqual(vuelta, { ...s, area: 'construccion' });
	assert.equal(urlDeEstado(vacio()), '');
	assert.equal(urlDeEstado(con({ moneda: 'GTQ' })), '', 'la moneda sola no va');
	assert.equal(urlDeEstado(con({ operacion: 'venta' }), { operacion: 'venta' }), '');
	assert.equal(urlDeEstado(vacio(), {}, 3), 'pagina=3');
	// Lo de antes sigue sirviendo y lo raro se descarta.
	const viejo = estadoDeUrl('?q=jardin&zona=Zona%2010&habitaciones=9&min=100000&orden=raro&moneda=EUR');
	assert.equal(viejo.q, 'jardin'); assert.equal(viejo.zona, 'Zona 10'); assert.equal(viejo.habitaciones, '');
	assert.equal(viejo.min, '100000'); assert.equal(viejo.orden, 'recientes'); assert.equal(viejo.moneda, 'USD');
	assert.equal(estadoDeUrl('?tipo=terreno').area, 'terreno');
});

t('dirección con lugares que no son de la página (o escritos para romper): se descartan', () => {
	const lugares = { Guatemala: { Guatemala: ['Zona 10', 'Zona 16'], Mixco: [] } };
	for (const qs of ['?dep=constructor&mun=name', '?dep=__proto__&mun=toString&zona=valueOf', '?dep=Guatemala&mun=constructor', '?dep=Petén&mun=Flores']) {
		const s = estadoDeUrl(qs, {}, lugares);
		assert.deepEqual([s.dep, s.mun, s.zona].filter(Boolean).length <= 1 && !['constructor', '__proto__', 'Petén'].includes(s.dep), true, qs);
		assert.ok(!['name', 'toString', 'constructor', 'Flores'].includes(s.mun), qs);
	}
	assert.deepEqual(zonasDe(lugares, 'constructor', 'name'), []);
	assert.deepEqual(zonasDe({}, 'Guatemala', 'Guatemala'), []);
	assert.deepEqual(sugerir(lugares, [], vacio(), 'constructor'), []);
	const zona = estadoDeUrl('?dep=Guatemala&mun=Guatemala&zona=Zona+99', {}, lugares);
	assert.equal(zona.zona, '');
	// Una dirección de antes con la zona sola toma su municipio.
	const vieja = estadoDeUrl('?zona=Zona+16', {}, lugares);
	assert.deepEqual([vieja.dep, vieja.mun, vieja.zona], ['Guatemala', 'Guatemala', 'Zona 16']);
});

t('condición: solo cuenta en venta (no filtra, no sale como filtro puesto ni va en la dirección con otra operación)', () => {
	const nueva = casa({ condicion: 'nueva' }), sin = casa({ operacion: 'renta' });
	assert.ok(pasa(sin, con({ operacion: 'renta', condicion: 'nueva' })), 'en renta no filtra');
	assert.ok(pasa(sin, con({ condicion: 'nueva' })), 'en «todas» tampoco');
	assert.ok(!pasa(casa(), con({ operacion: 'venta', condicion: 'nueva' })) && pasa(nueva, con({ operacion: 'venta', condicion: 'nueva' })));
	assert.deepEqual(activos(con({ operacion: 'renta', condicion: 'nueva' })).map((x) => x.k), ['operacion']);
	assert.equal(estadoDeUrl('?condicion=nueva').condicion, '');
	assert.equal(estadoDeUrl('?condicion=nueva', { operacion: 'renta' }).condicion, '');
	assert.equal(estadoDeUrl('?condicion=nueva', { operacion: 'venta' }).condicion, 'nueva');
	// Venta con «Nueva» y luego Renta: la dirección de la página de renta no la lleva.
	assert.equal(new URLSearchParams(urlDeEstado(con({ operacion: 'renta', condicion: 'nueva' }), { operacion: 'renta' })).get('condicion'), null);
	assert.equal(new URLSearchParams(urlDeEstado(con({ operacion: 'venta', condicion: 'nueva' }))).get('condicion'), 'nueva');
});

t('área: «Construcción» elegida con el tipo Terreno se queda en la dirección', () => {
	const s = con({ tipo: 'terreno', area: 'construccion', amin: '100' });
	assert.equal(new URLSearchParams(urlDeEstado(s)).get('area'), 'construccion');
	assert.equal(estadoDeUrl(urlDeEstado(s)).area, 'construccion');
	assert.equal(new URLSearchParams(urlDeEstado(con({ tipo: 'terreno', area: 'terreno', amin: '100' }))).get('area'), null, 'la que ya dice el tipo no se repite');
	assert.equal(new URLSearchParams(urlDeEstado(con({ area: 'construccion', amin: '100' }))).get('area'), null);
});

t('página con operación, tipo o zona: lo suyo viene puesto y pedir otra cosa lleva a otra página', () => {
	const fijos = { operacion: 'venta', zona: 'Zona 10', lugar: { dep: 'Guatemala', mun: 'Guatemala', zona: 'Zona 10' } };
	const s = estadoDeUrl('?habitaciones=2', fijos);
	assert.equal(s.operacion, 'venta'); assert.equal(s.mun, 'Guatemala'); assert.equal(s.zona, 'Zona 10');
	assert.ok(!pideOtraPagina(s, fijos));
	assert.equal(urlDeEstado(s, fijos), 'habitaciones=2', 'lo de la página no se repite en la dirección');
	assert.ok(pideOtraPagina({ ...s, operacion: 'renta' }, fijos));
	assert.ok(pideOtraPagina({ ...s, zona: 'Zona 14' }, fijos));
	assert.ok(pideOtraPagina({ ...s, operacion: '' }, fijos));
	assert.ok(!pideOtraPagina(con({ operacion: 'renta' }), {}), 'en «todas» se filtra ahí mismo');
	assert.ok(pideOtraPagina(con({ tipo: 'apartamento' }), { tipo: 'casa' }));
});

t('sugerencias: lo que contiene lo escrito, primero con casas, con cuántas (con los demás filtros)', () => {
	const lugares = { Guatemala: { Guatemala: ['Zona 1', 'Zona 10', 'Zona 15'], Mixco: [] }, 'Sacatepéquez': { 'Antigua Guatemala': [] } };
	const casas = [casa({ zona: 'Zona 10' }), casa({ zona: 'Zona 10', operacion: 'renta' }), casa({ zona: 'Zona 15' }), casa({ departamento: 'Sacatepéquez', ciudad: 'Antigua Guatemala', zona: '' })];
	const r = sugerir(lugares, casas, con({ operacion: 'venta' }), 'zona 1');
	assert.deepEqual(r.map((x) => [x.nombre, x.n]), [['Zona 10', 1], ['Zona 15', 1], ['Zona 1', 0]]);
	assert.deepEqual(sugerir(lugares, casas, vacio(), 'antig').map((x) => [x.tipo, x.nombre, x.dep]), [['municipio', 'Antigua Guatemala', 'Sacatepéquez']]);
	assert.equal(sugerir(lugares, casas, vacio(), 'sacatepequez')[0].tipo, 'departamento');
	assert.deepEqual(sugerir(lugares, casas, vacio(), 'z'), [], 'con una letra no sugiere');
	assert.ok(sugerir(lugares, casas, vacio(), 'guatemala').length <= 6);
	assert.deepEqual(zonasDe(lugares, 'Guatemala', 'Mixco'), []);
	assert.equal(lugarNombre(con({ dep: 'Guatemala', mun: 'Guatemala', zona: 'Zona 10' })), 'Zona 10, Guatemala');
	assert.equal(lugarNombre(con({ dep: 'Sacatepéquez', mun: 'Antigua Guatemala' })), 'Antigua Guatemala, Sacatepéquez');
});

t('filtros puestos: uno por cada cosa, los de «Más filtros» marcados, y lo que quita cada uno', () => {
	const s = con({ dep: 'Guatemala', operacion: 'venta', habitaciones: '3', max: '500000', q: 'cumbres', amin: '100', condicion: 'nueva', amenidades: ['piscina', 'jardin'] });
	const a = activos(s);
	assert.deepEqual(a.map((x) => x.k), ['lugar', 'operacion', 'habitaciones', 'precio', 'q', 'area', 'condicion', 'amenidad', 'amenidad']);
	assert.equal(a.filter((x) => x.mas).length, 5);
	assert.deepEqual(a.find((x) => x.valor === 'piscina').cambio, { amenidades: ['jardin'] });
	assert.deepEqual(activos(vacio()), []);
});

t('lugarBuscador: municipio de la tabla con su departamento; uno que no es de ahí no se inventa', () => {
	assert.deepEqual(lugarBuscador({ ciudad: 'Ciudad de Guatemala', zona: 'Zona 10' }), { departamento: 'Guatemala', municipio: 'Guatemala', zona: 'Zona 10' });
	assert.deepEqual(lugarBuscador({ ciudad: 'antigua' }), { departamento: 'Sacatepéquez', municipio: 'Antigua Guatemala', zona: '' });
	assert.deepEqual(lugarBuscador({ ciudad: 'San José', departamento: 'Petén' }), { departamento: 'Petén', municipio: 'San José', zona: '' });
	assert.deepEqual(lugarBuscador({ ciudad: 'Guatemala', zona: 'Monterrico' }), { departamento: 'Santa Rosa', municipio: '', zona: 'Monterrico' });
});

t('lugaresPublicados: solo los lugares con casas y solo las zonas que usan', () => {
	const props = [
		{ ciudad: 'Guatemala', departamento: 'Guatemala', zona: 'Zona 10' }, { ciudad: 'Guatemala', departamento: 'Guatemala', zona: 'Zona 10' },
		{ ciudad: 'Guatemala', departamento: 'Guatemala', zona: 'Zona 16' },
		{ ciudad: 'Mixco', departamento: 'Guatemala', zona: 'Zona 1' },
		{ ciudad: 'Antigua Guatemala', departamento: 'Sacatepéquez', zona: 'San Pedro El Panorama' }, { ciudad: 'antigua', zona: 'Antigua Guatemala' },
		{ ciudad: 'Antigua Guatemala', departamento: 'Sacatepéquez', zona: 'El Calvario' },
		{ ciudad: 'Guatemala', zona: 'Monterrico' }
	];
	assert.deepEqual(lugaresPublicados(props), {
		Guatemala: { Guatemala: ['Zona 10', 'Zona 16'], Mixco: [] },
		'Sacatepéquez': { 'Antigua Guatemala': ['El Calvario', 'San Pedro El Panorama'] },
		'Santa Rosa': {}
	});
	// Fuera de la capital, una sola zona no se ofrece (elegirla no cambia nada); en la capital, aunque sea una.
	assert.deepEqual(lugaresPublicados([{ ciudad: 'Guatemala', departamento: 'Guatemala', zona: 'Zona 4' }]), { Guatemala: { Guatemala: ['Zona 4'] } });
	assert.deepEqual(lugaresPublicados([]), {});
});

t('opcionesZona con soloInventario: solo las del inventario; sin la opción, la ficha sigue igual', () => {
	const props = [{ ciudad: 'Guatemala', departamento: 'Guatemala', zona: 'Zona 10' }];
	assert.deepEqual(opcionesZona({ ciudad: 'Guatemala', departamento: 'Guatemala' }, props, { soloInventario: true }), [['En tu inventario', [{ texto: 'Zona 10', nota: '1 propiedad' }]]]);
	assert.deepEqual(opcionesZona({ ciudad: 'Mixco', departamento: 'Guatemala' }, props, { soloInventario: true }), []);
	const ficha = opcionesZona({ ciudad: 'Guatemala', departamento: 'Guatemala' }, props);
	assert.ok(ficha.some(([g, ops]) => g === 'Las demás' && ops.some((o) => o.texto === 'Zona 1')), 'la ficha sigue ofreciendo todas las zonas');
});

t('amenidades de la lista común (español, inglés, sin tildes) y condición solo en venta', () => {
	assert.equal(amenidadComun('jardin'), 'Jardín');
	assert.equal(amenidadComun('24/7 gated security'), 'Garita de seguridad');
	assert.equal(amenidadComun('Pool'), 'Piscina');
	assert.equal(amenidadComun('Vista al lago'), '');
	assert.equal(condicionDe({ operacion: 'venta', condicion: 'preventa' }), 'preventa');
	assert.equal(condicionDe({ operacion: 'renta', condicion: 'nueva' }), '');
	assert.equal(condicionDe({ operacion: 'venta', condicion: 'otra' }), '');
});

console.log(`\n${ok} pruebas del buscador pasan.`);
