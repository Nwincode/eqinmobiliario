// Cuenta de la empresa donde los socios depositan las comisiones (settings/cobro). La escribe solo el administrador
// (Propietarios, junto a «Todos los socios pueden cambiar»); la leen el administrador y los socios (firestore.rules).
// No va en settings/site, que es público. Las partes y el texto son los de admin/js/datos-pago.js (la misma pieza de
// la cuenta del socio): { pago, datosPago }. La usan «Ver lo que debo» de Solicitudes (views/solicitudes.js) y el correo
// del estado de cuenta (netlify/lib/estado-cuenta.mjs, con la cuenta de servicio). Vacía, no se muestra en ningún lado.
// Cada cambio deja su renglón en la bitácora (tipo «cobro») en el mismo lote, como los datos de pago de un socio, y el
// equipo recibe el correo de siempre (/api/aviso-pago, netlify/lib/avisos-pago.mjs). Quitarla es dejarla vacía.
import { db, doc, getDoc, writeBatch, serverTimestamp } from './firebase.js';
import { session } from './session.js';
import { anotar } from './bitacora-panel.js';
import { fotoCobro } from './bitacora.js';
import { h, toast, showError, modal, iconoBtn } from './ui.js';
import { renderForm } from './form.js';
import { pagoPorGuardar, camposPago } from './datos-pago.js';

const ref = () => doc(db, 'settings', 'cobro');

// { pago, datosPago } o null (sin cuenta, o sin poder leerla: entonces no se muestra nada).
export async function leerCobro() {
	try {
		const s = await getDoc(ref());
		return s.exists() && String(s.data().datosPago || '').trim() ? s.data() : null;
	} catch {
		return null;
	}
}

// Propietarios (solo el administrador): la cuenta en sus renglones y el lápiz que la abre para editarla.
export function tarjetaCobro() {
	const texto = h('p', { class: 'perm-nota', style: 'white-space:pre-line' });
	const card = h('div', { class: 'card perm-global mb-3' }, h('div', { class: 'card-body' },
		h('div', { class: 'perm-tit' }, h('strong', { class: 'flex-grow-1' }, 'Cuenta para las comisiones'),
			iconoBtn('icon-pencil', 'Editar la cuenta', { onclick: () => editar() })),
		texto));
	let actual = null;
	const pintar = (c) => {
		actual = c;
		texto.textContent = c ? c.datosPago : 'Sin cuenta: los socios no ven dónde depositar.';
	};
	const editar = () => {
		// Los mismos campos de la cuenta del socio (Banco, Tipo, Moneda, Número, A nombre de), sin su título ni su nota.
		const form = renderForm(camposPago(() => true).filter((f) => String(f.name || '').startsWith('pago.')), { pago: actual?.pago || {} });
		const guardar = h('button', { type: 'button', class: 'btn btn-primary' }, 'Guardar');
		const m = modal({
			title: 'Cuenta para las comisiones',
			size: 'modal-lg', // Banco, Tipo y Moneda en una fila sin cortar su texto
			body: [h('p', { class: 'small text-muted' }, 'Los socios la ven en «Ver lo que debo» y en su estado de cuenta del mes.'), form.el],
			footer: [h('button', { type: 'button', class: 'btn btn-light', 'data-bs-dismiss': 'modal' }, 'Cancelar'), guardar]
		});
		guardar.addEventListener('click', async () => {
			const r = pagoPorGuardar(form.getData().pago, { pagoAntes: actual?.pago || null });
			if (r.error) return toast(r.error, 'warning');
			guardar.disabled = true;
			try {
				// Lo de antes, leído ahora (no lo de la pantalla): las reglas comparan la foto con lo guardado.
				const antes = await getDoc(ref());
				const nuevo = { ...(r.pago ? { pago: r.pago } : {}), datosPago: r.datosPago || '' };
				const lote = writeBatch(db);
				const bitacoraId = anotar(lote, { tipo: 'cobro', objeto: 'cobro', antes: fotoCobro(antes.exists() ? antes.data() : {}), despues: fotoCobro(nuevo) }, true);
				lote.set(ref(), { ...nuevo, ...(bitacoraId ? { bitacoraId } : antes.exists() && antes.data().bitacoraId ? { bitacoraId: antes.data().bitacoraId } : {}), updatedAt: serverTimestamp() });
				await lote.commit();
				if (bitacoraId) session.user.getIdToken().then((t) => fetch('/api/aviso-pago', { method: 'POST', headers: { Authorization: `Bearer ${t}` } })).catch(() => {});
				pintar(r.pago ? { pago: r.pago, datosPago: r.datosPago } : null);
				toast(r.pago ? 'Cuenta guardada.' : 'Cuenta quitada.');
				m.close();
			} catch (err) { showError(err); guardar.disabled = false; }
		});
	};
	leerCobro().then(pintar);
	return card;
}
