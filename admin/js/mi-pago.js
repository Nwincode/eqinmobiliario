// El socio cambia sus datos de pago (la cuenta a la que le paga el cliente al confirmar): la ventana con los mismos campos
// de la ficha del administrador (admin/js/datos-pago.js `camposPago`), llena con lo que ya tiene (`partesDeTexto` de su
// resumen: el socio no lee su ficha). Guarda el servidor (POST /api/mi-casa { pago }, netlify/functions/mi-casa.mjs):
// su ficha, su resumen, la bitácora, el correo al equipo y el aviso con «Deshacer» para el administrador.
// La usan «Mis propiedades» (views/mis-casas.js) y el aviso «Faltan tus datos de pago» de Solicitudes.
import { h, toast, modal, fallaDelServidor, errorMessage } from './ui.js';
import { renderForm } from './form.js';
import { camposPago, partesDeTexto, faltaEnPago } from './datos-pago.js';
import { session, cargarMiResumen } from './session.js';

export function abrirMiPago({ texto = session.dueno?.datosPago, alGuardar } = {}) {
	texto = String(texto || '');
	const partes = partesDeTexto(texto);
	// Unos de antes, en texto libre: la nota de camposPago los muestra hasta que se llenen los campos.
	const form = renderForm(camposPago(() => true).filter((f) => f.type !== 'section'), { pago: partes || {}, datosPago: partes ? '' : texto });
	const guardar = h('button', { type: 'button', class: 'btn btn-primary' }, 'Guardar');
	const m = modal({
		title: 'Tus datos de pago',
		size: 'modal-lg', // Banco, Tipo y Moneda en una fila sin cortar su texto
		// Lo que no es obvio, en una línea: a quién le llegan y qué pasa con las reservas ya confirmadas.
		body: [h('p', { class: 'small text-muted' }, 'El cliente los recibe al confirmar. Las reservas ya confirmadas conservan la cuenta de antes.'), form.el],
		footer: [h('button', { type: 'button', class: 'btn btn-light', 'data-bs-dismiss': 'modal' }, 'Cancelar'), guardar]
	});
	guardar.addEventListener('click', async () => {
		const pago = form.getData().pago;
		const error = faltaEnPago(pago);
		if (error) return toast(error, 'warning');
		guardar.disabled = true;
		try {
			const res = await fetch('/api/mi-casa', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await session.user.getIdToken()}` }, body: JSON.stringify({ pago }) });
			const r = await res.json().catch(() => ({}));
			// Sin la cuenta de escritura del servidor no se puede guardar: que lo haga el administrador.
			if (res.status === 503) throw Object.assign(new Error('Por ahora no se pueden guardar desde aquí: avísale al administrador.'), { servidor: true });
			if (!res.ok) throw Object.assign(new Error(r.error || fallaDelServidor(res.status)), { servidor: true });
			// Lo que ve en su panel (y Solicitudes), al día.
			session.dueno = (await cargarMiResumen()) || session.dueno;
			toast(r.cambio ? 'Datos de pago guardados.' : 'Ya tenías esos datos.');
			m.close();
			alGuardar?.();
		} catch (err) {
			// Lo que dice el servidor, tal cual; lo demás (sin internet, la sesión) por el traductor de errores del panel.
			toast(err.servidor ? err.message : errorMessage(err), 'warning');
			guardar.disabled = false;
		}
	});
}
