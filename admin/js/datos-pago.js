// Datos de pago del socio (una sola cuenta por persona): banco, tipo de cuenta, moneda, número y a nombre de quién.
// Puro (también corre en Node). Se guardan las partes (`pago`, para que la ficha se abra llena) y el texto que sale de
// ellas (`datosPago`), que es lo que usan el chat (el mensaje de pago lo compara letra por letra en firestore.rules), la
// bitácora, el correo de cambio, «Faltan datos de pago» y el panel del socio. El texto sale solo de `textoPago`: nadie
// lo vuelve a armar por su lado. Un `datosPago` de antes (texto libre) queda como está hasta que se llenen las partes.

import '../../js/calc-vacacional.js';

const V = globalThis.EQVacacional;

export const BANCOS = ['Banco Industrial', 'Banrural', 'BAM (Agromercantil)', 'G&T Continental', 'Banco Promerica', 'BAC Credomatic',
	'Bantrab', 'Banco Internacional', 'Ficohsa', 'Banco Inmobiliario', 'Vivibanco', 'Otro'];
export const TIPOS_CUENTA = [['Monetaria', 'Monetaria'], ['Ahorro', 'Ahorro']];
export const MONEDAS_CUENTA = [['GTQ', 'Quetzales'], ['USD', 'Dólares']];

// Una línea, sin saltos ni espacios de más (así el texto siempre tiene sus tres renglones).
const linea = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// Las partes limpias (lo que se guarda). «Otro» lleva el nombre del banco; los demás, no.
export function limpiarPago(p = {}) {
	const banco = BANCOS.includes(p?.banco) ? p.banco : '';
	return {
		banco,
		bancoOtro: banco === 'Otro' ? linea(p.bancoOtro, 60) : '',
		tipoCuenta: TIPOS_CUENTA.some(([v]) => v === p?.tipoCuenta) ? p.tipoCuenta : 'Monetaria',
		moneda: MONEDAS_CUENTA.some(([v]) => v === p?.moneda) ? p.moneda : 'GTQ',
		cuenta: linea(p?.cuenta, 40),
		titular: linea(p?.titular, 120)
	};
}

// Sin banco, número ni titular: no hay cuenta escrita (vale el texto de antes, si lo hay).
export const pagoVacio = (p) => !p?.banco && !linea(p?.cuenta, 40) && !linea(p?.titular, 120) && !linea(p?.bancoOtro, 60);

// Lo que falta o está mal, en palabras («» si está completo). Todo o nada: una cuenta a medias no se guarda.
export function faltaEnPago(p) {
	const x = limpiarPago(p);
	if (!x.banco) return 'Elige el banco.';
	if (x.banco === 'Otro' && !x.bancoOtro) return 'Escribe el nombre del banco.';
	if (!x.cuenta) return 'Escribe el número de cuenta.';
	if (x.cuenta.replace(/[^A-Za-z0-9]/g, '').length < 4) return 'El número de cuenta está incompleto: revisa que esté entero.';
	if (!/^[A-Za-z0-9][A-Za-z0-9 -]{3,39}$/.test(x.cuenta)) return 'El número de cuenta lleva solo números, letras y guiones.';
	if (!x.titular) return 'Escribe a nombre de quién está la cuenta.';
	// El texto le llega al cliente sin pasar por el filtro de contacto del chat (el número de cuenta parece un teléfono):
	// el nombre del banco y el titular no llevan teléfono, correo ni redes. Lo mismo para el socio y el administrador.
	if (V.tipoDeContacto(x.titular)) return 'A nombre de: solo el nombre, sin teléfono, correo ni redes.';
	if (x.banco === 'Otro' && V.tipoDeContacto(x.bancoOtro)) return 'Nombre del banco: solo el nombre, sin teléfono, correo ni redes.';
	return '';
}

// «Banco Industrial / Cuenta monetaria en quetzales: 123-456789-0 / A nombre de María José Castillo Pérez».
export function textoPago(p) {
	const x = limpiarPago(p);
	return [
		x.banco === 'Otro' ? x.bancoOtro : x.banco,
		`Cuenta ${x.tipoCuenta === 'Ahorro' ? 'de ahorro' : 'monetaria'} en ${x.moneda === 'USD' ? 'dólares' : 'quetzales'}: ${x.cuenta}`,
		`A nombre de ${x.titular}`
	].join('\n');
}

