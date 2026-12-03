// Pruebas de los datos de pago que el socio cambia él solo (POST /api/mi-casa { pago }, netlify/functions/mi-casa.mjs) con la
// base y la sesión simuladas (scripts/simulado/): qué se escribe, el correo al equipo, un solo aviso abierto con el «antes»
// del primero, «Deshacer» del administrador y lo que se rechaza.
import './simulado/activar.mjs';
import assert from 'node:assert/strict';
import { S, limpiar, poner, leer, hijos } from './simulado/base.mjs';
import { textoPago, partesDeTexto, faltaEnPago, BANCOS } from '../admin/js/datos-pago.js';

const { default: miCasa } = await import('../netlify/functions/mi-casa.mjs');
let ok = 0;
const t = async (nombre, fn) => { limpiar(); base(); await fn(); ok++; console.log('✓', nombre); };
const pedido = (cuerpo) => ({ method: 'POST', headers: new Headers(), json: async () => cuerpo });
const llamar = async (cuerpo) => { const r = await miCasa(pedido(cuerpo)); return { status: r.status, ...(await r.json()) }; };
const SOCIO = { uid: 'u-socio', nombre: 'Rosa', propietarioId: 'p1' };
const ADMIN = { uid: 'u-admin', nombre: 'Admin', admin: true };
const VIEJA = { banco: 'Banrural', bancoOtro: '', tipoCuenta: 'Monetaria', moneda: 'GTQ', cuenta: '111-1', titular: 'Rosa Pérez' };
const NUEVA = { banco: 'Banco Industrial', bancoOtro: '', tipoCuenta: 'Ahorro', moneda: 'USD', cuenta: '222-2', titular: 'Rosa Pérez' };
const OTRA = { ...NUEVA, cuenta: '333-3' };
function base() {
	poner('propietarios/p1', { tipo: 'propietario', nombre: 'Rosa', porNoche: true, pago: VIEJA, datosPago: textoPago(VIEJA), email: 'rosa@ejemplo.test', propiedades: [] });
	poner('propietarios/p2', { tipo: 'propietario', nombre: 'Solo venta', propiedades: [] });
	poner('portalPropietarios/tok1', { propietarioId: 'p1', nombre: 'Rosa', datosPago: textoPago(VIEJA) });
	poner('users/u-socio', { nombre: 'Rosa', rol: 'socio', propietarioId: 'p1' });
	S.socio = SOCIO; S.staff = null;
}
const avisos = () => hijos('cambiosDueno').filter((c) => c.tipo === 'pago');

await t('partesDeTexto es la inversa de textoPago (cada banco, tipo y moneda, y «Otro»); un texto libre de antes → null', async () => {
	for (const banco of BANCOS) for (const tipoCuenta of ['Monetaria', 'Ahorro']) for (const moneda of ['GTQ', 'USD']) {
		const p = { banco, bancoOtro: banco === 'Otro' ? 'Cooperativa El Ahorro' : '', tipoCuenta, moneda, cuenta: '12-345 A', titular: 'María José Castillo' };
		assert.deepEqual(partesDeTexto(textoPago(p)), p);
	}
	assert.equal(partesDeTexto('BI cuenta 123 a nombre de Rosa'), null);
	assert.equal(partesDeTexto(''), null);
});

await t('el nombre del banco y el titular no llevan contacto (le llegan al cliente sin el filtro del chat)', async () => {
	assert.match(faltaEnPago({ ...NUEVA, titular: 'Rosa 5555 1234' }), /solo el nombre/);
	assert.match(faltaEnPago({ ...NUEVA, titular: 'rosa@ejemplo.com' }), /solo el nombre/);
	assert.match(faltaEnPago({ ...NUEVA, banco: 'Otro', bancoOtro: 'Escríbeme al 5555-1234' }), /solo el nombre/);
	assert.equal(faltaEnPago(NUEVA), '');
});

await t('el socio cambia su cuenta: ficha, resumen, bitácora con correo al equipo y un aviso con lo de antes', async () => {
	const r = await llamar({ pago: NUEVA });
	assert.equal(r.status, 200, r.error);
	assert.equal(r.cambio, true);
	const f = leer('propietarios/p1');
	assert.equal(f.datosPago, textoPago(NUEVA));
	assert.deepEqual(f.pago, NUEVA);
	assert.equal(leer('portalPropietarios/tok1').datosPago, textoPago(NUEVA));
	const b = leer(`bitacora/${f.bitacoraId}`);
	assert.equal(b.tipo, 'propietario');
	assert.equal(b.quien, 'u-socio');
	assert.equal(b.despues.datosPago, textoPago(NUEVA));
	assert.equal(b.avisado, true, 'el correo salió y lo marcó');
	assert.equal(S.salida.length, 2, 'uno al equipo y uno al socio');
	assert.match(S.salida[0].texto, /cambios-dueno/, 'el del equipo lleva a donde está «Deshacer»');
	assert.equal(S.salida[1].para, 'rosa@ejemplo.test');
	assert.match(S.salida[1].texto, /si no fuiste tú/i, 'el del socio le dice qué hacer si no fue él');
	const [a] = avisos();
	assert.equal(a.estado, 'nuevo');
	assert.equal(a.antes.datosPago, textoPago(VIEJA));
	assert.equal(a.ahora.datosPago, textoPago(NUEVA));
});

