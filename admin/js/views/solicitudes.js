// Solicitudes de reserva que llegan de la web. El socio ve las de sus casas y las responde;
// el administrador ve todas, con lo que falta responder y la comisión por cobrar.
// Comisión: el socio la paga a EQ el día de llegada y sube su comprobante; solo el administrador la marca pagada.
// Nada se borra: cada respuesta queda en el historial con quién y cuándo.
// Confirmar, cancelar, «No se rentó», pago recibido y comisión pagada pasan por admin/js/reservas.js (lo mismo que usa
// Rentas vacacionales): allí se escriben la reserva, sus fechas en la casa, la solicitud y el chat; lo del socio, por el
// servidor (/api/reservas). Los montos salen de admin/js/reservas-calculo.js, lo mismo que usa el servidor.
import '/js/calc-vacacional.js';
import { h, dato, statCard, mount, pageHeader, emptyState, toast, showError, errorMessage, modal, confirmDialog, badge, iconoBtn, menuMas, nombreYDatos, formatDate, hoy, dia, ahoraYa } from '../ui.js';
import { session } from '../session.js';
import { comisionPagada, cobrarComision, ponerComprobante, estadoServidor } from '../reservas.js';
import { TEXTO_LLEGADA_PASADA, cambioElPrecio, llegadaPasada, comprobanteVigente, conDatosDelChat, TEXTO_CONFIRMA_EQUIPO, TEXTO_PRECIO_CAMBIO, ultimoDelHistorial, diaQueConfirmo } from '../reservas-calculo.js';
import { cargarSolicitudes, ESTADOS, estado, textoQueda } from '../solicitudes-base.js';
import { DIAS_CORTE } from '../permisos-socio.js';
import { whatsappUrl, nNoches, sumarPorMoneda, dineroPorMoneda, correoValido, primerNombre, fechasReserva } from '../formato.js';
import { uploadImage, renderForm } from '../form.js';
import { money, ms, corregirCorreo, limpiarCorreo } from '../crm.js';
import { hace } from '../avisos-reglas.js';
import { avisarAvisos } from '../avisos.js';
import { fotosOcultas } from '../hilo.js';
import { estadoIA } from '../ia.js';
import { leerCobro } from '../cuenta-cobro.js';
import { pagoEnLinea } from '../datos-pago.js';
import { abrirMiPago } from '../mi-pago.js';

const V = window.EQVacacional;
// Comprobantes del pago a EQ subiendo ahora (por reserva) y cuánto se espera cada uno. `vista`: la pantalla de
// Solicitudes abierta ahora (si se salió y se volvió mientras subía, al terminar se pone al día esa, no la de antes).
const SUBIENDO = new Set();
const LIMITE_SUBIDA = 90_000;
const vista = { pintar: () => {}, recargar: () => {} };
// Atraso de la comisión, según V.nivelComision().
const ATRASO = [['Al día', 'secondary'], ['Vencida', 'warning'], ['+24 h', 'danger'], ['+72 h · fuera del sitio', 'danger']];

