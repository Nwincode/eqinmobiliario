// Textos VIP que se llenan solos (admin/js/reglas.js `vipSugerido`; la ficha los pone en el subtítulo y los puntos clave
// vacíos con form.js `porDefecto` y ↺ vuelve a ellos): sin el precio, sin lo que dicen las amenidades y sin inventar.
import assert from 'node:assert/strict';
import { vipSugerido } from '../admin/js/reglas.js';

const antigua = { titulo: 'Casa en venta a 13 minutos de Antigua Guatemala, con vista al Volcán de Fuego', habitaciones: 3, banos: 3.5,
	m2Construccion: 188, precio: 300000, direccion: 'A 13 minutos de Antigua, dentro de residencial', amenidades: ['Garita de seguridad'] };
assert.deepEqual(vipSugerido(antigua), { subtitular: '3 habitaciones · 3.5 baños · 188 m²', puntosClave: ['Vista al Volcán de Fuego', 'A 13 minutos de Antigua'] });
assert.ok(!/300|US\$/.test(JSON.stringify(vipSugerido(antigua))), 'sin precio');
// «con» en medio del título no es un punto; una dirección que es un lugar, tampoco; sin datos, el subtítulo queda vacío.
assert.deepEqual(vipSugerido({ titulo: 'Casa con piscina en venta en Zona 16, Guatemala', direccion: 'Zona 16' }).puntosClave, []);
assert.deepEqual(vipSugerido({ titulo: 'Apartamento en renta con muebles en Zona 10' }).puntosClave, []);
assert.deepEqual(vipSugerido({ titulo: 'Apartamento en Zona 14', habitaciones: 1 }), { subtitular: '1 habitación', puntosClave: [] });
assert.equal(vipSugerido({}).subtitular, '');
// Lo que ya dicen las amenidades no se repite.
assert.deepEqual(vipSugerido({ titulo: 'Casa en Cayalá, con piscina', amenidades: ['Piscina'] }).puntosClave, []);
// Con «Ocultar precio», un dato que se lee como el monto (1,500 m² en una renta de 1,500) no se sugiere.
const renta = { operacion: 'renta', precio: 1500, moneda: 'USD', habitaciones: 3, banos: 2, m2Construccion: 1500, vipLanding: { ocultarPrecio: true } };
assert.equal(vipSugerido(renta).subtitular, '3 habitaciones · 2 baños');
assert.equal(vipSugerido({ ...renta, vipLanding: {} }).subtitular, '3 habitaciones · 2 baños · 1,500 m²');
console.log('Textos VIP sugeridos: bien.');