await t('el correo al socio dice a dónde escribir; sin correo en la ficha no se le manda y el del equipo sale igual', async () => {
	poner('settings/site', { contacto: { whatsapp: '+502 5913 1276', telefono: '+502 2222 0000' } });
	await llamar({ pago: NUEVA });
	assert.match(S.salida.find((c) => c.para === 'rosa@ejemplo.test').texto, /WhatsApp \+502 5913 1276/);
	limpiar(); base();
	poner('propietarios/p1', { ...leer('propietarios/p1'), email: '' });
	await llamar({ pago: NUEVA });
	assert.equal(S.salida.length, 1, 'solo el del equipo');
});

await t('dos cambios seguidos: un solo aviso y «Deshacer» vuelve a la cuenta de antes de empezar (no a la intermedia)', async () => {
	await llamar({ pago: NUEVA });
	await llamar({ pago: OTRA });
	assert.equal(avisos().length, 1);
	const [a] = avisos();
	assert.equal(a.antes.datosPago, textoPago(VIEJA));
	assert.equal(a.ahora.datosPago, textoPago(OTRA));
	S.socio = null; S.staff = ADMIN;
	const r = await llamar({ accion: 'deshacer', id: a.id });
	assert.equal(r.status, 200, r.error);
	const f = leer('propietarios/p1');
	assert.equal(f.datosPago, textoPago(VIEJA));
	assert.deepEqual(f.pago, VIEJA);
	assert.equal(leer('portalPropietarios/tok1').datosPago, textoPago(VIEJA));
	assert.equal(leer(`bitacora/${f.bitacoraId}`).quien, 'u-admin');
	assert.equal(leer(`cambiosDueno/${a.id}`).estado, 'deshecho');
});

await t('volver a la cuenta de antes cierra el aviso; sin cambio no se escribe nada', async () => {
	await llamar({ pago: NUEVA });
	await llamar({ pago: VIEJA });
	assert.equal(avisos()[0].estado, 'visto');
	const antes = S.salida.length;
	const r = await llamar({ pago: VIEJA });
	assert.equal(r.cambio, false);
	assert.equal(S.salida.length, antes);
});

await t('«Deshacer» no pisa lo que el administrador cambió después (409)', async () => {
	await llamar({ pago: NUEVA });
	poner('propietarios/p1', { ...leer('propietarios/p1'), datosPago: textoPago(OTRA), pago: OTRA });
	S.socio = null; S.staff = ADMIN;
	const r = await llamar({ accion: 'deshacer', id: avisos()[0].id });
	assert.equal(r.status, 409);
	assert.equal(leer('propietarios/p1').datosPago, textoPago(OTRA));
});

await t('si el administrador cambió la cuenta en medio, el aviso viejo se cierra y el nuevo parte de la suya', async () => {
	await llamar({ pago: NUEVA });
	poner('propietarios/p1', { ...leer('propietarios/p1'), datosPago: textoPago(OTRA), pago: OTRA });
	await llamar({ pago: { ...NUEVA, cuenta: '444-4' } });
	const abiertos = avisos().filter((a) => a.estado === 'nuevo');
	assert.equal(abiertos.length, 1);
	assert.equal(abiertos[0].antes.datosPago, textoPago(OTRA));
	S.socio = null; S.staff = ADMIN;
	assert.equal((await llamar({ accion: 'deshacer', id: abiertos[0].id })).status, 200);
	assert.equal(leer('propietarios/p1').datosPago, textoPago(OTRA));
	assert.equal((await llamar({ accion: 'deshacer', id: abiertos[0].id })).status, 409, 'un aviso ya atendido no se deshace otra vez');
});

await t('se rechaza: a medias, con contacto, sin casas por noche y más de 3 al día', async () => {
	assert.equal((await llamar({ pago: { ...NUEVA, cuenta: '' } })).status, 422);
	assert.equal((await llamar({ pago: { ...NUEVA, titular: 'Rosa 5555 1234' } })).status, 422);
	assert.equal((await llamar({ pago: {} })).status, 400);
	S.socio = { uid: 'u-2', nombre: 'Venta', propietarioId: 'p2' };
	assert.equal((await llamar({ pago: NUEVA })).status, 403);
	S.socio = SOCIO;
	for (const cuenta of ['111-1', '222-2', '333-3']) assert.equal((await llamar({ pago: { ...NUEVA, cuenta } })).status, 200);
	assert.equal((await llamar({ pago: { ...NUEVA, cuenta: '444-44' } })).status, 429);
	assert.equal(leer('propietarios/p1').pago.cuenta, '333-3');
});

console.log(`\n${ok} pruebas de los datos de pago del socio pasan.`);
