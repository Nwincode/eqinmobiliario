// Correo al equipo cuando cambian los datos de pago de un socio (lo que el cliente recibe en el chat al confirmar) o la
// cuenta de la empresa donde los socios depositan las comisiones (settings/cobro, renglón tipo «cobro»).
// Cada cambio lo deja el panel en la bitácora de cambios sensibles (bitacora/{id}, tipo «propietario», con quién, cuándo,
// antes y después; los de antes, en cambiosDatosPago/{id}) con `avisado: false`; aquí se manda uno por cambio y se marca
// avisado (cuenta de escritura).
// Lo llaman /api/aviso-pago (el panel, al guardar) y el control de cada hora (lo que no salió).
import { donde, leerPrivado } from './firestore.mjs';
import { escrituraConfigurada, transaccion } from './firestore-escritura.mjs';
import { firma } from '../../admin/js/bitacora.js';
// Los datos por partes vienen en renglones: en el correo, en una línea con «·».
import { pagoEnLinea } from '../../admin/js/datos-pago.js';
import { servicioCorreo, destinatariosEquipo, enviarCorreo, plantilla, datos, boton, SITE_URL } from './correo.mjs';

const fecha = (v) => new Intl.DateTimeFormat('es-GT', { timeZone: 'America/Guatemala', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(v));

// Devuelve cuántos correos salieron (null si no hay correo o cuenta de escritura: queda pendiente).
export async function avisarCambiosDePago() {
	if (!servicioCorreo() || !destinatariosEquipo().length || !escrituraConfigurada()) return null;
	let enviados = 0;
	// Los dos lugares, con la misma forma: { col, id, propietarioId, antes, despues, nombre, cuando }.
	const [nuevos, deAntes] = await Promise.all([donde('bitacora', 'avisado', false), donde('cambiosDatosPago', 'avisado', false)]);
	const lista = [
		...nuevos.filter((b) => b.tipo === 'propietario' || b.tipo === 'cobro').map((b) => ({ col: 'bitacora', id: b.id, cobro: b.tipo === 'cobro', propietarioId: b.objeto, antes: b.antes?.datosPago, despues: b.despues?.datosPago, quien: b.quien, nombre: b.nombre, cuando: b.cuando })),
		...deAntes.map((c) => ({ col: 'cambiosDatosPago', ...c }))
	];
	for (const c of lista) {
		// Se aparta en una transacción: dos llamadas a la vez no mandan el mismo correo dos veces.
		const mio = await transaccion(async ({ leer, cambiar }) => {
			const ahora = await leer(`${c.col}/${c.id}`);
			if (!ahora || ahora.avisado !== false) return false;
			cambiar(`${c.col}/${c.id}`, { avisado: true });
			return true;
		}).catch((err) => { console.error('Datos de pago (apartar):', err.message); return false; });
		if (!mio) continue;
		// La cuenta de la empresa para las comisiones (settings/cobro) o la de un socio.
		const socio = c.cobro ? '' : (await leerPrivado(`propietarios/${c.propietarioId}`).catch(() => null))?.nombre || c.propietarioId;
		const enlaceFicha = c.cobro ? `${SITE_URL}/admin/#/propietarios` : `${SITE_URL}/admin/#/propietarios/${c.propietarioId}`;
		// Quién: el nombre de su usuario (el `nombre` del renglón lo escribe quien anota; las reglas solo atan `quien`).
		const usuario = /^[A-Za-z0-9_-]{1,128}$/.test(String(c.quien || '')) ? await leerPrivado(`users/${c.quien}`).catch(() => null) : null;
		// Lo cambió el socio desde su panel (netlify/functions/mi-casa.mjs): el botón lleva a «Cambios de los dueños», donde está «Deshacer».
		const delSocio = !c.cobro && usuario?.rol === 'socio';
		const filas = [...(c.cobro ? [] : [['Socio', socio]]), ['Cambió', `${firma(c, { [c.quien]: usuario }) || 'Administrador'} · ${fecha(c.cuando)}`], ['Antes', pagoEnLinea(c.antes) || '(sin datos)'], ['Ahora', pagoEnLinea(c.despues) || '(sin datos)']];
		const enlace = delSocio ? `${SITE_URL}/admin/#/cambios-dueno` : enlaceFicha;
		const html = await plantilla({
			titulo: c.cobro ? 'Cambió la cuenta para las comisiones' : 'Cambiaron los datos de pago de un socio',
			intro: c.cobro ? 'Es la cuenta donde los socios depositan las comisiones. Si no lo reconoces, revísalo ya en Propietarios.'
				: delSocio ? 'Lo cambió el socio desde su panel. Es la cuenta a la que el cliente paga al confirmar su reserva. Si no lo reconoces, deshazlo.'
					: 'Es la cuenta a la que el cliente paga al confirmar su reserva. Si no lo reconoces, revísalo ya en su ficha.',
			bloques: (col) => datos(col, filas) + boton(col, c.cobro ? 'Abrir Propietarios' : delSocio ? 'Revisar o deshacer' : 'Abrir su ficha', enlace, col.primary, { ancho: true })
		});
		try {
			await enviarCorreo({ para: destinatariosEquipo(), asunto: c.cobro ? 'Cuenta para las comisiones cambiada' : `Datos de pago cambiados: ${socio}`, html, texto: [...filas.map(([k, v]) => `${k}: ${v}`), enlace].join('\n') });
			enviados++;
		} catch (err) {
			// No salió: vuelve a quedar pendiente para la siguiente vuelta.
			console.error('Datos de pago (correo):', err.message);
			await transaccion(({ cambiar }) => cambiar(`${c.col}/${c.id}`, { avisado: false })).catch(() => {});
		}
	}
	return enviados;
}