export async function render(container, [codigo] = []) {
	const recargar = () => { container.replaceChildren(); return render(container, [codigo]); };
	const [S, iaActiva] = await Promise.all([cargarSolicitudes({ recargar: () => recargar() }), estadoIA()]);
	const { admin, equipo, leads: todas, chats, datosChat, porResponder, revisiones, fotos, deHoy, propietarios, netos, variosChats,
		reservaDe, puedeCancelar, puedeNoMeLlego, debidas, solicitudDe, moraDe, teToca, alerta, ocupada, repetidaDe, seCruzaCon, cuenta, montosDe, plataDe, pasada, sinConfirmar,
		puedeConfirmar, puedePagoRecibido, hacer, confirmar, pagoRecibido, noMeLlego, noSeDio, cancelar } = S;
	// Primero la que se abrió por enlace, luego las que tienen un mensaje del cliente sin responder y las pendientes.
	// Cotizada por debajo del precio de la casa: la confirma el administrador, va arriba.
	const orden = (l) => (l.reserva.codigo === codigo ? 0 : teToca(l) ? 0.5 : porResponder.has(l.reserva.codigo) ? 1 : estado(l) === 'pendiente' ? 2 : 3);
	const leads = todas.sort((a, b) => orden(a) - orden(b) || ms(b.createdAt) - ms(a.createdAt));
	vista.recargar = () => (container.isConnected ? recargar() : undefined);

	// El socio sube la foto de su transferencia o depósito. Mientras sube, su botón se apaga y dice «Subiendo…» (otro toque
	// o una pestaña que se repinta no suben otra: SUBIENDO, por reserva); si no termina en LIMITE_SUBIDA, se dice y se
	// puede volver a intentar. El archivo que llegara tarde queda sin usar: la reserva guarda solo el que sí se registró.
	function subirComprobante(res) {
		if (SUBIENDO.has(res.id)) return;
		const archivo = h('input', { type: 'file', accept: 'image/*', onchange: async () => {
			const foto = archivo.files[0];
			if (!foto || SUBIENDO.has(res.id)) return;
			SUBIENDO.add(res.id);
			vista.pintar();
			let path;
			try {
				let vence;
				const tarde = new Promise((_, mal) => { vence = setTimeout(() => mal(Object.assign(new Error('lenta'), { code: 'subida/lenta' })), LIMITE_SUBIDA); });
				// Solo la ruta: Storage no abre comprobantes/ a nadie; lo sirve /api/foto (verComprobante).
				({ path } = await Promise.race([uploadImage(foto, `comprobantes/${res.id}`, null, undefined, { sinEnlace: true }), tarde]).finally(() => clearTimeout(vence)));
			} catch (err) {
				const red = err?.code === 'subida/lenta' || /^storage\/(retry-limit-exceeded|canceled|unknown)$/.test(err?.code || '') || err?.code === 'auth/network-request-failed';
				toast(red ? 'No se pudo subir el comprobante: la conexión está lenta o se cortó. Vuelve a intentarlo.' : `No se pudo subir el comprobante: ${errorMessage(err)}`, 'warning');
				SUBIENDO.delete(res.id);
				return vista.pintar();
			}
			// Apagado hasta que la reserva lo registra; después la pantalla abierta se repinta con lo guardado.
			try { await ponerComprobante(res, path); toast('Comprobante enviado.'); avisarAvisos(); } catch (err) { showError(err); }
			SUBIENDO.delete(res.id);
			vista.pintar();
			await vista.recargar();
		} });
		archivo.click();
	}
	// El comprobante del pago a EQ lo sirve el servidor (/api/foto { reserva }: el administrador y el socio de la reserva).
	// La pestaña se abre al tocar (si no, el navegador la bloquea) y recibe la foto cuando llega.
	async function verComprobante(res) {
		const ventana = window.open('', '_blank');
		try {
			const r = await fetch('/api/foto', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await session.user.getIdToken()}` }, body: JSON.stringify({ reserva: res.id }) });
			if (!r.ok) throw new Error(r.status === 403 ? 'Este comprobante no es de tus reservas.' : `No se pudo abrir el comprobante (${r.status}).`);
			const url = URL.createObjectURL(await r.blob());
			if (ventana) ventana.location.href = url; else window.open(url, '_blank');
		} catch (err) { ventana?.close(); showError(err); }
	}
	// El botón del comprobante: mientras sube, apagado y con «Subiendo…».
	const botonComprobante = (com, res) => (SUBIENDO.has(res.id)
		? h('button', { type: 'button', class: 'btn-toque btn btn-sm btn-outline-secondary', disabled: true, 'aria-live': 'polite' },
			h('span', { class: 'spinner-border spinner-border-sm me-1', 'aria-hidden': 'true' }), 'Subiendo…')
		: iconoBtn('icon-upload', com.comprobante ? 'Cambiar comprobante' : 'Subir comprobante de la comisión', { onclick: () => subirComprobante(res) }));

	// La alerta de cada mañana: confirmada, llegada pasada y sin «Pago recibido». Si el equipo supo que el cliente pagó,
	// «Cobrar comisión»: desde ahí su atraso cuenta para apagarle los permisos al socio (permisos-socio.js cuentaParaCorte).
	async function cobrar(l, res) {
		if (!(await confirmDialog(`${l.reserva.codigo}: ¿el cliente sí pagó? Se cobra la comisión (${money(res.comision.monto, res.moneda)}) y, si el socio se atrasa ${DIAS_CORTE} días, se le apagan los permisos.`, { okText: 'Cobrar comisión', danger: false }))) return;
		await hacer(async () => { await cobrarComision(res); toast('Comisión por cobrar.'); });
	}

	async function pagada(res, nivel, titulo) {
		if (!(await confirmDialog(`${res.codigo || titulo}: ¿ya recibiste la comisión (${money(res.comision.monto, res.moneda)})?`, { okText: 'Marcar pagada', danger: false }))) return;
		await hacer(async () => {
			await comisionPagada({ ...res, propertyTitulo: res.propertyTitulo || titulo }, nivel);
			toast('Comisión pagada.');
		});
	}


	// Quién hizo qué y cuándo con esta solicitud: lo último que pasó a la vista (un correo corregido o reenviado no lo
	// tapa: ultimoDelHistorial); todo, al abrirlo.
	function historial(sol) {
		const renglones = (sol.historial || []).filter((x) => x?.que);
		if (!renglones.length) return null;
		// Los renglones guardados antes del cambio dicen «No se dio»: se muestran con el nombre de hoy.
		const linea = (x) => `${String(x.que).replace(/^No se dio/, 'No se rentó')} · ${x.nombre || ''}${x.nombre ? ' · ' : ''}${formatDate(x.cuando)}`;
		const ultimo = ultimoDelHistorial(renglones);
		// El motivo va con el renglón que lo puso (el que la cerró: lo último que pasó), no con una nota de después.
		const conMotivo = (x) => linea(x) + (sol.motivo && x === ultimo ? ` · ${sol.motivo}` : '');
		if (renglones.length === 1) return h('div', { class: 'small text-muted' }, conMotivo(ultimo));
		return h('details', { class: 'small text-muted' }, h('summary', {}, conMotivo(ultimo)),
			h('ol', { class: 'mb-0 ps-3' }, renglones.map((x) => h('li', {}, conMotivo(x)))));
	}

	// Corregir el correo del cliente (crm.js corregirCorreo: el mismo que usa su ficha de cliente). Con el formulario del panel:
	// revisa el formato y sugiere «¿Quisiste decir …?». Al guardar se le manda un enlace nuevo de su reserva (el viejo deja de
	// servir: pudo llegar a otra persona; /api/reenviar-enlace): el botón dice a qué
	// correo, tal como se guarda (un error de dedo mandaría su reserva a otra persona); con el mismo correo, «Reenviar a …».
	function corregirElCorreo(l) {
		const form = renderForm([{ name: 'email', label: 'Correo del cliente', type: 'email', required: true }], { email: l.email || '' });
		const campo = form.el.querySelector('input[type=email]');
		const texto = h('span', { class: 'text-break' });
		const avion = h('span', { class: 'icon-paper-plane me-1', 'aria-hidden': 'true' });
		// Lo mismo que revisa el servidor: abierta (sin responder o confirmada) y su salida no ha pasado.
		const reenvia = ['pendiente', 'confirmada'].includes(estado(l)) && l.reserva.salida >= hoy();
		// Junto a «Cancelar», nunca en otra fila: ocupa lo que queda y la dirección parte dentro del botón (no se recorta: se lee entera).
		const guardar = h('button', { class: 'btn btn-primary text-start', style: 'flex: 1 1 0; min-width: 0', onclick: async (e) => {
			const boton = e.currentTarget;
			if (!form.validate()) return;
			boton.disabled = true;
			try {
				const r = await corregirCorreo(l, form.getData().email);
				m.close();
				const nuevo = r.rotado ? ' (el enlace de antes ya no sirve)' : '';
				if (r.enviado) toast(`${r.cambio ? 'Correo corregido: l' : 'L'}e mandamos el enlace nuevo de su reserva a ${r.enviado}${nuevo}.`);
				else if (reenvia) toast(`${r.cambio ? 'Correo corregido, pero el' : 'El'} enlace nuevo no se le mandó${r.motivo ? ` (${r.motivo.replace(/\.$/, '')})` : ''}${nuevo}: vuelve a intentarlo con el mismo correo.`, 'warning');
				else if (!r.cambio) toast('Ya tenía ese correo.');
				else toast(`Correo corregido: los próximos avisos le llegan ahí${nuevo}.`);
				await recargar();
			} catch (err) { showError(err); boton.disabled = false; }
		} }, avion, texto);
		const pintarBoton = () => {
			const nuevo = limpiarCorreo(campo?.value);
			const igual = nuevo === limpiarCorreo(l.email);
			// Con el mismo correo de ahora, en una reserva abierta: «Reenviar a …» (otro enlace nuevo, si el anterior no salió).
			texto.textContent = !correoValido(nuevo) ? 'Guardar' : igual ? (reenvia ? `Reenviar a ${nuevo}` : 'Guardar') : reenvia ? `Guardar y reenviar a ${nuevo}` : `Guardar ${nuevo}`;
			guardar.disabled = igual && !reenvia;
			avion.hidden = !(reenvia && correoValido(nuevo));
		};
		campo?.addEventListener('input', pintarBoton);
		pintarBoton();
		const m = modal({ title: `Correo · ${l.reserva.codigo}`, body: form.el, footer: [h('button', { class: 'btn btn-light', 'data-bs-dismiss': 'modal' }, 'Cancelar'), guardar] });
	}

	// La ganancia de EQ de una reserva: cuándo se paga y cómo va, y sus botones (ver y subir el comprobante; marcarla
	// pagada). Lo mismo en la tarjeta de una solicitud y en la de una reserva sin solicitud (tarjetaReserva).
	const icono = (i) => h('span', { class: `icon-${i} me-1`, 'aria-hidden': 'true' });
	const boton = (texto, clase, onclick, i) => h('button', { type: 'button', class: `btn-toque btn btn-sm ${clase}`, onclick }, icono(i), texto);
	const lineaComision = (com, nivel) => h('div', { class: 'small d-flex flex-wrap align-items-center gap-2' }, h('span', {}, icono('money'), `Comisión: se paga el ${dia(com.vence)}`),
		com.pagada ? badge('Pagada', 'success') : [badge(...ATRASO[nivel]), com.comprobante ? badge('Comprobante enviado', 'info') : null]);
	// A la vista, lo que se hace con la ganancia de EQ: «Pagada» (equipo) y, mientras sube, «Subiendo…» apagado (un segundo
	// toque no sube otra). Ver y subir el comprobante van en el ⋮ de la tarjeta (masComision).
	const botonesComision = (com, res, nivel, titulo) => [
		!com.pagada && !admin && SUBIENDO.has(res.id) ? botonComprobante(com, res) : null,
		!com.pagada && session.isAdmin ? boton('Pagada', 'btn-success', () => pagada(res, nivel, titulo), 'money') : null];
	const masComision = (com, res) => [
		com.comprobante ? { icono: 'icon-file-image-o', texto: 'Ver comprobante de la comisión', onclick: () => verComprobante(res) } : null,
		!com.pagada && !admin && !SUBIENDO.has(res.id) ? { icono: 'icon-upload', texto: com.comprobante ? 'Cambiar comprobante' : 'Subir comprobante de la comisión', onclick: () => subirComprobante(res) } : null];
	// Una sola fila de botones: lo secundario en un ⋮ al final (borrar o anular, al final y en rojo).
	const mas = (titulo, items) => menuMas(`Más acciones: ${titulo}`, items, { cls: 'btn-outline-secondary' });

	// Una reserva que debe ganancia de EQ y no tiene solicitud que se vea (sin chat: el socio no la ve en la lista): la
	// misma tarjeta, con lo de su ganancia y nada de lo que se responde en una solicitud.
	function tarjetaReserva(res) {
		const nivel = V.nivelMora(conDatosDelChat(res, datosChat[res.codigo]), Date.now());
		return h('div', { class: 'card mb-2', dataset: { codigo: res.codigo || res.id } }, h('div', { class: 'card-body' },
			nombreYDatos((admin ? res.huesped : primerNombre(res.huesped)) || 'Reserva sin chat', [res.codigo, res.propertyTitulo, admin && propietarios.find((p) => p.id === res.propietarioId)?.nombre].filter(Boolean).join(' · '),
				[badge(...ESTADOS.confirmada)], { envuelve: true }),
			h('div', {}, `${fechasReserva(res)} · ${nNoches(res.noches)}`),
			h('div', { class: 'small' }, `${admin ? 'Socio' : 'Tu parte'} ${money(res.costoSocio, res.moneda)} · Comisión ${money(res.comision.monto, res.moneda)}`),
			lineaComision(res.comision, nivel),
			h('div', { class: 'd-flex flex-wrap align-items-center gap-2 mt-2' }, botonesComision(res.comision, res, nivel, res.propertyTitulo), mas(res.codigo || res.propertyTitulo, masComision(res.comision, res)))));
	}

	// La fila de botones de una solicitud. A la vista: WhatsApp, chat y un solo botón, lo primero que toca de
	// [Confirmar, Pago recibido, Pagada, Cobrar comisión] (o «No se rentó» si no se puede confirmar); lo demás va en el ⋮, con
	// lo que anula (No se rentó, Cancelar reserva, No me llegó) al final y en rojo. El correo del cliente (equipo) va en el
	// ⋮ con su dirección; si rebotó, ya lo dice la línea roja de la tarjeta.
	// El ⋮ de la tarjeta; si solo lleva lo del celular (el correo), el botón tampoco se ve desde tableta (no abre un menú vacío).
	const masAcciones = (titulo, items) => {
		const lista = items.filter(Boolean);
		const caja = mas(titulo, lista);
		if (caja && lista.every((x) => x.cls === 'd-md-none')) caja.classList.add('d-md-none');
		return caja;
	};
	function filaAcciones(l, { est, res, com, nivel, ch, yaOcupada }) {
		const r = l.reserva;
		const pendiente = est === 'pendiente' && deHoy(l.propertyId);
		const item = (texto, i, onclick, peligro = false) => ({ icono: `icon-${i}`, texto, onclick, peligro });
		const acciones = [
			pendiente && puedeConfirmar(l) ? item('Confirmar', 'check', () => confirmar(l)) : null,
			puedePagoRecibido(l) ? item('Pago recibido', 'money', () => pagoRecibido(l)) : null,
			// Llegada pasada sin pago marcado: lo que toca es «Cobrar comisión» (la alerta de cada mañana); «Pagada», al ⋮.
			com && !com.pagada && !com.cobrar && !res.pagoRecibido && session.isAdmin && llegadaPasada(r.llegada, ahoraYa()) && ch?.estado === 'confirmada'
				? item('Cobrar comisión', 'check', () => cobrar(l, res)) : null,
			// «Comisión pagada»: la acción no se llama igual que el estado «Pagada».
			com && !com.pagada && session.isAdmin ? item('Comisión pagada', 'money', () => pagada(res, nivel, l.propertyTitulo)) : null
		].filter(Boolean);
		const noSeDioItem = pendiente ? item('No se rentó', 'close', () => noSeDio(l, yaOcupada ? 'Fechas no disponibles' : ''), true) : null;
		// Sin nada que confirmar ni cobrar, «No se rentó» es lo que toca: va a la vista (gris para el socio, como antes).
		const principal = acciones[0] || noSeDioItem;
		const clase = principal === noSeDioItem && !admin ? 'btn-outline-secondary' : principal?.texto === 'Comisión pagada' ? 'btn-success' : principal?.texto === 'Cobrar comisión' ? 'btn-outline-primary' : 'btn-primary';
		return h('div', { class: 'd-flex align-items-center gap-2 mt-2' },
			// Con el cliente solo habla el equipo por WhatsApp; el socio le escribe por el chat y al equipo, por WhatsApp.
			!admin ? (equipo ? iconoBtn('icon-whatsapp', `WhatsApp a ${equipo.nombre}`, { href: whatsappUrl(equipo.whatsapp,
				`Hola, soy ${session.dueno?.nombre || session.profile?.nombre || 'el socio'}. Te escribo por la solicitud ${r.codigo} de ${l.propertyTitulo} (${fechasReserva(r)}).`), target: '_blank', rel: 'noopener' }) : null)
				: iconoBtn('icon-whatsapp', `WhatsApp a ${l.nombre}`, { href: whatsappUrl(l.telefono, est === 'no'
					? `Hola ${l.nombre}, te escribimos de Equipo Inmobiliario. ¿Pudiste reservar ${l.propertyTitulo} para ${fechasReserva(r)}?`
					: `Hola ${l.nombre}, te escribo por tu solicitud ${r.codigo} de ${l.propertyTitulo} (${fechasReserva(r)}).`), target: '_blank', rel: 'noopener' }),
			// La conversación vive en Mensajes (una sola: el hilo con sus acciones).
			// El mensaje sin responder: un punto sobre el chat (como la campana; no se sabe cuántos son), que lleva a contestar.
			chats[r.codigo] ? ((b) => { if (porResponder.has(r.codigo)) { b.classList.add('position-relative'); b.setAttribute('aria-label', 'Chat con el cliente: mensaje sin responder'); b.append(h('span', { class: 'nav-aviso avisos-numero sol-punto', 'aria-hidden': 'true' })); } return b; })(iconoBtn('icon-comments', 'Chat con el cliente', { href: `#/mensajes/${encodeURIComponent(r.codigo)}` })) : null,
			// Mientras sube el comprobante de la comisión: «Subiendo…» apagado (un segundo toque no sube otra).
			com && !com.pagada && !admin && SUBIENDO.has(res.id) ? botonComprobante(com, res) : null,
			principal ? boton(principal.texto, `${clase} sol-principal`, principal.onclick, principal.icono.slice(5)) : null,
			// En el ⋮: lo que no cupo a la vista, el comprobante de la comisión, el correo y, al final y en rojo, lo que anula.
			// Con el pago recibido o el día de llegada ya empezado, cancelar anularía la comisión: solo el administrador (el
			// servidor lo exige: motivoParaNoCancelar en admin/js/reservas-calculo.js).
			masAcciones(r.codigo, [
				...acciones.slice(principal === acciones[0] ? 1 : 0),
				...(com ? masComision(com, res) : []),
				// El correo del cliente: en el celular, aquí; desde tableta, a la vista al final de la fila (abajo).
				admin ? { icono: 'icon-envelope-o', texto: l.email ? `Corregir el correo (${l.email})` : 'Poner el correo', onclick: () => corregirElCorreo(l), cls: 'd-md-none' } : null,
				principal !== noSeDioItem ? noSeDioItem : null,
				est === 'confirmada' && (session.isAdmin ? r.salida > hoy() : puedeCancelar(l)) ? { icono: 'icon-ban', texto: 'Cancelar reserva', peligro: true, onclick: () => cancelar(l) } : null,
				!admin && est === 'confirmada' && puedeNoMeLlego(l) ? { icono: 'icon-ban', texto: 'No me llegó', peligro: true, onclick: () => noMeLlego(l) } : null]),
			// Desde tableta, el correo al que le llegan los avisos de su reserva y su lápiz, al final de la fila (lo lee el servidor
			// de la solicitud); en el celular va en el ⋮ para no sumar una fila.
			admin ? h('span', { class: 'd-none d-md-inline-flex align-items-center gap-2 sol-correo', style: 'min-width:0' },
				h('span', { class: `small text-truncate ${l.reboteCorreo ? 'text-danger' : 'text-muted'}` }, h('span', { class: 'icon-envelope-o me-1', 'aria-hidden': 'true' }), l.email || 'Sin correo'),
				iconoBtn('icon-pencil', 'Corregir el correo', { onclick: () => corregirElCorreo(l) })) : null);
	}

	// La tarjeta de una solicitud, la misma para el socio y el equipo y para todos sus momentos (mejora de la tarjeta):
	//  1. nombre; casa · código · hace (el código y el socio, desde tableta) con el estado al final (nombreYDatos);
	//  2. fechas, noches y personas con su ícono y el monto que le importa a quien mira (el socio, su parte con la casita; el
	//     equipo, lo que paga el cliente con la tarjeta);
	//  3. «lo que sigue» en una línea con su ícono y su color, la «i» y los avisos que cambian la decisión, con su palabra;
	//  4. la fila de botones (filaAcciones), con el número de mensajes sin responder sobre el chat.
	// El porqué de todo (el plazo, cada aviso, el dinero completo, la comisión, el historial y el correo) va en la ventana de
	// la «i» (detalleSolicitud), con palabras de quien la usa.
	function tarjeta(l) {
		const r = l.reserva;
		const sol = l.solicitud || {};
		const est = estado(l);
		// Una reserva ya confirmada muestra lo que quedó guardado (su comisión), no la cuenta con los precios de hoy.
		const res = est === 'confirmada' ? reservaDe(l) : null;
		// Todo en la moneda de la solicitud (la que vio el cliente): si la casa cambió de moneda después, la cuenta con la
		// casa de hoy saldría en otra y no se muestra (esa solicitud no se confirma: sinConfirmar lo dice).
		const c = plataDe(l);
		const ch = datosChat[r.codigo];
		const mon = res?.moneda || r.moneda || 'USD';
		const com = res?.comision?.monto > 0 ? res.comision : null;
		// El atraso que castiga (V.nivelMora): solo si se sabe que el cliente pagó (pago marcado o «Cobrar comisión»).
		const nivel = com ? V.nivelMora(conDatosDelChat(res, ch), Date.now()) : 0;
		const aviso = alerta(l);
		const tarde = aviso === 'tarde';
		const yaOcupada = ocupada(l);
		const x = { l, r, sol, est, res, c, ch, mon, com, nivel, yaOcupada };
		const sigue = loQueSigue(x);
		const avisos = avisosDe(x);
		const abrir = () => detalleSolicitud(x, sigue, avisos);
		const info = h('button', { type: 'button', class: 'btn btn-link p-0 sol-info', 'aria-label': 'Ver el detalle de esta solicitud', title: 'Ver el detalle', onclick: abrir },
			h('span', { class: 'icon-info-circle', 'aria-hidden': 'true' }));
		// En «Ver lo que debo» (filtro «cobrar») el monto que importa es la comisión que se debe.
		const monto = filtro.estado === 'cobrar' && com
			? dato('icon-money', money(com.monto, mon), 'sol-monto', 'Comisión')
			: admin
				? dato('icon-credit-card', money(r.total, r.moneda), 'sol-monto', 'Lo que paga el cliente')
				: c ? dato('icon-home', money(c.costoSocio, mon), 'sol-monto', 'Tu parte') : null;
		// El estado: con el pago del cliente marcado, «Pagada» (antes, una etiqueta aparte «Pago recibido»).
		const pildora = ch?.estado === 'pagada' && est === 'confirmada' ? ['Pagada', 'success'] : ESTADOS[est];
		return h('div', { class: `card mb-2${r.codigo === codigo ? ' border-primary' : tarde ? ' border-warning' : ''}`, dataset: { codigo: r.codigo } }, h('div', { class: 'card-body' },
			// La casa primero; el código y el socio solo desde tableta (en el celular no cabían y el código no se usa).
			nombreYDatos((admin ? l.nombre : primerNombre(l.nombre)) || '(sin nombre)',
				[l.propertyTitulo || '', h('span', { class: 'd-none d-md-inline' }, ` · ${r.codigo}`), ' · ', h('span', { class: tarde ? 'text-danger' : null }, hace(ms(l.createdAt))),
					h('span', { class: 'd-none d-md-inline' }, [netos[l.propertyId]?.codigoSocio && `Código del socio: ${netos[l.propertyId].codigoSocio}`, admin && propietarios.find((p) => p.id === l.propietarioId)?.nombre].filter(Boolean).map((t) => ` · ${t}`).join(''))],
				[badge(...pildora)], { envuelve: true }),
			// Datos con ícono, lo que sigue y los avisos; el monto a la derecha. En el celular, lo que sigue baja a su línea.
			h('div', { class: 'sol-lineas' },
				h('span', { class: 'sol-datos' }, dato('icon-calendar-o', fechasReserva(r), '', 'Fechas'), dato('icon-moon-o', r.noches, '', nNoches(r.noches)),
					dato('icon-users', r.huespedes, '', `${r.huespedes} ${r.huespedes === 1 ? 'persona' : 'personas'}`)),
				h('span', { class: 'sol-sigue' },
					h('span', { class: `sol-sigue-txt ${sigue.cls}`, title: sigue.titulo || null }, h('span', { class: `icon-${sigue.icono} me-1`, 'aria-hidden': 'true' }), sigue.corto),
					info,
					avisos.map((a) => h('button', { type: 'button', class: 'btn p-0 border-0 sol-aviso', 'aria-label': `${a.largo}: ver por qué`, title: a.largo, onclick: abrir },
						badge(h('span', {}, h('span', { class: `icon-${a.icono} me-1`, 'aria-hidden': 'true' }), a.corto), a.tipo)))),
				monto),
			// Una sola fila: WhatsApp y chat en ícono, UN botón con lo que toca ahora y lo demás en el ⋮ (mejora 14).
			filaAcciones(l, { est, res, com, nivel, ch, yaOcupada })));
	}

	// Lo que sigue, en una línea corta, con su ícono y su color (rojo si urge); `largo` va en la ventana.
	function loQueSigue({ l, r, sol, est, res, ch, com, nivel, mon }) {
		const p = S.plazoDe(l);
		const urge = p?.vence && p.vence - Date.now() < 6 * 3600000;
		const plazoCorto = p?.vence ? textoQueda(p.vence - Date.now(), 'Vence en') : '';
		const largoPlazo = p ? S.textoPlazo(p).replace(/^Vence en [^:]+:/, p.vence ? `Vence el ${formatDate(new Date(p.vence))}:` : '$&') : '';
		const noConfirma = sinConfirmar(l);
		if (est === 'pendiente') {
			// El plazo va también en la línea corta: lo que vence solo se dice donde pasa.
			const yVence = plazoCorto ? ` · ${plazoCorto.toLowerCase()}` : '';
			if (teToca(l)) return { icono: 'exclamation-triangle', cls: 'text-danger', corto: `Te toca confirmar${yVence}`, largo: `${TEXTO_CONFIRMA_EQUIPO}.${largoPlazo ? ` ${largoPlazo}` : ''}` };
			if (pasada(l)) return { icono: 'exclamation-triangle', cls: 'text-danger', corto: 'La llegada ya pasó', largo: TEXTO_LLEGADA_PASADA };
			if (noConfirma) return { icono: 'exclamation-triangle', cls: 'text-danger', corto: `No se puede confirmar${yVence}`, largo: `${noConfirma}${largoPlazo ? ` ${largoPlazo}` : ''}` };
			if (p?.vence) return { icono: 'clock-o', cls: urge ? 'text-danger' : 'text-muted', corto: plazoCorto, titulo: `Vence ${formatDate(new Date(p.vence))}`, largo: largoPlazo };
			return { icono: 'clock-o', cls: 'text-muted', corto: 'Sin responder', largo: 'Esperando que alguien la confirme o diga «No se rentó».' };
		}
		// La comisión manda cuando ya cuenta (pagada, o con atraso: «Cobrar comisión», comprobante del cliente, días de «No me
		// llegó» vencidos o reserva sin chat; V.cobrable), aunque el chat no esté en «pagada».
		const casas = admin ? 'las casas del socio salen' : 'tus casas salen';
		if (est === 'confirmada' && com?.pagada) return { icono: 'check-circle', cls: 'text-success', corto: 'Comisión pagada', largo: `La comisión de ${money(com.monto, mon)} ya está pagada.` };
		if (est === 'confirmada' && com && nivel >= 1) return { icono: 'money', cls: 'text-danger', corto: `Comisión ${money(com.monto, mon)} atrasada${nivel >= 3 ? ': fuera del sitio' : ''}`, largo: `La comisión de ${money(com.monto, mon)} se pagaba el ${dia(com.vence)}. A las 72 horas de atraso ${casas} del sitio hasta que Equipo Inmobiliario la marque pagada.` };
		if (est === 'confirmada' && ch?.estado === 'pagada') {
			if (!com) return { icono: 'check-circle', cls: 'text-success', corto: 'Pago recibido', largo: 'El cliente pagó y ya tiene la dirección.' };
			if (com.comprobante) return { icono: 'file-image-o', cls: 'text-primary', corto: 'Comprobante de comisión enviado', largo: `Se envió el comprobante de la comisión (${money(com.monto, mon)}): Equipo Inmobiliario la marca pagada al revisarlo.` };
			return { icono: 'money', cls: 'text-muted', corto: `Comisión ${money(com.monto, mon)} el ${dia(com.vence)}`, largo: `La comisión de ${money(com.monto, mon)} se paga a Equipo Inmobiliario el ${dia(com.vence)}, el día de llegada.` };
		}
		if (est === 'confirmada') {
			const noLlego = !admin && res && puedeNoMeLlego(l) ? ` Si no te pagó, toca «No me llegó» (en el ⋮) antes del ${dia(V.sumarDias(V.ultimoDiaNoLlego(res), 1))}; después la comisión cuenta como cobrada.` : '';
			if (ch?.estado === 'confirmada' && comprobanteVigente(ch)) return { icono: 'file-image-o', cls: 'text-primary', corto: 'Subió su comprobante', largo: `El cliente subió la foto de su pago. Revisa que te haya llegado y toca «Pago recibido»: entonces recibe la dirección.${noLlego}` };
			if (ch?.estado === 'confirmada' && ch.pagoReabierto) return { icono: 'exclamation-triangle', cls: 'text-warning', corto: 'Se le pidió otro comprobante', largo: `Se le pidió al cliente que revise su pago y suba otro comprobante.${noLlego}` };
			if (p?.sinPlazo) return { icono: 'clock-o', cls: 'text-muted', corto: 'Esperando su pago', largo: `${S.textoPlazo(p)}${noLlego}` };
			if (p?.vence) return { icono: 'clock-o', cls: urge ? 'text-danger' : 'text-muted', corto: `Pago: ${plazoCorto.toLowerCase()}`, titulo: `Vence ${formatDate(new Date(p.vence))}`, largo: `${largoPlazo}${noLlego}` };
			return { icono: 'clock-o', cls: 'text-muted', corto: r.salida < hoy() ? 'Terminó' : 'Esperando su pago', largo: noLlego.trim() || 'Confirmada.' };
		}
		const motivo = sol.motivo ? String(sol.motivo) : '';
		return { icono: est === 'cancelada' ? 'ban' : 'info-circle', cls: 'text-muted', corto: motivo || ESTADOS[est][0], largo: motivo ? `${ESTADOS[est][0]}: ${motivo}.` : `${ESTADOS[est][0]}.` };
	}

	// Los avisos que cambian lo que se decide: palabra corta en la tarjeta (con su color) y el porqué en la ventana. El mensaje
	// sin responder no va aquí: es el número sobre el botón del chat.
	function avisosDe({ l, r, est, ch }) {
		const out = [];
		const cruce = est === 'pendiente' && !ocupada(l) && seCruzaCon(l);
		if (alerta(l) === 'bloqueada') out.push({ icono: 'exclamation-triangle', tipo: 'danger', corto: 'Fechas bloqueadas', largo: 'Revisar: fechas bloqueadas', texto: 'Después de esta solicitud esas noches se bloquearon a mano en la casa. Revisa si el cliente se cerró por fuera.' });
		if (ocupada(l)) out.push({ icono: 'exclamation-triangle', tipo: 'warning', corto: 'Ya ocupadas', largo: 'Esas fechas ya tienen otra reserva', texto: 'Alguna de estas noches ya está reservada. Ciérrala con «No se rentó» (motivo: fechas no disponibles).' });
		if (cruce) out.push({ icono: 'exclamation-triangle', tipo: 'danger', corto: 'Choca con otra', largo: `Se cruza con otra solicitud: ${cruce}`, texto: `Otra solicitud (${cruce}) pide alguna de estas noches. Si confirmas esta, la otra se cierra sola.` });
		const rep = repetidaDe(l);
		if (rep) out.push({ icono: 'files-o', tipo: 'warning', corto: '¿Repetida?', largo: `Posible repetida de ${rep}`, texto: `El mismo cliente pidió las mismas fechas en ${rep}. Responde una y cierra la otra.` });
		if (est === 'pendiente' && cambioElPrecio(montosDe(l), cuenta(l))) out.push({ icono: 'refresh', tipo: 'warning', corto: 'Cambió el precio', largo: TEXTO_PRECIO_CAMBIO, texto: `${TEXTO_PRECIO_CAMBIO}: se registra lo que se le cotizó.` });
		if (admin && l.reboteCorreo) out.push({ icono: 'envelope-o', tipo: 'danger', corto: 'Correo rebotó', largo: 'El correo no llegó', texto: 'El correo no llegó: escríbele por WhatsApp o corrígelo.' });
		// La revisión del comprobante con la IA (solo un aviso: nunca decide) y las fotos que el socio no ve: lo mismo que
		// decide /api/foto (estadoDeFoto, hilo.js).
		if (est === 'confirmada' && ch?.estado === 'confirmada') {
			const rv = revisiones[l.id];
			const ocultas = fotosOcultas(fotos[r.codigo] || [], { chat: ch, rv, ia: iaActiva, ahora: ahoraYa() });
			const vigente = comprobanteVigente(ch);
			const oculta = vigente && ocultas.some((o) => o.m.id === ch.comprobanteMensaje);
			if (!admin && oculta) out.push({ icono: 'info-circle', tipo: 'secondary', corto: 'En revisión', largo: 'El equipo está revisando la foto del comprobante', texto: 'El equipo está revisando la foto del comprobante.' });
			const leida = vigente && rv?.texto && rv.mensaje === ch.comprobanteMensaje && !(!admin && oculta);
			if (leida) out.push({ icono: rv.cuadra && !rv.oculta ? 'check-circle' : 'exclamation-triangle', tipo: rv.cuadra && !rv.oculta ? 'success' : 'danger', corto: rv.cuadra && !rv.oculta ? 'Comprobante cuadra' : 'Revisar comprobante',
				largo: rv.texto, texto: `${rv.texto}${[rv.leido?.banco, rv.leido?.referencia && `ref. ${rv.leido.referencia}`].filter(Boolean).map((t) => ` · ${t}`).join('')}` });
			if (admin && ocultas.length) out.push({ icono: 'eye-slash', tipo: 'danger', corto: ocultas.length === 1 ? 'Foto oculta' : `${ocultas.length} fotos ocultas`, largo: ocultas.length === 1 ? `Foto oculta al socio: ${ocultas[0].marca}` : `${ocultas.length} fotos ocultas al socio`,
				texto: `${ocultas.length === 1 ? `Foto oculta al socio: ${ocultas[0].marca}` : `${ocultas.length} fotos ocultas al socio`}. Revísalas en el chat, donde está «Mostrar al socio».`, enlace: `#/mensajes/${encodeURIComponent(r.codigo)}` });
		}
		return out;
	}

	// La ventana de la «i»: lo que sigue, los avisos, el dinero completo, la comisión, el historial y (equipo) el correo.
	function detalleSolicitud({ l, r, sol, c, mon, com, nivel }, sigue, avisos) {
		const tit = (t) => h('h3', { class: 'h6 text-uppercase text-muted mt-3 mb-1 sol-det-tit' }, t);
		const fila = (icono, texto, valor, cls = '') => h('div', { class: `sol-det-fila ${cls}` }, h('span', {}, icono ? h('span', { class: `icon-${icono} me-2 text-muted`, 'aria-hidden': 'true' }) : null, texto), h('strong', {}, valor));
		const nota = (icono, texto, cls = '', enlace = null) => h('div', { class: `sol-det-nota ${cls}` }, h('span', { class: `icon-${icono} me-2`, 'aria-hidden': 'true' }),
			h('span', {}, texto, enlace ? [' ', h('a', { href: enlace }, 'Revisar en el chat')] : null));
		const otros = c ? Number(r.total) - Number(c.costoSocio) - Number(c.ganancia) : null;
		const m = modal({ title: `${(admin ? l.nombre : primerNombre(l.nombre)) || 'Solicitud'} · ${r.codigo}`, body: [
			tit('Lo que sigue'), nota(sigue.icono, sigue.largo, sigue.cls),
			avisos.length ? [tit('Avisos'), avisos.map((a) => nota(a.icono, a.texto, '', a.enlace))] : null,
			tit('Dinero'),
			fila('credit-card', 'El cliente paga (con impuestos)', money(r.total, r.moneda)),
			c ? [fila('home', admin ? 'Parte del socio' : 'Tu parte', money(c.costoSocio, mon)), fila('money', 'Comisión', money(c.ganancia, mon)),
				otros > 0 ? fila('file-text-o', 'Impuestos y limpieza', money(otros, mon)) : null] : null,
			com ? [tit('Comisión'), h('div', { class: 'sol-det-nota' }, lineaComision(com, nivel))] : null,
			historial(sol) ? [tit('Historial'), historial(sol)] : null,
			admin ? [tit('Correo del cliente'), h('div', { class: 'd-flex align-items-center gap-2' }, h('span', { class: `small text-break ${l.reboteCorreo ? 'text-danger' : ''}`, style: 'min-width:0' }, l.email || 'Sin correo'),
				iconoBtn('icon-pencil', 'Corregir el correo', { onclick: () => { m.close(); corregirElCorreo(l); } }))] : null
		] });
	}
	const lista = h('div', {});
	// Terminada y sin nada por hacer: cancelada, «No se rentó» o confirmada cuya salida ya pasó, sin mensaje que responder,
	// sin ganancia de EQ por cobrar ni «Pago recibido» por tocar. La que se abrió por enlace nunca se pliega.
	const porCobrar = new Set(debidas);
	const anterior = (l) => l.reserva.codigo !== codigo && !teToca(l) && !porResponder.has(l.reserva.codigo) && !porCobrar.has(reservaDe(l))
		&& !puedePagoRecibido(l) && (['no', 'cancelada'].includes(estado(l)) || (estado(l) === 'confirmada' && l.reserva.salida < hoy()));
	let anterioresAbierta = false;
	const filtro = { socio: '', estado: codigo === 'cobrar' ? 'cobrar' : '' };
	const pintar = vista.pintar = () => {
		const delSocio = (x) => !filtro.socio || x.propietarioId === filtro.socio;
		// Por cobrar: las mismas reservas que suma el aviso (debidas, la más atrasada primero), cada una con su solicitud si
		// se ve y está confirmada (así lleva su ganancia y sus botones); si no, con la tarjeta de la reserva.
		if (filtro.estado === 'cobrar') {
			const deber = debidas.filter(delSocio);
			return lista.replaceChildren(deber.length ? deber.map((res) => ((l) => (l && estado(l) === 'confirmada' ? tarjeta(l) : tarjetaReserva(res)))(solicitudDe(res))) : emptyState('No hay comisiones por cobrar.'));
		}
		const ver = leads.filter((l) => delSocio(l) && (!filtro.estado || (filtro.estado === 'alerta' ? alerta(l) : estado(l) === filtro.estado)));
		if (!ver.length) return lista.replaceChildren(emptyState('No hay solicitudes.'));
		// Sin filtro, lo terminado va plegado al final en «Anteriores (N)»: así arriba queda solo lo que sigue activo.
		const viejas = filtro.estado ? [] : ver.filter(anterior);
		const activas = ver.filter((l) => !viejas.includes(l));
		lista.replaceChildren(...activas.map(tarjeta), viejas.length ? h('details', {
			class: 'calc-detalle', open: anterioresAbierta || undefined, ontoggle: (e) => { anterioresAbierta = e.target.open; }
		}, h('summary', {}, h('span', { class: 'icon-chevron-down me-2 calc-chev', 'aria-hidden': 'true' }), `Anteriores (${viejas.length})`,
			h('span', { class: 'ms-auto small text-muted fw-normal d-none d-md-inline' }, 'Canceladas, «No se rentó» y las que ya pasaron')),
		viejas.map(tarjeta)) : null);
	};
	pintar();

	const numero = (icono, valor, texto) => h('div', { class: 'col-4' }, statCard(icono, texto, valor, { cls: 'stat-envuelve' }));
	const elegir = (campo, titulo, opciones) => h('select', {
		class: 'form-select form-select-sm w-auto', style: 'min-width:0', 'aria-label': titulo, onchange: (e) => { filtro[campo] = e.target.value; pintar(); }
	}, h('option', { value: '' }, titulo), opciones.map(([v, t]) => h('option', { value: v, selected: filtro[campo] === v }, t)));
	// Lo que se debe, por moneda (nunca se suman Q y US$), siempre en el mismo orden: el aviso del socio y «Por cobrar».
	const suma = (l) => dineroPorMoneda(Object.fromEntries(Object.entries(sumarPorMoneda(l, (r) => r.comision.monto, (r) => r.moneda || r.comision.moneda)).sort(([a], [b]) => b.localeCompare(a))));
	// Aviso al socio: cuánto debe a EQ (por moneda: nunca se suman Q y US$), cuánto con atraso y lo que ya le pasa por eso,
	// con el botón que deja solo esas reservas (y el que vuelve a todas). Sin atraso, una línea sin rojo.
	const avisoDeuda = (() => {
		if (admin) return null;
		if (!debidas.length) return null;
		const peor = Math.max(...debidas.map(moraDe));
		const todo = suma(debidas), atrasado = suma(debidas.filter((r) => moraDe(r) >= 1));
		const deuda = `Debes a Equipo Inmobiliario ${todo}${!peor ? '' : atrasado === todo ? ', con atraso' : ` (con atraso: ${atrasado})`}`;
		const texto = peor === 3 ? `${deuda}. Con más de 72 horas de atraso, tus casas salieron del sitio hasta que Equipo Inmobiliario lo marque pagado.`
			: peor >= 1 ? `${deuda}. A las 72 horas de atraso, tus casas salen del sitio hasta que Equipo Inmobiliario lo marque pagado.`
			: `${deuda}: se paga el ${dia(debidas.map((r) => r.comision.vence).sort()[0])}.`;
		const ver = filtro.estado === 'cobrar'
			? h('a', { class: 'btn-toque btn btn-sm btn-outline-secondary', href: '#/solicitudes' }, h('span', { class: 'icon-list me-1', 'aria-hidden': 'true' }), 'Ver todas')
			: h('a', { class: 'btn-toque btn btn-sm btn-outline-primary', href: '#/solicitudes/cobrar' }, h('span', { class: 'icon-money me-1', 'aria-hidden': 'true' }), 'Ver lo que debo');
		// Sin atraso, una línea con el botón a la derecha; con atraso, en el celular el botón sigue al texto (no le quita
		// ancho) y desde tableta va a la derecha (aviso-linea: no agranda una línea del texto).
		if (!peor) return h('div', { class: 'd-flex align-items-center gap-2 small text-muted mb-3' }, h('span', { class: 'icon-money', 'aria-hidden': 'true' }),
			h('span', { class: 'flex-grow-1', style: 'min-width:0' }, texto), h('span', { class: 'flex-shrink-0' }, ver));
		ver.classList.add('ms-1', 'align-middle');
		return h('div', { class: `d-flex align-items-md-center gap-2 alert ${peor >= 2 ? 'alert-danger' : 'alert-warning'}`, role: 'alert' }, h('span', { class: 'icon-exclamation-triangle mt-1 mt-md-0', 'aria-hidden': 'true' }),
			h('span', { class: 'aviso-linea flex-grow-1', style: 'min-width:0' }, h('span', {}, texto), ' ', ver));
	})();
	// «Ver lo que debo» del socio: dónde depositar (la cuenta de la empresa, settings/cobro). Sin cuenta, nada.
	const deposita = !admin && filtro.estado === 'cobrar' && debidas.length ? h('div') : null;
	if (deposita) leerCobro().then((c) => {
		if (c) deposita.replaceChildren(h('div', { class: 'd-flex gap-2 small mb-3' }, h('span', { class: 'icon-university mt-1', 'aria-hidden': 'true' }),
			h('span', { style: 'min-width:0' }, h('strong', {}, 'Deposita en: '), pagoEnLinea(c.datosPago))));
	});
	const conSolicitud = propietarios.filter((p) => leads.some((l) => l.propietarioId === p.id));

	// ¿El servidor ya escribe lo del socio? (con su cuenta de escritura en Netlify: ver docs/portal-propietarios.md).
	// Se pinta cuando llega, sin hacer esperar a la pantalla.
	const indicador = h('div', {});
	// Solo se dice cuando algo falla: «activo» es lo normal y no hay que leerlo cada vez.
	if (session.isAdmin) estadoServidor().catch(() => 'error').then((servidor) => {
		if (servidor === 'activo') return;
		indicador.className = 'small text-muted mb-2 d-flex align-items-center gap-1';
		indicador.replaceChildren(h('span', { class: servidor === 'activo' ? 'icon-check text-success' : 'icon-exclamation-triangle text-warning', 'aria-hidden': 'true' }),
			`Reservas por servidor: ${servidor === 'activo' ? 'activo' : servidor === 'sin configurar' ? 'sin configurar' : 'con error (revisa la cuenta de escritura en Netlify)'}`);
	});
	// Sin datos de pago no se puede confirmar (el cliente no sabría a dónde pagar): se avisa aquí, antes de que llegue
	// el momento de confirmar. Al equipo, por cada socio con solicitudes abiertas; al socio, de sí mismo.
	const sinDatosPago = (x) => !String(x?.datosPago || '').trim();
	const abiertas = (id) => leads.some((l) => l.propietarioId === id && ['pendiente', 'confirmada'].includes(estado(l)));
	const faltaPago = admin ? propietarios.filter((p) => sinDatosPago(p) && abiertas(p.id)) : [];
	const avisoPago = admin
		? (faltaPago.length ? h('div', { class: 'alert alert-warning d-flex flex-wrap align-items-center gap-2', role: 'alert' }, h('span', { class: 'icon-exclamation-triangle', 'aria-hidden': 'true' }),
			h('span', { class: 'flex-grow-1' }, `Faltan los datos de pago de ${faltaPago.map((p) => p.nombre || 'un socio').join(', ')}: sin ellos no se puede confirmar su reserva.`),
			faltaPago.map((p) => h('a', { class: 'btn btn-sm btn-outline-primary', href: `#/propietarios/${p.id}` }, faltaPago.length > 1 ? `Completar (${String(p.nombre || '').split(' ')[0]})` : 'Completar'))) : null)
		: (session.dueno && sinDatosPago(session.dueno) ? h('div', { class: 'alert alert-warning d-flex flex-wrap align-items-center gap-2', role: 'alert' }, h('span', { class: 'icon-exclamation-triangle', 'aria-hidden': 'true' }),
			h('span', { class: 'flex-grow-1' }, 'Faltan tus datos de pago: sin ellos no puedes confirmar una reserva, porque el cliente no sabría a dónde pagar.'),
			// Los pone él mismo (admin/js/mi-pago.js, la misma ventana de «Mis propiedades»).
			h('button', { type: 'button', class: 'btn btn-sm btn-outline-primary btn-toque', onclick: () => abrirMiPago({ alGuardar: recargar }) },
				h('span', { class: 'icon-credit-card me-1', 'aria-hidden': 'true' }), 'Poner mis datos')) : null);
	mount(container,
		pageHeader('Solicitudes'),
		avisoPago,
		indicador,
		variosChats.length ? h('div', { class: 'alert alert-warning d-flex gap-2', role: 'alert' }, h('span', { class: 'icon-exclamation-triangle mt-1', 'aria-hidden': 'true' }),
			`${variosChats.join(', ')}: ${variosChats.length === 1 ? 'esta solicitud tiene' : 'estas solicitudes tienen'} más de un chat. Revisa cuál es el del cliente; hasta entonces el socio no puede confirmarla ni cancelarla.`) : null,
		admin ? [
			h('div', { class: 'row g-2 mb-3' },
				numero('icon-clock-o', leads.filter((l) => estado(l) === 'pendiente').length, 'Sin responder'),
				numero('icon-check', leads.filter((l) => estado(l) === 'confirmada' && diaQueConfirmo(l.solicitud.historial).startsWith(hoy().slice(0, 7))).length, 'Confirmadas'),
				numero('icon-money', suma(debidas) || '—', 'Por cobrar')),
			// Los dos filtros en una fila (en el celular se encogen; el texto largo se recorta con «…»).
			h('div', { class: 'd-flex gap-2 mb-3' },
				elegir('socio', 'Todos los socios', conSolicitud.map((p) => [p.id, p.nombre])),
				elegir('estado', 'Todos los estados', [...Object.entries(ESTADOS).map(([v, [t]]) => [v, t]), ['cobrar', 'Comisión por cobrar'], ['alerta', 'Con alerta']]))
		] : [avisoDeuda, deposita],
		lista);
}
