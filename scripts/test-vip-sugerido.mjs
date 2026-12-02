// Textos VIP que se llenan solos (admin/js/reglas.js `vipSugerido`; la ficha los pone en los campos vacíos con form.js
// `porDefecto` y ↺ vuelve a ellos): sin el precio (la portada VIP lo muestra justo debajo) y sin inventar.
import assert from 'node:assert/strict';
import { vipSugerido } from '../admin/js/reglas.js';

const antigua = { titulo: 'Casa en venta a 13 minutos de Antigua Guatemala, con vista al Volcán de Fuego', habitaciones: 3, banos: 3.5,
	m2Construccion: 188, precio: 300000, direccion: 'A 13 minutos de Antigua, dentro de residencial' };
assert.deepEqual(vipSugerido(antigua), {
	titular: antigua.titulo,
	subtitular: '3 habitaciones · 3.5 baños · 188 m²',
	puntosClave: ['Vista al Volcán de Fuego', 'A 13 minutos de Antigua']
});
// Una dirección que es un lugar no es un punto clave; sin datos, el subtítulo queda vacío (no sale en la página).
assert.deepEqual(vipSugerido({ titulo: 'Terreno en Zona 16', direccion: 'Km 12.5 Carretera a El Salvador' }).puntosClave.length <= 1, true);
assert.deepEqual(vipSugerido({ titulo: 'Apartamento en Zona 14', habitaciones: 1, direccion: 'Zona 14' }),
	{ titular: 'Apartamento en Zona 14', subtitular: '1 habitación', puntosClave: [] });
assert.equal(vipSugerido({}).subtitular, '');
assert.ok(!/300|US\$/.test(JSON.stringify(vipSugerido(antigua))), 'sin precio');
console.log('Textos VIP sugeridos: bien.');