// Al revés de textoPago: las partes de un texto armado por textoPago (el socio no lee su ficha, solo el texto de su
// resumen; así su ventana se abre llena). Un texto que textoPago no daría igual (los de antes, en texto libre) → null.
export function partesDeTexto(texto) {
	const [banco = '', cuenta = '', nombre = ''] = String(texto || '').split('\n');
	const c = /^Cuenta (monetaria|de ahorro) en (quetzales|dólares): (.+)$/.exec(cuenta);
	const t = /^A nombre de (.+)$/.exec(nombre);
	if (!banco || !c || !t) return null;
	const enLista = BANCOS.includes(banco) && banco !== 'Otro';
	const partes = { banco: enLista ? banco : 'Otro', bancoOtro: enLista ? '' : banco, tipoCuenta: c[1] === 'de ahorro' ? 'Ahorro' : 'Monetaria',
		moneda: c[2] === 'dólares' ? 'USD' : 'GTQ', cuenta: c[3], titular: t[1] };
	return textoPago(partes) === texto ? limpiarPago(partes) : null;
}

// El texto en una línea, con «·» entre renglones (correos y el aviso «Deposita en» de Solicitudes).
export const pagoEnLinea = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean).join(' · ');

// Lo que se guarda en la ficha según lo que se escribió: { pago, datosPago } o { error }.
//  - partes completas: las partes y su texto;
//  - partes vacías: si la ficha tenía partes, se borran (y el texto); si no, el texto de antes queda como está.
export function pagoPorGuardar(partes, { pagoAntes = null, textoAntes = '' } = {}) {
	if (pagoVacio(partes)) return pagoAntes && !pagoVacio(pagoAntes) ? { pago: null, datosPago: '' } : { pago: null, datosPago: textoAntes };
	const error = faltaEnPago(partes);
	if (error) return { error };
	const pago = limpiarPago(partes);
	return { pago, datosPago: textoPago(pago) };
}

// Campos de la cuenta para un formulario del panel (admin/js/form.js): la ficha del socio (views/propietarios.js, solo el
// administrador) y la cuenta de la empresa para las comisiones (admin/js/cuenta-cobro.js, sin título ni nota). Sin «Otro»:
// Banco | Tipo | Moneda y abajo Número | A nombre de. Con «Otro»: Banco | Nombre del banco y abajo los cuatro. Unos de
// antes en texto libre se ven en una nota hasta que se llenen los campos (al guardar sin llenarlos, quedan como están).
export function camposPago(conNoche) {
	const otro = (d) => d.pago?.banco === 'Otro';
	const conPago = (d) => conNoche(d);
	return [
		{ type: 'section', label: 'Datos de pago', when: conPago, help: 'El cliente los recibe en el chat al confirmar. Cada cambio queda anotado y le llega al equipo por correo.' },
		{ type: 'custom', when: (d) => conPago(d) && !d.pago?.banco && Boolean(String(d.datosPago || '').trim()), update: (el, d) => {
			el.className = 'alert alert-info small mb-0';
			el.style.whiteSpace = 'pre-line';
			el.textContent = `Datos de antes, en texto libre:\n${d.datosPago}\nSiguen así hasta que llenes los campos.`;
		} },
		{ name: 'pago.banco', label: 'Banco', type: 'select', options: [['', 'Elige el banco'], ...BANCOS.map((b) => [b, b])], cols: 6, colsCelular: 12, when: conPago },
		{ name: 'pago.bancoOtro', label: 'Nombre del banco', maxlength: 60, cols: 6, when: (d) => conPago(d) && otro(d) },
		{ name: 'pago.tipoCuenta', label: 'Tipo de cuenta', type: 'select', options: TIPOS_CUENTA, default: 'Monetaria', cols: (d) => (otro(d) ? 2 : 3), when: conPago },
		{ name: 'pago.moneda', label: 'Moneda', type: 'select', options: MONEDAS_CUENTA, default: 'GTQ', cols: (d) => (otro(d) ? 2 : 3), when: conPago },
		{ name: 'pago.cuenta', label: 'Número de cuenta', maxlength: 40, cols: (d) => (otro(d) ? 3 : 6), colsCelular: 12, placeholder: '123-456789-0', when: conPago },
		{ name: 'pago.titular', label: 'A nombre de', maxlength: 120, cols: (d) => (otro(d) ? 5 : 6), when: conPago }
	];
}
