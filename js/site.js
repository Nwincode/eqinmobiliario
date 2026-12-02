(function () {

	'use strict';

	var config = window.EQ_CONFIG || {};
	var EN = document.documentElement.lang === 'en';
	var T = EN ? {
		errorCorreo: 'Please check your email (e.g. name@email.com).', quisiste: 'Did you mean {correo}?', usar: 'Use it', estaBien: 'If yours is right, tap send again.',
		faltaNombre: 'Please enter your name.', faltaTelefono: 'Please enter a valid phone number.', errorFecha: 'Pick a date from today on.', faltaCorreo: 'Please enter your email: we will let you know there when they reply.', revisa: 'Please check the fields marked in red.',
		gracias: 'Thank you! We received your request and an advisor will contact you shortly.',
		fallo: 'We couldn\'t send the form.', escribenos: 'Message us on WhatsApp', soy: 'Hi, my name is ', visita: ' I would like to visit on ', tel: ' My phone: ',
		ver: 'Show', enviando: 'Sending…', una: '1 property', varias: ' properties',
		cuota: 'Estimated payment: ', alMes: ' per month', enganche: 'Down payment ', prestamo: ' · Loan '
	} : {
		errorCorreo: 'Revisa tu correo (p. ej. nombre@correo.com).', quisiste: '¿Quisiste decir {correo}?', usar: 'Usar ese', estaBien: 'Si el tuyo está bien, toca enviar otra vez.',
		faltaNombre: 'Escribe tu nombre.', faltaTelefono: 'Escribe un teléfono válido (8 dígitos en Guatemala).', errorFecha: 'Elige una fecha de hoy en adelante.', faltaCorreo: 'Escribe tu correo: ahí te avisamos cuando te respondan.', revisa: 'Revisa los campos marcados en rojo.',
		gracias: '¡Gracias! Recibimos tus datos y un asesor te contactará pronto.',
		fallo: 'No pudimos enviar el formulario.', escribenos: 'Escríbenos por WhatsApp', soy: 'Hola, soy ', visita: ' Me gustaría visitarla el ', tel: ' Mi teléfono: ',
		ver: 'Ver', enviando: 'Enviando…', una: '1 propiedad', varias: ' propiedades',
		cuota: 'Cuota aproximada: ', alMes: ' al mes', enganche: 'Enganche ', prestamo: ' · Préstamo '
	};

	// Fecha de la visita: de hoy (día de Guatemala, no el del navegador) a un año. El calendario no ofrece días pasados y,
	// si alguien la escribe a mano, el envío la revisa (diaValido). En WhatsApp va escrita («25 nov 2026»), no «2026-11-25».
	var DIA_MS = 86400000;
	var diaGt = function (sumar) { return new Date(Date.now() - 6 * 3600000 + (sumar || 0) * DIA_MS).toISOString().slice(0, 10); };
	var diaValido = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + 'T12:00:00Z')) && v >= diaGt() && v <= diaGt(365); };
	var diaEscrito = function (v) { return new Date(v + 'T12:00:00Z').toLocaleDateString(EN ? 'en-US' : 'es-GT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
	document.querySelectorAll('input[name="fechaVisita"]').forEach(function (f) { f.min = diaGt(); f.max = diaGt(365); });

	// Textos personalizados desde el panel (config.t.jsGracias → T.gracias, etc.).
	var textosPanel = config.t || {};
	Object.keys(T).forEach(function (k) {
		var clave = k === 'escribenos' ? k : 'js' + k.charAt(0).toUpperCase() + k.slice(1);
		if (typeof textosPanel[clave] === 'string') T[k] = textosPanel[clave];
	});

	// ------------------------------------------------------------ Aviso «View this site in English»
	// Solo se ofrece (nunca se cambia el idioma solo) y no vuelve a salir si se cierra.
	var aviso = document.querySelector('.aviso-idioma');
	// (Con el almacenamiento bloqueado, se ofrece igual y no se recuerda: nada de esto tumba el resto del sitio.)
	var avisoCerrado = false;
	try { avisoCerrado = Boolean(localStorage.getItem('eq_aviso_idioma')); } catch (e) { /* sin memoria del navegador */ }
	if (aviso && /^en/i.test(navigator.language || '') && !avisoCerrado) {
		aviso.hidden = false;
		aviso.querySelector('button').addEventListener('click', function () {
			aviso.hidden = true;
			try { localStorage.setItem('eq_aviso_idioma', '1'); } catch (e) { /* sin memoria del navegador */ }
		});
	}

	// ------------------------------------------------------------ Campañas (Google Ads, Meta, UTM)
	// Se guarda la última visita que llegó desde una campaña para atribuir el lead al anuncio.
	var CAMPOS_CAMPANA = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
	var campana = null;
	try {
		var qs = new URLSearchParams(location.search);
		var nueva = {};
		CAMPOS_CAMPANA.forEach(function (k) { if (qs.get(k)) nueva[k] = qs.get(k).slice(0, 150); });
		if (Object.keys(nueva).length) {
			nueva.landing = location.pathname.slice(0, 150);
			localStorage.setItem('eq_campana', JSON.stringify({ datos: nueva, t: Date.now() }));
		}
		var guardada = JSON.parse(localStorage.getItem('eq_campana') || 'null');
		if (guardada && Date.now() - guardada.t < 30 * 24 * 3600 * 1000) campana = guardada.datos;
	} catch (e) { /* almacenamiento no disponible */ }

	// ------------------------------------------------------------ Seguimiento (Meta Pixel + GTM)

	// Nombres equivalentes en Google Analytics 4.
	var GA4_EVENTS = { Lead: 'generate_lead', Contact: 'contact', Search: 'search', ViewContent: 'view_item' };

	function track(event, params) {
		params = params || {};
		if (window.fbq) window.fbq('track', event, params);
		window.dataLayer = window.dataLayer || [];
		window.dataLayer.push(Object.assign({ event: 'eq_' + event.toLowerCase() }, params));
		if (window.gtag) {
			window.gtag('event', GA4_EVENTS[event] || event, params);
			// Conversiones de Google Ads configuradas en el panel.
			var conversion = event === 'Lead' ? config.adsLead : event === 'Contact' ? config.adsContact : '';
			if (conversion) window.gtag('event', 'conversion', { send_to: conversion, transaction_id: params.transaction_id });
		}
	}

	var viewContent = document.body.getAttribute('data-view-content');
	if (viewContent) {
		try { track('ViewContent', JSON.parse(viewContent)); } catch (e) { /* datos mal formados: se ignora */ }
	}

	document.addEventListener('click', function (e) {
		var link = e.target.closest('a[data-track], a[href^="tel:"], a[href^="mailto:"], a[href*="wa.me/"]');
		if (!link) return;
		var channel = link.href.indexOf('wa.me') > -1 ? 'whatsapp' : link.href.indexOf('tel:') === 0 ? 'telefono' : link.href.indexOf('mailto:') === 0 ? 'correo' : 'otro';
		track(link.getAttribute('data-track') || 'Contact', { canal: channel });
	});

	// ------------------------------------------------------------ Formularios de contacto (leads)

	function randomId() {
		var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
		var out = '';
		var bytes = window.crypto.getRandomValues(new Uint8Array(20));
		for (var i = 0; i < bytes.length; i++) out += chars[bytes[i] % chars.length];
		return out;
	}

	function str(v) { return { stringValue: String(v || '') }; }

	// Guarda el lead de contacto en Firestore por REST: no hace falta cargar el SDK en el sitio público. (La solicitud de
	// reserva la guarda el servidor, con su chat: js/reserva-chat.js solicitar.)
	function saveLead(lead) {
		// El id se conserva en el lead: con él, /api/aviso-lead lee el lead guardado.
		lead.id = randomId();
		var base = 'projects/' + config.projectId + '/databases/(default)/documents';
		var fields = {
			nombre: str(lead.nombre),
			telefono: str(lead.telefono),
			email: str(lead.email),
			mensaje: str(lead.mensaje),
			origen: str(lead.origen),
			pagina: str(lead.pagina),
			propertyId: str(lead.propertyId),
			propertyTitulo: str(lead.propertyTitulo),
			agentId: str(lead.agentId),
			estado: str('nuevo')
		};
		if (lead.fechaVisita) fields.fechaVisita = str(lead.fechaVisita);
		if (lead.tipoVisita) fields.tipoVisita = str(lead.tipoVisita);
		fields.idioma = str(lead.idioma);
		if (lead.campana) {
			var mapa = {};
			Object.keys(lead.campana).slice(0, 8).forEach(function (k) { mapa[k] = str(lead.campana[k]); });
			fields.campana = { mapValue: { fields: mapa } };
		}
		var body = {
			writes: [{
				update: { name: base + '/leads/' + lead.id, fields: fields },
				currentDocument: { exists: false },
				updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }]
			}]
		};
		var url = 'https://firestore.googleapis.com/v1/' + base + ':commit' + (config.apiKey ? '?key=' + config.apiKey : '');
		return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
			.then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); });
	}

	// Avisa por correo al equipo (si está configurado en Netlify). Si falla, no pasa nada:
	// el lead ya quedó guardado. Solo va su id: la función lee el lead guardado.
	function avisarEquipo(lead) {
		try {
			fetch('/api/aviso-lead', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: lead.id }) })
				.catch(function () {});
		} catch (err) { /* navegador sin fetch keepalive */ }
	}

	function whatsappFallback(lead) {
		var text = T.soy + lead.nombre + '. ' + (lead.mensaje || '') + (lead.fechaVisita ? T.visita + diaEscrito(lead.fechaVisita) + '.' : '') + T.tel + lead.telefono;
		return 'https://wa.me/' + String(config.whatsapp || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(text);
	}

	// Campos que faltan o están mal: cada uno en rojo con su mensaje debajo, y la página va al primero. Se quita al escribir.
	function quitarMarca(campo) {
		var caja = campo.closest('.input-group') || campo;
		campo.classList.remove('is-invalid');
		campo.removeAttribute('aria-invalid');
		campo.removeAttribute('aria-describedby');
		var msg = caja.nextElementSibling;
		if (msg && msg.classList.contains('invalid-feedback')) msg.remove();
		// Sin campos en rojo, «Revisa los campos marcados en rojo» ya no aplica: se quita.
		var form = campo.form, box = form && form.querySelector('.lead-form-status');
		if (box && !form.querySelector('.is-invalid') && box.classList.contains('text-danger') && !box.getAttribute('data-vac')) { box.textContent = ''; box.className = 'lead-form-status'; }
	}
	// «quedarse»: no mover la página (p. ej. cuando el calendario ya se llevó la vista y el foco).
	function marcarCampos(form, errores, quedarse) {
		form.querySelectorAll('.is-invalid').forEach(quitarMarca);
		errores.forEach(function (x) {
			var campo = x[0], caja = campo.closest('.input-group') || campo;
			campo.classList.add('is-invalid');
			campo.setAttribute('aria-invalid', 'true');
			var msg = document.createElement('div');
			msg.className = 'invalid-feedback d-block';
			msg.id = (campo.id || campo.name) + '-error';
			if (typeof x[1] === 'string') msg.textContent = x[1]; else msg.appendChild(x[1]);
			campo.setAttribute('aria-describedby', msg.id);
			caja.insertAdjacentElement('afterend', msg);
			// Se quita al escribir y también con el autollenado del navegador (que a veces solo avisa «change»).
			var quitar = function () { campo.removeEventListener('input', quitar); campo.removeEventListener('change', quitar); quitarMarca(campo); };
			campo.addEventListener('input', quitar);
			campo.addEventListener('change', quitar);
		});
		if (quedarse) return;
		var primero = errores[0][0];
		primero.scrollIntoView({ behavior: 'smooth', block: 'center' });
		primero.focus({ preventScroll: true });
	}
	// «¿Quisiste decir ana@gmail.com?» con un botón que lo pone; si la persona deja el suyo, el segundo envío pasa.
	function sugerencia(form, correo) {
		var caja = document.createElement('span');
		caja.appendChild(document.createTextNode(T.quisiste.replace('{correo}', correo) + ' '));
		var b = document.createElement('button');
		b.type = 'button';
		b.className = 'btn btn-link p-0 align-baseline';
		b.textContent = T.usar;
		b.addEventListener('click', function () { form.email.value = correo; quitarMarca(form.email); form.email.focus(); });
		caja.appendChild(b);
		caja.appendChild(document.createTextNode(' ' + T.estaBien));
		return caja;
	}

	function setStatus(form, html, ok) {
		var box = form.querySelector('.lead-form-status');
		box.className = 'lead-form-status mt-3 ' + (ok ? 'text-success' : 'text-danger');
		box.innerHTML = '<span class="' + (ok ? 'icon-check-circle' : 'icon-exclamation-triangle') + ' eq-ic" aria-hidden="true"></span>' + html;
	}

	// La prueba de «no soy un robot» de cada formulario de reserva (js/reserva-chat.js): se prepara al tocarlo, no al abrir.
	var pruebas = [];
	function pruebaDe(form) {
		for (var i = 0; i < pruebas.length; i++) if (pruebas[i][0] === form) return pruebas[i][1];
		var p = window.EQChat.prueba(form);
		pruebas.push([form, p]);
		return p;
	}
	// La solicitud de reserva que se cortó (sin respuesta o el servidor falló) se recuerda en la pestaña 30 min
	// (sessionStorage), no solo en memoria: si el cliente recarga, el reintento va con el mismo id. Al abrir la ficha, si el
	// servidor ya la tiene, se muestra el enlace a su solicitud (sus fechas salen ocupadas porque ya las apartó él).
	// Una llave por casa (eq-pendiente:{casa}), en localStorage: otra pestaña del mismo navegador sigue con el mismo id y
	// token (que sí prueban que es la misma persona; el servidor no devuelve un token por correo, casa y fechas).
	// `hasta`: 30 min, o hasta que se pueda reintentar si el servidor dijo «en N min» (429).
	var PENDIENTE = function (form) { return 'eq-pendiente:' + (form.getAttribute('data-property-id') || ''); };
	var vigente = function (p) { return Boolean(p) && Date.now() < (p.hasta || p.cuando + 30 * 60000); };
	function guardarPendiente(form, p) {
		form.eqPendiente = p;
		try { if (p) localStorage.setItem(PENDIENTE(form), JSON.stringify(p)); else localStorage.removeItem(PENDIENTE(form)); } catch (e) { /* sin memoria del navegador */ }
	}
	function leerPendiente(form) {
		try {
			var p = JSON.parse(localStorage.getItem(PENDIENTE(form)) || 'null');
			if (p && p.lead && p.lead.propertyId === (form.getAttribute('data-property-id') || '') && vigente(p)) return p;
			// Vencido: se borra, para que sus datos (nombre, correo, token) no queden en una computadora compartida.
			if (p) localStorage.removeItem(PENDIENTE(form));
		} catch (e) { /* sin memoria del navegador */ }
		return null;
	}
	document.querySelectorAll('.lead-form').forEach(function (form) {
		form.addEventListener('focusin', function () { if (typeof form.eqReserva === 'function' && window.EQChat) pruebaDe(form); });
		var recordada = form.getAttribute('data-property-id') ? leerPendiente(form) : null;
		if (recordada) form.eqPendiente = recordada;
		// (Cuando ya cargaron reserva-chat.js y vacacional.js.)
		if (recordada) window.addEventListener('load', function () {
			if (!window.EQChat) return;
			window.EQChat.yaGuardada(recordada.lead).then(function (si) {
				if (si !== true) return;
				guardarPendiente(form, null);
				try { localStorage.setItem('eq-reserva', recordada.lead.token); localStorage.setItem('eq-reserva-casa', recordada.lead.propertyId); } catch (e) { /* sin memoria */ }
				if (typeof form.eqYaPediste === 'function') form.eqYaPediste(recordada.lead.token);
				// El aviso al anfitrión y al cliente que la respuesta perdida no alcanzó a pedir (si ya salió, no sale dos veces).
				window.EQChat.avisar(recordada.lead.token);
			});
		});
		form.addEventListener('submit', function (e) {
			e.preventDefault();
			// Trampa para bots: un campo oculto que una persona nunca llena. Su nombre no se parece a nada que el autollenado
			// del navegador conozca (empresa, sitio web, dirección…), o le llenaría el campo a un cliente real y su envío se perdería.
			if (form.eq_vacio && form.eq_vacio.value) return;
			// La misma solicitud de reserva otra vez (la anterior se cortó: red o servidor; mismo correo, casa, fechas y
			// personas, y hace menos de 30 min): va con su id, su token y su código. El nombre y el teléfono, como estén ahora
			// (si los corrigió, el servidor pone al día la misma solicitud). Antes se le pregunta al servidor si ya la tiene:
			// si sí, no se vuelve a revisar (pasada la medianoche no se corta por «la llegada ya pasó», y sus propias fechas no
			// le salen «ya no están libres»); si no, se revisa como una nueva.
			var firmaForm = JSON.stringify([form.email ? form.email.value.trim().toLowerCase() : '', form.getAttribute('data-property-id') || '', location.search]);
			if (!form.eqPendiente) form.eqPendiente = leerPendiente(form);
			var pend = form.eqPendiente && form.eqPendiente.firma === firmaForm && vigente(form.eqPendiente) && window.EQChat ? form.eqPendiente : null;
			if (pend) {
				pend.lead.nombre = form.nombre.value.trim();
				pend.lead.telefono = form.codigo ? EQFormato.unirTelefono(form.codigo.value, form.telefono.value) : form.telefono.value.trim();
			}
			var lead = pend ? pend.lead : {
				nombre: form.nombre.value.trim(),
				// Un solo formato: «+código número», el mismo del panel (formato.js `unirTelefono`): el «+» escrito manda, y
				// el código que el autollenado pega al número («50255551234», «00502…») no se repite.
				telefono: form.codigo ? EQFormato.unirTelefono(form.codigo.value, form.telefono.value) : form.telefono.value.trim(),
				// En minúsculas: el mismo correo se reconoce igual siempre (las repetidas se buscan por él).
				email: form.email ? form.email.value.trim().toLowerCase() : '',
				mensaje: form.mensaje ? form.mensaje.value.trim() : '',
				origen: form.getAttribute('data-origen') || 'sitio',
				pagina: location.pathname,
				propertyId: form.getAttribute('data-property-id') || '',
				propertyTitulo: form.getAttribute('data-property-titulo') || '',
				agentId: form.getAttribute('data-agent-id') || ''
			};
			if (!pend && form.fechaVisita && form.fechaVisita.value) lead.fechaVisita = form.fechaVisita.value;
			if (!pend && form.tipoVisita) lead.tipoVisita = form.tipoVisita.value;
			// Cuadro de reserva (js/vacacional.js): sin fechas válidas no se envía.
			var reserva = pend ? pend.reserva : typeof form.eqReserva === 'function' ? form.eqReserva() : null;
			// Sin fechas, el calendario se marca y se lleva la vista; los demás campos igual se revisan y se marcan.
			var sinFechas = !pend && typeof form.eqReserva === 'function' && !reserva;
			if (reserva && !pend) {
				lead.reserva = reserva.datos;
				lead.mensaje = (reserva.resumen + (lead.mensaje ? '\n' + lead.mensaje : '')).slice(0, 2000);
			}
			lead.idioma = EN ? 'en' : 'es';
			if (campana) lead.campana = campana;
			// Lo marcado en un envío anterior se revisa de nuevo desde cero.
			form.querySelectorAll('.is-invalid').forEach(quitarMarca);
			var errores = [];
			if (!lead.nombre) errores.push([form.nombre, T.faltaNombre]);
			// Con la misma regla del panel (admin/js/formato.js): el largo de cada país (en Guatemala, 8 después del +502).
			if (!EQFormato.telefonoValido(lead.telefono)) errores.push([form.telefono, T.faltaTelefono]);
			if (lead.fechaVisita && !diaValido(lead.fechaVisita)) errores.push([form.fechaVisita, T.errorFecha]);
			// El correo (obligatorio solo en la reserva; si se escribe, siempre) con la misma regla del panel y las funciones.
			if (form.email && (lead.email || form.email.required) && !EQFormato.correoValido(lead.email)) errores.push([form.email, lead.email ? T.errorCorreo : T.faltaCorreo]);
			else if (form.email && lead.email && EQFormato.sugerenciaCorreo(lead.email) && form.getAttribute('data-correo-visto') !== lead.email) {
				// Dominio mal escrito («gmial.com»): se sugiere una vez; si la persona deja el suyo, el siguiente envío pasa.
				// Sin fechas la vista se va al calendario: ahí no cuenta como visto.
				if (!sinFechas) form.setAttribute('data-correo-visto', lead.email);
				errores.push([form.email, sugerencia(form, EQFormato.sugerenciaCorreo(lead.email))]);
			}
			if (pend) errores = errores.filter(function (e) { return e[0] === form.nombre || e[0] === form.telefono; });
			if (errores.length) {
				marcarCampos(form, errores, sinFechas);
				if (!sinFechas) setStatus(form, T.revisa, false);
				return;
			}
			if (sinFechas) return;
			var button = form.querySelector('button[type=submit]');
			button.disabled = true;

			// «chat»: token de la conversación de la reserva (vacío si no se pudo abrir); «codigo»: el de la reserva, el que
			// puso el servidor.
			var done = function (chat, codigo) {
				// Conversiones mejoradas de Google Ads: gtag cifra (SHA-256) el correo y el teléfono
				// antes de enviarlos; mejoran la atribución de anuncios sin exponer los datos.
				if (window.gtag) {
					var tel = lead.telefono.replace(/\D/g, '');
					if (tel.length === 8) tel = '502' + tel;
					var userData = { phone_number: '+' + tel };
					if (lead.email) userData.email = lead.email.trim().toLowerCase();
					window.gtag('set', 'user_data', userData);
				}
				track('Lead', { content_name: lead.propertyTitulo || lead.origen, content_ids: lead.propertyId ? [lead.propertyId] : [], transaction_id: 'lead-' + Date.now().toString(36) });
				form.reset();
				if (!reserva) return setStatus(form, T.gracias, true);
				// Reserva: todo sigue dentro del sitio, en la página de la reserva (solicitud, estado y chat).
				setStatus(form, String(reserva.gracias).replace('{codigo}', String(codigo || '').replace(/[<>&]/g, '')) + (chat ? ' <a class="btn btn-primary btn-sm mt-2" href="' + window.EQChat.enlace(chat, EN) + '"><span class="icon-comments eq-ic" aria-hidden="true"></span>' + reserva.ver + '</a>' : ''), true);
				if (chat) location.href = window.EQChat.enlace(chat, EN);
			};
			// Lo que el servidor de reservas explica (la llegada ya pasó, la casa ya no recibe, demasiados envíos) se dice tal
			// cual; lo demás, el aviso de siempre. Siempre con WhatsApp a la mano.
			var fail = function (err) {
				var wa = config.whatsapp ? ' <a href="' + whatsappFallback(lead) + '" target="_blank" rel="noopener">' + T.escribenos + '</a>.' : '';
				// (El servidor lo dice en el idioma del cliente.)
				// Un 503 que no pasó con sus reintentos: «Hay muchas solicitudes en este momento…», no el aviso de siempre.
				var motivo = err && [403, 409, 429, 503].indexOf(err.status) > -1 && err.datos && err.datos.error ? String(err.datos.error) : '';
				setStatus(form, (motivo ? motivo.replace(/[<>&]/g, '') + ' ' : T.fallo) + wa, false);
				// El precio, la limpieza o el mínimo de noches cambiaron (409 con `recargar`): el cuadro de reserva los pone al día
				// y, si cambió el total, lo dice (js/vacacional.js eqRevisar).
				if (err && err.status === 409 && err.datos && err.datos.recargar && typeof form.eqRevisar === 'function') form.eqRevisar();
			};

			if (!config.projectId) {
				// Sin base de datos configurada: se envía por WhatsApp.
				if (config.whatsapp) {
					window.open(whatsappFallback(lead), '_blank', 'noopener');
					done();
				} else {
					fail();
				}
				button.disabled = false;
				return;
			}
			// Lo que una página publicada antes puede mandar distinto no hace perder la solicitud:
			//  - la casa cambió de asesor y el sitio no se ha vuelto a publicar: va sin asesor (la recibe el administrador).
			// Solo si las reglas lo rechazan (403): un corte de red no la manda a otro asesor ni la guarda dos veces.
			// Reserva: las fechas se revisan otra vez al día justo antes de guardar (otra persona pudo pedirlas con esta
			// página abierta); si ya no están libres, no se envía y el calendario lo dice.
			var revisar = function () { return reserva && typeof form.eqRevisar === 'function' ? form.eqRevisar() : Promise.resolve(true); };
			// Una pendiente que el servidor no tiene se revisa como nueva; si ya no cuadra (fechas tomadas, precio que cambió),
			// se suelta: la próxima sale como una solicitud nueva, con lo que el cliente ve ahora. Si el servidor no respondió
			// la pregunta, no se suelta: se manda la misma (mismo id) y el servidor decide.
			var libres = pend ? window.EQChat.yaGuardada(pend.lead).then(function (si) {
				return si !== false || revisar().then(function (ok) { if (!ok) guardarPendiente(form, null); return ok; });
			}) : revisar();
			libres.then(function (ok) {
				if (!ok) { button.disabled = false; return; }
				guardar();
			});
			function guardar() {
			// Reserva: la solicitud, su chat y su índice los guarda juntos el servidor (/api/solicitud), con la prueba de «no
			// soy un robot» si está activa. Después, los avisos al socio, al equipo y al cliente con su enlace.
			if (reserva) {
				if (!window.EQChat) { fail(); button.disabled = false; return; }
				var pruebaForm = pruebaDe(form);
				// Un 503 (muchas solicitudes a la vez) se reintenta solo, con espera creciente (1, 2 y 4 s) y otra prueba de
				// «no soy un robot» (cada una sirve una vez), mostrando «Enviando…»: el cliente no tiene que hacer nada.
				var enviar = function (n) {
					return pruebaForm.respuesta().then(function (ts) { return window.EQChat.solicitar(lead, reserva.datos, ts); }).catch(function (err) {
						if (!err || err.status !== 503 || n >= 3) throw err;
						setStatus(form, T.enviando, true);
						return new Promise(function (listo) { setTimeout(listo, 1000 * Math.pow(2, n)); }).then(function () { pruebaForm.otra(); return enviar(n + 1); });
					});
				};
				enviar(0)
					.then(function (hecho) { guardarPendiente(form, null); window.EQChat.avisar(hecho.token); done(hecho.token, hecho.codigo); }, function (err) {
						// Sin respuesta (red) o el servidor falló: se guarda para reintentar la misma; un «no» del servidor, no.
						// (Con 429 tampoco se suelta: el aviso dice en cuántos minutos volver a intentar, con la misma.)
						var minutos = err && err.status === 429 && err.datos && Number(err.datos.reintentarEn);
						guardarPendiente(form, !err || !err.status || err.status >= 500 || err.status === 429 ? { firma: firmaForm, lead: lead, reserva: reserva, cuando: pend ? pend.cuando : Date.now(),
							hasta: minutos ? Date.now() + (minutos + 30) * 60000 : 0 } : null);
						fail(err);
					})
					.then(function () { pruebaForm.otra(); button.disabled = false; });
				return;
			}
			saveLead(lead).catch(function (err) {
				if (!lead.propertyId || !lead.agentId || err.message !== 'HTTP 403') throw err;
				lead.agentId = '';
				return saveLead(lead);
			}).then(function () {
				avisarEquipo(lead);
				done('');
			}, fail).then(function () { button.disabled = false; });
			}
		});
	});

	// ------------------------------------------------------------ Buscador del listado
	// Búsqueda sencilla y avanzada con un solo estado (admin/js/buscador.js, window.EQBuscador), que va en la dirección:
	// la búsqueda se comparte y sobrevive a volver atrás. El HTML lo arma scripts/lib/templates.mjs buscadorListado.

	var grid = document.getElementById('listing-grid');
	var form = document.getElementById('listing-filters');
	if (grid && form && window.EQBuscador) (function () {
		var B = window.EQBuscador;
		var F = window.EQFormato;
		var D = JSON.parse(document.getElementById('buscador-datos').textContent);
		var TB = D.t;
		var PER_PAGE = 12;
		var f = form.elements;
		var sform = document.getElementById('busqueda-simple'), sf = sform.elements;
		var lugarIn = document.getElementById('bs-lugar'), sug = document.getElementById('bs-sugerencias');
		var abrirBtn = document.getElementById('filtros-abrir');
		var orden = document.getElementById('f-orden');
		var countEl = document.getElementById('listing-count');
		var emptyEl = document.getElementById('listing-empty');
		var pager = document.getElementById('listing-pagination');
		var chipsEl = document.getElementById('chips-activos');
		var iaIn = document.getElementById('ia-frase');
		var dato = function (a) { return document.body.getAttribute(a) || ''; };
		var rutas = { '': dato('data-base') || '/propiedades/', venta: dato('data-ruta-venta'), renta: dato('data-ruta-renta'), vacacional: dato('data-ruta-vacacional') };
		var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
		var ic = function (n) { return '<span class="icon-' + n + ' eq-ic" aria-hidden="true"></span>'; };
		var cuantas = function (n) { return n === 1 ? T.una : n + T.varias; };

		// Cada casa, de los data-* de su tarjeta.
		var cols = Array.prototype.slice.call(grid.querySelectorAll('.listing-col'));
		var casas = cols.map(function (col) {
			var d = col.firstElementChild.dataset;
			return { col: col, operacion: d.operacion || '', tipo: d.tipo || '', departamento: d.departamento || '', ciudad: d.ciudad || '', zona: d.zona || '',
				precio: +d.precio || 0, habitaciones: +d.habitaciones || 0, banos: +d.banos || 0, parqueos: +d.parqueos || 0, m2c: +d.m2c || 0, m2t: +d.m2t || 0,
				amenidades: (d.amenidades || '').split(' ').filter(Boolean), condicion: d.condicion || '', texto: d.texto || '' };
		});

		// Lo que la página ya trae (su operación, zona o tipo). La de una zona abre con el lugar de sus casas.
		var fijos = { operacion: dato('data-preset-operacion'), zona: dato('data-preset-zona'), tipo: dato('data-preset-tipo') };
		if (fijos.zona) {
			var unico = function (k) { var v = casas.map(function (c) { return c[k]; }).filter(function (x, i, l) { return l.indexOf(x) === i; }); return v.length === 1 ? v[0] : ''; };
			var dep = unico('departamento'), mun = dep && unico('ciudad');
			// La zona de la página se queda aunque la lista de lugares no la ofrezca (una sola zona en su municipio:
			// «Km 16.6 Carretera a El Salvador»); salvo la que es el mismo municipio (una casa sin aldea).
			var mismo = function (a, b) { return String(a).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') === String(b).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
			fijos.lugar = { dep: dep, mun: mun, zona: mun && mismo(fijos.zona, mun) ? '' : fijos.zona };
		}
		var s = B.estadoDeUrl(location.search, fijos, D.lugares);
		var page = Math.max(1, parseInt(new URLSearchParams(location.search).get('pagina'), 10) || 1);
		var ultimaBusqueda = '';

		// ---------------------------------------------------------- Lugares con cuántas casas (con los demás filtros puestos)
		var opciones = function (lista, conteo, vacio) {
			var orden = function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); };
			var con = lista.filter(function (x) { return conteo[x]; }).sort(function (a, b) { return conteo[b] - conteo[a] || orden(a, b); });
			var sin = lista.filter(function (x) { return !conteo[x]; }).sort(orden);
			var op = function (x) { return '<option value="' + esc(x) + '">' + esc(x) + (conteo[x] ? ' (' + conteo[x] + ')' : '') + '</option>'; };
			return '<option value="">' + esc(vacio) + '</option>' + con.map(op).join('') + (sin.length ? '<optgroup label="' + esc(TB.sinResultadosGrupo) + '">' + sin.map(op).join('') + '</optgroup>' : '');
		};
		var pintarLugares = function () {
			f.dep.innerHTML = opciones(Object.keys(D.lugares), B.contar(B.conCambio(casas, s, { dep: '', mun: '', zona: '' }), function (c) { return c.departamento; }), TB.todosDepartamentos);
			f.dep.value = s.dep;
			var par = document.getElementById('mun-zona');
			par.hidden = !s.dep;
			if (s.dep) {
				f.mun.innerHTML = opciones(B.hayLugar(D.lugares, s.dep) ? Object.keys(D.lugares[s.dep]) : [], B.contar(B.conCambio(casas, s, { mun: '', zona: '' }), function (c) { return c.departamento === s.dep && c.ciudad; }), TB.municipio);
				f.mun.value = s.mun;
			}
			var zonas = s.mun ? B.zonasDe(D.lugares, s.dep, s.mun).slice() : [];
			// La zona de la página de una zona, aunque la lista no la traiga.
			if (s.zona && zonas.indexOf(s.zona) < 0) zonas.push(s.zona);
			f.zona.hidden = !zonas.length;
			par.classList.toggle('uno', !zonas.length);
			if (zonas.length) {
				f.zona.innerHTML = opciones(zonas, B.contar(B.conCambio(casas, s, { zona: '' }), function (c) { return c.departamento === s.dep && c.ciudad === s.mun && c.zona; }), TB.zona);
				f.zona.value = s.zona;
			}
		};

		// ---------------------------------------------------------- Del estado a los formularios
		var marcar = function (name, v) {
			form.querySelectorAll('input[name=' + name + ']').forEach(function (i) { i.checked = Array.isArray(v) ? v.indexOf(i.value) > -1 : i.value === v; });
		};
		var cifra = function (v) { return v ? F.miles(B.numero(v)) : ''; };
		var verTodas = function () { var r = form.querySelector('.chips-resto'), b = document.getElementById('ver-todas'); if (r) { r.hidden = false; b.hidden = true; } };
		var aForm = function () {
			f.q.value = s.q;
			pintarLugares();
			['operacion', 'tipo', 'area', 'habitaciones', 'banos', 'parqueos', 'condicion', 'amenidades'].forEach(function (k) { marcar(k, s[k]); });
			f['moneda-min'].value = f['moneda-max'].value = s.moneda;
			['min', 'max', 'amin', 'amax'].forEach(function (k) { if (f[k] !== document.activeElement) f[k].value = cifra(s[k]); });
			orden.value = s.orden;
			// Una amenidad marcada que estaba plegada se deja ver.
			var resto = form.querySelector('.chips-resto');
			if (resto && resto.querySelector('input:checked')) verTodas();
		};
		// La búsqueda sencilla muestra el mismo estado (lo que se está escribiendo no se toca).
		var aSimple = function () {
			sf.operacion.value = s.operacion; sf.tipo.value = s.tipo; sf.moneda.value = s.moneda;
			if (sf.max !== document.activeElement) sf.max.value = cifra(s.max);
			if (lugarIn !== document.activeElement) lugarIn.value = B.lugarNombre(s);
		};

		// ---------------------------------------------------------- Filtros puestos, como chips que se quitan con un toque
		var precioTexto = function (v) { return F.montoPrecio(B.numero(v), s.moneda); };
		var areaTexto = function () {
			var m = function (v) { return F.miles(B.numero(v)); };
			return (s.area === 'terreno' ? TB.fTerreno : TB.fConstruccion) + ' ' + (s.amin && s.amax ? m(s.amin) + '–' + m(s.amax)
				: s.amin ? TB.desde.toLowerCase() + ' ' + m(s.amin) : TB.hasta.toLowerCase() + ' ' + m(s.amax)) + ' m²';
		};
		// Cada filtro puesto: [ícono, texto, nombre para el lector de pantalla].
		var etiqueta = function (a) {
			switch (a.k) {
				case 'lugar': return ['map-marker', B.lugarCorto(s), ''];
				case 'operacion': return ['', (Object.prototype.hasOwnProperty.call(D.operaciones, s.operacion) && D.operaciones[s.operacion]) || s.operacion, ''];
				case 'tipo': return ['', (Object.prototype.hasOwnProperty.call(D.tipos, s.tipo) && D.tipos[s.tipo]) || s.tipo, ''];
				case 'habitaciones': return ['bed', s.habitaciones + '+', TB.fHabitaciones];
				case 'banos': return ['bath', s.banos + '+', TB.fBanos];
				case 'parqueos': return ['car', s.parqueos + '+', TB.fParqueos];
				case 'precio': return ['', s.min && s.max ? precioTexto(s.min) + ' – ' + precioTexto(s.max) : s.min ? TB.desde + ' ' + precioTexto(s.min) : TB.hasta + ' ' + precioTexto(s.max), ''];
				case 'q': return ['', '«' + s.q + '»', ''];
				case 'area': return ['', areaTexto(), ''];
				case 'condicion': return ['', (Object.prototype.hasOwnProperty.call(D.condiciones, s.condicion) && D.condiciones[s.condicion]) || s.condicion, ''];
				default: var am = Object.prototype.hasOwnProperty.call(D.amenidades, a.valor) ? D.amenidades[a.valor] : [a.valor, 'check']; return [am[1], am[0], ''];
			}
		};
		var activos = [];

		// ---------------------------------------------------------- Pintar
		var pintar = function () {
			aSimple();
			var visibles = casas.filter(function (c) { return B.pasa(c, s); });
			if (s.orden !== 'recientes') visibles.sort(function (a, b) { return s.orden === 'precio-asc' ? (a.precio || Infinity) - (b.precio || Infinity) : (b.precio || 0) - (a.precio || 0); });
			var pages = Math.max(1, Math.ceil(visibles.length / PER_PAGE));
			page = Math.min(page, pages);
			cols.forEach(function (c) { c.hidden = true; });
			visibles.forEach(function (c, i) { grid.appendChild(c.col); c.col.hidden = i < (page - 1) * PER_PAGE || i >= page * PER_PAGE; });
			countEl.textContent = cuantas(visibles.length);
			document.getElementById('listing-ver').textContent = T.ver + ' ' + cuantas(visibles.length);
			emptyEl.hidden = visibles.length > 0;
			pager.innerHTML = '';
			for (var i = 1; pages > 1 && i <= pages; i++) {
				var a = document.createElement('a');
				a.href = '#';
				a.textContent = i;
				a.dataset.page = i;
				if (i === page) { a.className = 'active'; a.setAttribute('aria-current', 'page'); }
				pager.appendChild(a);
			}
			activos = B.activos(s);
			chipsEl.innerHTML = activos.map(function (a, i) {
				var e = etiqueta(a);
				return '<button type="button" data-i="' + i + '" aria-label="' + esc(TB.quitar + ' ' + (e[2] ? e[2] + ' ' : '') + e[1]) + '">' + (e[0] ? ic(e[0]) : '') + esc(e[1]) + ic('close') + '</button>';
			}).join('') + (activos.length > 1 ? '<button type="button" class="btn btn-link" data-limpiar>' + esc(TB.limpiar) + '</button>' : '');
			// El botón dice cuántos filtros hay puestos; «Más filtros», cuántos de los suyos.
			var badge = document.getElementById('filtros-num');
			badge.textContent = activos.length;
			badge.hidden = !activos.length;
			abrirBtn.setAttribute('aria-label', activos.length ? TB.filtrosPuestos.replace('{n}', activos.length) : TB.busquedaAvanzada);
			var mas = activos.filter(function (a) { return a.mas; }).length;
			document.getElementById('mas-n').textContent = mas ? '(' + mas + ')' : '';
		};
		var escribirUrl = function () {
			var qs = B.urlDeEstado(s, fijos, page);
			history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
			var firma = B.urlDeEstado(s, fijos);
			if (firma && firma !== ultimaBusqueda) {
				ultimaBusqueda = firma;
				track('Search', { search_string: s.q || B.lugarCorto(s) || D.tipos[s.tipo] || s.operacion });
			}
		};
		// Un cambio: si pide casas que esta página no tiene (otra operación, otra zona u otro tipo que el de la página),
		// se va a la de su operación con la búsqueda en la dirección; si no, se filtra aquí.
		var cambio = function () {
			if (B.pideOtraPagina(s, fijos)) {
				var destino = s.operacion && rutas[s.operacion] ? s.operacion : '';
				var qs = B.urlDeEstado(s, destino ? { operacion: destino } : {});
				location.href = rutas[destino] + (qs ? '?' + qs : '');
				return;
			}
			page = 1;
			aForm();
			pintar();
			escribirUrl();
		};

		// ---------------------------------------------------------- Búsqueda avanzada
		var leer = function (e) {
			var n = e && e.target && e.target.name;
			s.q = f.q.value;
			if (n === 'dep') { s.dep = f.dep.value; s.mun = ''; s.zona = ''; }
			if (n === 'mun') { s.mun = f.mun.value; s.zona = ''; }
			if (n === 'zona') s.zona = f.zona.value;
			var uno = function (k) { var x = form.querySelector('input[name=' + k + ']:checked'); return x ? x.value : ''; };
			['operacion', 'tipo', 'condicion', 'habitaciones', 'banos', 'parqueos'].forEach(function (k) { s[k] = uno(k); });
			s.area = n === 'tipo' ? B.areaDeTipo(s.tipo) : uno('area') || 'construccion';
			// Otra moneda (en cualquiera de los dos campos): las dos cambian y lo escrito se pasa al cambio.
			if (n === 'moneda-min' || n === 'moneda-max') {
				s.min = B.cambiarMoneda(f.min.value, e.target.value);
				s.max = B.cambiarMoneda(f.max.value, e.target.value);
				s.moneda = e.target.value;
				f.min.value = cifra(s.min); f.max.value = cifra(s.max);
			} else ['min', 'max'].forEach(function (k) { s[k] = B.numero(f[k].value) ? String(B.numero(f[k].value)) : ''; });
			['amin', 'amax'].forEach(function (k) { s[k] = B.numero(f[k].value) ? String(B.numero(f[k].value)) : ''; });
			s.amenidades = Array.prototype.map.call(form.querySelectorAll('input[name=amenidades]:checked'), function (i) { return i.value; });
			cambio();
		};
		// Miles con coma mientras se escribe, sin mover el cursor de su cifra. El área admite decimales (120.5 m²).
		var alEscribir = function (el) {
			var decimales = /^a(min|max)$/.test(el.name);
			var pos = el.selectionStart, cifras = el.value.slice(0, pos).replace(decimales ? /[^\d.]/g : /\D/g, '').length;
			var limpio = el.value.replace(decimales ? /[^\d.]/g : /\D/g, '');
			var partes = limpio.split('.'), ent = partes[0].slice(0, 12), dec = decimales && partes.length > 1 ? '.' + partes.slice(1).join('').slice(0, 2) : '';
			el.value = ent || dec ? (ent ? F.miles(+ent) : '0') + dec : '';
			var i = 0, k = 0;
			while (i < el.value.length && k < cifras) { if (/[\d.]/.test(el.value[i])) k++; i++; }
			el.setSelectionRange(i, i);
		};
		var espera;
		form.addEventListener('change', function (e) { if (e.target.name !== 'q' && e.target !== orden && e.target !== iaIn) leer(e); });
		form.addEventListener('input', function (e) {
			if (/^(min|max|amin|amax)$/.test(e.target.name)) alEscribir(e.target);
			if (/^(min|max|amin|amax|q)$/.test(e.target.name)) { clearTimeout(espera); espera = setTimeout(function () { leer(e); }, 250); }
		});
		orden.addEventListener('change', function () { s.orden = orden.value; page = 1; pintar(); escribirUrl(); });
		// «Limpiar»: todo menos lo que la página ya trae (su operación, zona o tipo).
		var limpiar = function () { s = B.estadoDeUrl('', fijos); s.orden = orden.value; cambio(); };
		form.addEventListener('reset', function (e) { e.preventDefault(); limpiar(); });
		form.addEventListener('submit', function (e) { e.preventDefault(); hoja(false); });
		var vt = document.getElementById('ver-todas');
		if (vt) vt.addEventListener('click', verTodas);

		// Hoja abajo en el celular, panel a la derecha en computadora. Escape y tocar fuera la cierran; el foco vuelve al botón.
		var hoja = function (abrir) {
			if (form.classList.contains('abierto') === abrir) return;
			form.classList.toggle('abierto', abrir);
			abrirBtn.setAttribute('aria-expanded', abrir);
			if (abrir) setTimeout(function () { document.getElementById('filtros-cerrar').focus(); }, 50);
			else if (form.contains(document.activeElement) || document.activeElement === document.body) abrirBtn.focus();
		};
		abrirBtn.addEventListener('click', function () { hoja(true); });
		document.getElementById('filtros-cerrar').addEventListener('click', function () { hoja(false); });
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && form.classList.contains('abierto')) hoja(false); });
		document.addEventListener('mousedown', function (e) { if (form.classList.contains('abierto') && !form.contains(e.target) && !abrirBtn.contains(e.target)) hoja(false); });

		// ---------------------------------------------------------- Búsqueda sencilla
		sform.addEventListener('change', function (e) {
			var n = e.target.name;
			if (n === 'operacion') s.operacion = e.target.value;
			else if (n === 'tipo') { s.tipo = e.target.value; s.area = B.areaDeTipo(s.tipo); }
			else if (n === 'moneda') { s.min = B.cambiarMoneda(s.min, e.target.value); s.max = B.cambiarMoneda(sf.max.value, e.target.value); s.moneda = e.target.value; sf.max.value = cifra(s.max); }
			else return;
			cambio();
		});
		sf.max.addEventListener('input', function () {
			alEscribir(sf.max);
			clearTimeout(espera);
			espera = setTimeout(function () { s.max = B.numero(sf.max.value) ? String(B.numero(sf.max.value)) : ''; cambio(); }, 250);
		});

		// Lugar: combobox con su lista de sugerencias (flechas para moverse, Enter elige, Escape cierra).
		var sugLista = [], activa = -1;
		var cerrarSug = function () { sug.hidden = true; activa = -1; lugarIn.setAttribute('aria-expanded', 'false'); lugarIn.removeAttribute('aria-activedescendant'); };
		var marcarActiva = function () {
			sug.querySelectorAll('li').forEach(function (li, i) { li.setAttribute('aria-selected', String(i === activa)); });
			if (activa > -1) lugarIn.setAttribute('aria-activedescendant', 'sug-' + activa); else lugarIn.removeAttribute('aria-activedescendant');
		};
		var donde = function (x) { return x.tipo === 'departamento' ? TB.departamento : x.tipo === 'municipio' ? TB.municipioDe.replace('{dep}', x.dep) : x.mun + ', ' + x.dep; };
		var abrirSug = function () {
			sugLista = B.sugerir(D.lugares, casas, s, lugarIn.value);
			activa = -1;
			sug.innerHTML = sugLista.map(function (x, i) {
				return '<li role="option" id="sug-' + i + '" data-i="' + i + '" aria-selected="false"' + (x.n ? '' : ' class="bs-sug-cero"') + '>' + ic(x.tipo === 'zona' ? 'map-marker' : x.tipo === 'municipio' ? 'home' : 'globe')
					+ '<span class="bs-sug-nombre">' + esc(x.nombre) + '</span><span class="bs-sug-donde">' + esc(donde(x)) + '</span><span class="bs-sug-n">' + x.n + '</span></li>';
			}).join('');
			sug.hidden = !sugLista.length;
			lugarIn.setAttribute('aria-expanded', String(!!sugLista.length));
		};
		var elegir = function (x) { s.dep = x.dep; s.mun = x.mun; s.zona = x.zona; cerrarSug(); lugarIn.value = B.lugarNombre(s); cambio(); };
		lugarIn.addEventListener('input', function () {
			if (!lugarIn.value.trim() && (s.dep || s.mun || s.zona)) { s.dep = s.mun = s.zona = ''; cambio(); }
			abrirSug();
		});
		lugarIn.addEventListener('keydown', function (e) {
			if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && sugLista.length) {
				e.preventDefault();
				if (sug.hidden) { sug.hidden = false; lugarIn.setAttribute('aria-expanded', 'true'); }
				activa = (activa + (e.key === 'ArrowDown' ? 1 : sugLista.length - 1 + (activa < 0 ? 1 : 0))) % sugLista.length;
				marcarActiva();
			} else if (e.key === 'Enter' && !sug.hidden && sugLista.length) {
				e.preventDefault();
				elegir(sugLista[Math.max(0, activa)]);
			} else if (e.key === 'Escape' && !sug.hidden) {
				e.stopPropagation();
				cerrarSug();
			}
		});
		sug.addEventListener('mousedown', function (e) { var li = e.target.closest('li'); if (li) { e.preventDefault(); elegir(sugLista[+li.dataset.i]); } });
		lugarIn.addEventListener('blur', function () { setTimeout(function () { cerrarSug(); if (document.activeElement !== lugarIn) lugarIn.value = B.lugarNombre(s); }, 100); });
		// Buscar: con un lugar escrito y sin elegir, el primero de la lista; después, a los resultados.
		sform.addEventListener('submit', function (e) {
			e.preventDefault();
			if (lugarIn.value.trim() && lugarIn.value !== B.lugarNombre(s)) {
				var primera = B.sugerir(D.lugares, casas, s, lugarIn.value)[0];
				if (primera) elegir(primera);
			}
			cerrarSug();
			countEl.scrollIntoView({ block: 'nearest' });
		});

		// ---------------------------------------------------------- Búsqueda por frase (IA; solo encendida en Contenido)
		// La IA solo elige filtros (netlify/functions/buscar-frase.mjs, que arma sus listas con las casas publicadas: aquí solo
		// se manda la frase y lo fijo de la página): se ponen como una búsqueda nueva sobre lo que la página ya trae, revisados
		// contra sus datos, y se ven como los demás filtros puestos. Si no pudo (apagada, sin clave, límite, error o sin
		// filtros), una línea lo dice y los filtros siguen igual.
		if (iaIn && D.ia) (function () {
			var boton = document.getElementById('ia-buscar'), nota = document.getElementById('ia-nota');
			var aviso = function (error) { nota.textContent = error ? TB.iaError : TB.iaNota; nota.classList.toggle('ia-error', error); };
			var pidiendo = false;
			// Lo que esta página puede filtrar: lo que vuelva de la IA se revisa otra vez contra esto.
			var permitidos = { lugares: D.lugares, operaciones: Object.keys(D.operaciones), tipos: Object.keys(D.tipos), condiciones: Object.keys(D.condiciones),
				amenidades: Object.keys(D.amenidades), residenciales: D.ia.residenciales };
			var buscarFrase = function () {
				var frase = iaIn.value.trim();
				if (frase.length < 3 || pidiendo) return;
				pidiendo = true;
				boton.disabled = true;
				var ctl = window.AbortController ? new AbortController() : null;
				var tope = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
				fetch('/api/buscar-frase', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
					body: JSON.stringify({ frase: frase, operacion: fijos.operacion, tipo: fijos.tipo, zona: fijos.zona }) })
					.then(function (r) { return r.ok ? r.json() : null; })
					.then(function (d) {
						var nuevo = d && B.conFiltros(B.estadoDeUrl('', fijos), d.filtros, permitidos);
						if (!nuevo) return aviso(true);
						nuevo.orden = s.orden;
						s = nuevo;
						aviso(false);
						hoja(false);
						cambio();
					})
					.catch(function () { aviso(true); })
					.then(function () { clearTimeout(tope); pidiendo = false; boton.disabled = false; });
			};
			boton.addEventListener('click', buscarFrase);
			// Enter busca con la frase (no envía el formulario, que cerraría la búsqueda avanzada).
			iaIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); buscarFrase(); } });
			iaIn.addEventListener('input', function () { if (nota.classList.contains('ia-error')) aviso(false); });
		})();

		chipsEl.addEventListener('click', function (e) {
			var b = e.target.closest('button');
			if (!b) return;
			if (b.hasAttribute('data-limpiar')) return limpiar();
			var c = activos[+b.dataset.i].cambio;
			Object.keys(c).forEach(function (k) { s[k] = c[k]; });
			cambio();
		});
		pager.addEventListener('click', function (e) {
			var a = e.target.closest('a[data-page]');
			if (!a) return;
			e.preventDefault();
			page = parseInt(a.dataset.page, 10);
			pintar();
			escribirUrl();
			grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
		});

		aForm();
		pintar();
		// Al volver atrás, el navegador pone en los campos lo que tenían (o trae la página de su memoria, bfcache): el
		// estado se vuelve a leer de la dirección y se pinta todo con él (que el «Tipo» no diga otra cosa que los filtros).
		// Solo al volver de la memoria del navegador (e.persisted): en una carga normal ya se pintó, y lo que el visitante
		// esté escribiendo no se toca. (Los dos formularios van con autocomplete="off": el navegador no les repone valores.)
		window.addEventListener('pageshow', function (e) {
			if (!e.persisted) return;
			s = B.estadoDeUrl(location.search, fijos, D.lugares);
			page = Math.max(1, parseInt(new URLSearchParams(location.search).get('pagina'), 10) || 1);
			hoja(false);
			cerrarSug();
			var foco = document.activeElement;
			if (lugarIn !== foco) lugarIn.value = B.lugarNombre(s);
			if (sf.max !== foco) sf.max.value = cifra(s.max);
			['min', 'max', 'amin', 'amax'].forEach(function (k) { if (f[k] !== foco) f[k].value = cifra(s[k]); });
			aForm();
			pintar();
		});
	})();

	// ------------------------------------------------------------ Calculadora de cuota

	document.querySelectorAll('[data-calc]').forEach(function (box) {
		var precio = parseFloat(box.getAttribute('data-precio')) || 0;
		var moneda = box.getAttribute('data-moneda') === 'GTQ' ? 'GTQ' : 'USD';
		var out = box.querySelector('.calc-result');
		// El mismo formato que el precio de la propiedad: «US$ 70,000» (entero), «US$ 1,234.56» (cuota).
		var fmt = function (n) { return EQFormato.montoPrecio(Math.round(n * 100) / 100, moneda); };
		var calc = function () {
			var enganche = Math.min(90, Math.max(0, parseFloat(box.querySelector('[name=enganche]').value) || 0));
			var tasa = Math.max(0, parseFloat(box.querySelector('[name=tasa]').value) || 0) / 100 / 12;
			var meses = Math.max(1, parseInt(box.querySelector('[name=anios]').value, 10) || 1) * 12;
			var prestamo = precio * (1 - enganche / 100);
			var cuota = tasa ? prestamo * tasa / (1 - Math.pow(1 + tasa, -meses)) : prestamo / meses;
			out.innerHTML = T.cuota + '<strong>' + fmt(cuota) + T.alMes + '</strong><br><span class="small">' + T.enganche + fmt(precio * enganche / 100) + T.prestamo + fmt(prestamo) + '</span>';
		};
		box.addEventListener('input', calc);
		calc();
	});

	// ------------------------------------------------------------ Copiar enlace de una propiedad

	// Aviso breve abajo de la pantalla (y para el lector de pantalla): así se nota que algo pasó.
	function avisoBreve(texto) {
		var el = document.querySelector('.eq-aviso-breve') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'eq-aviso-breve' }));
		el.setAttribute('role', 'status');
		el.textContent = texto;
		el.hidden = false;
		clearTimeout(el.eqTimer);
		el.eqTimer = setTimeout(function () { el.hidden = true; }, 2200);
	}
	document.querySelectorAll('.js-copy-link').forEach(function (btn) {
		btn.addEventListener('click', function () {
			var url = btn.getAttribute('data-url');
			var copiar = function () {
				var ok = function () {
					btn.classList.add('copied');
					avisoBreve(EN ? 'Link copied' : 'Enlace copiado');
					setTimeout(function () { btn.classList.remove('copied'); }, 2000);
				};
				if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, function () { window.prompt(EN ? 'Copy the link:' : 'Copia el enlace:', url); });
				else window.prompt(EN ? 'Copy the link:' : 'Copia el enlace:', url);
			};
			// En celular abre el menú de compartir del teléfono; si no existe o no se deja, copia el enlace.
			if (btn.hasAttribute('data-compartir') && navigator.share) {
				navigator.share({ title: document.title, url: url }).catch(function (err) { if (!err || err.name !== 'AbortError') copiar(); });
				return;
			}
			copiar();
		});
	});

	// ------------------------------------------------------------ Barra fija de la ficha (celular y tableta)
	// Se esconde mientras el cuadro de reserva o de visita está a la vista (ya tiene su propio botón) y mientras se escribe
	// (con el teclado abierto la barra subía con él y tapaba los campos y el botón de enviar).
	var barra = document.querySelector('.ficha-barra');
	var cuadro = document.querySelector('.vac-card[data-vacacional], #ficha-form');
	if (barra) {
		var aLaVista = false, escribiendo = false;
		var pintarBarra = function () { document.body.classList.toggle('sin-barra-ficha', aLaVista || escribiendo); };
		if (cuadro && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { aLaVista = es[0].isIntersecting; pintarBarra(); }, { threshold: 0.15 }).observe(cuadro);
		document.addEventListener('focusin', function (e) { if (e.target.matches('input, select, textarea')) { escribiendo = true; pintarBarra(); } });
		document.addEventListener('focusout', function () { setTimeout(function () { escribiendo = Boolean(document.activeElement && document.activeElement.matches('input, select, textarea')); pintarBarra(); }, 50); });
	}

	// ------------------------------------------------------------ Fotos de las casas: compartir en vez de guardar
	// Las fotos llevan su marca de agua (admin/js/marca.js). Además, quien intenta guardar una foto (clic derecho, mantener
	// el dedo encima, arrastrarla) o pulsa la tecla de captura en la computadora ve un aviso con el enlace de la casa para
	// compartirla. Una página web no puede impedir ni detectar una captura en el celular: esto solo la desanima.
	var FOTOS_CASA = '.ficha-foto img, .ficha-lightbox img, .prop-fotos img, .property-item img';
	// En una casa por noche se habla de las fechas libres; en venta y renta, de los detalles.
	var porNoche = Boolean(document.querySelector('[data-vacacional]'));
	var TC = EN ? { titulo: 'Did you like this property?', texto: 'Share it with this link: whoever opens it sees all the photos, the price and ' + (porNoche ? 'the free dates.' : 'every detail.'), copiar: 'Copy link', copiado: 'Link copied', pie: 'Photos by Equipo Inmobiliario.', cerrar: 'Close' }
		: { titulo: '¿Te gustó esta propiedad?', texto: 'Compártela con este enlace: quien lo abra ve todas las fotos, el precio y ' + (porNoche ? 'las fechas libres al día.' : 'todos los detalles.'), copiar: 'Copiar enlace', copiado: 'Enlace copiado', pie: 'Las fotos son de Equipo Inmobiliario.', cerrar: 'Cerrar' };
	var dialogoCompartir = null;
	function avisoCompartir(img) {
		var tarjeta = img && img.closest('a[href]');
		var canonica = document.querySelector('link[rel="canonical"]');
		var url = tarjeta && !img.closest('.ficha-galeria, .ficha-lightbox') ? tarjeta.href : (canonica ? canonica.href : location.href.split('#')[0]);
		var foto = img ? (img.currentSrc || img.src) : ((document.querySelector('meta[property="og:image"]') || {}).content || '');
		if (!dialogoCompartir) {
			dialogoCompartir = document.createElement('dialog');
			dialogoCompartir.className = 'eq-compartir';
			dialogoCompartir.setAttribute('aria-labelledby', 'eq-compartir-titulo');
			dialogoCompartir.innerHTML = '<button type="button" class="eq-compartir-cerrar" aria-label="' + TC.cerrar + '"><span class="icon-close" aria-hidden="true"></span></button>' +
				'<img class="eq-compartir-foto" alt="" draggable="false"><div class="eq-compartir-cuerpo"><h2 id="eq-compartir-titulo">' + TC.titulo + '</h2><p>' + TC.texto + '</p>' +
				'<p class="eq-compartir-enlace"><span class="icon-link" aria-hidden="true"></span><span data-url></span></p>' +
				'<div class="eq-compartir-botones"><a class="btn btn-success" target="_blank" rel="noopener" data-wa><span class="icon-whatsapp" aria-hidden="true"></span>WhatsApp</a>' +
				'<button type="button" class="btn btn-primary" data-copiar><span class="icon-link" aria-hidden="true"></span>' + TC.copiar + '</button></div>' +
				'<p class="eq-compartir-pie">' + TC.pie + '</p></div>';
			document.body.appendChild(dialogoCompartir);
			// Si la foto no carga, no queda un hueco: el aviso sigue sin ella.
			dialogoCompartir.querySelector('.eq-compartir-foto').addEventListener('error', function () { this.hidden = true; });
			dialogoCompartir.querySelector('.eq-compartir-cerrar').addEventListener('click', function () { dialogoCompartir.close(); });
			dialogoCompartir.addEventListener('click', function (e) { if (e.target === dialogoCompartir) dialogoCompartir.close(); });
			dialogoCompartir.querySelector('[data-copiar]').addEventListener('click', function () {
				var u = dialogoCompartir.getAttribute('data-url');
				if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { avisoBreve(TC.copiado); }, function () { window.prompt(TC.copiar, u); });
				else window.prompt(TC.copiar, u);
			});
		}
		dialogoCompartir.setAttribute('data-url', url);
		dialogoCompartir.querySelector('[data-url]').textContent = url.replace(/^https?:\/\//, '');
		dialogoCompartir.querySelector('[data-wa]').href = 'https://wa.me/?text=' + encodeURIComponent(url);
		var f = dialogoCompartir.querySelector('.eq-compartir-foto');
		f.hidden = !foto;
		if (foto) f.src = foto;
		if (!dialogoCompartir.open) dialogoCompartir.showModal();
	}
	// Se apaga en Contenido → Fotos de las casas; y nunca sale a quien es del equipo (entró al panel en este navegador).
	var conAviso = config.avisoCompartir !== false;
	try { if (localStorage.getItem('eq_equipo')) conAviso = false; } catch (e) { /* sin memoria del navegador */ }
	document.addEventListener('contextmenu', function (e) {
		var img = e.target.closest && e.target.closest(FOTOS_CASA);
		if (!img || !conAviso) return;
		e.preventDefault();
		avisoCompartir(img);
	});
	document.addEventListener('dragstart', function (e) { if (e.target.closest && e.target.closest(FOTOS_CASA)) e.preventDefault(); });
	// Tecla de captura (Windows) y las combinaciones de Mac que el navegador alcanza a ver, solo donde hay fotos de casas.
	var conFotos = document.querySelector('.ficha-galeria, .prop-fotos, .property-item img');
	if (conFotos && conAviso) {
		document.addEventListener('keyup', function (e) { if (e.key === 'PrintScreen') avisoCompartir(document.querySelector('.ficha-foto img')); });
		document.addEventListener('keydown', function (e) { if (e.metaKey && e.shiftKey && /^[345]$/.test(e.key)) avisoCompartir(document.querySelector('.ficha-foto img')); });
	}

	// ------------------------------------------------------------ Galería de la landing VIP

	var lightbox = document.getElementById('vip-lightbox');
	if (lightbox && lightbox.showModal) {
		var items = Array.prototype.slice.call(document.querySelectorAll('.vip-gallery-item img'));
		var img = lightbox.querySelector('img');
		var current = 0;
		var show = function (i) {
			current = (i + items.length) % items.length;
			img.src = items[current].src;
			img.alt = items[current].alt;
		};
		document.querySelectorAll('.vip-gallery-item').forEach(function (btn) {
			btn.addEventListener('click', function () {
				show(parseInt(btn.dataset.index, 10));
				lightbox.showModal();
			});
		});
		lightbox.querySelector('.vip-lb-close').addEventListener('click', function () { lightbox.close(); });
		lightbox.querySelector('.vip-lb-prev').addEventListener('click', function () { show(current - 1); });
		lightbox.querySelector('.vip-lb-next').addEventListener('click', function () { show(current + 1); });
		lightbox.addEventListener('click', function (e) { if (e.target === lightbox) lightbox.close(); });
		document.addEventListener('keydown', function (e) {
			if (!lightbox.open) return;
			if (e.key === 'ArrowLeft') show(current - 1);
			if (e.key === 'ArrowRight') show(current + 1);
		});
	}

	// ------------------------------------------------------------ Barra fija de la landing VIP
	// En celular: un control por pantalla. La barra sale cuando el botón de la portada ya no se ve
	// y se esconde mientras se ve el formulario de contacto.

	var barraVip = document.querySelector('.vip-sticky-cta');
	var botonPortada = document.querySelector('.vip-hero .btn-vip');
	var contactoVip = document.getElementById('vip-contacto');
	if (barraVip && botonPortada && 'IntersectionObserver' in window) {
		var visto = { portada: true, contacto: false };
		var pintarBarra = function () {
			var oculta = visto.portada || visto.contacto;
			barraVip.classList.toggle('vip-sticky-oculta', oculta);
			barraVip.setAttribute('aria-hidden', oculta ? 'true' : 'false');
			barraVip.querySelectorAll('a').forEach(function (a) { a.tabIndex = oculta ? -1 : 0; });
		};
		var mirar = function (el, clave) {
			if (!el) return;
			new IntersectionObserver(function (entradas) {
				visto[clave] = entradas[entradas.length - 1].isIntersecting;
				pintarBarra();
			}).observe(el);
		};
		pintarBarra();
		mirar(botonPortada, 'portada');
		mirar(contactoVip, 'contacto');
	}

	// ------------------------------------------------------------ Fotos de las tarjetas
	// Delegado en el documento: el carrusel de portada clona tarjetas y los filtros las reordenan.

	var cargarFotos = function (e) {
		var caja = e.target.closest && e.target.closest('.prop-fotos');
		if (!caja) return;
		caja.querySelectorAll('img[data-src]').forEach(function (img) {
			img.src = img.getAttribute('data-src');
			img.removeAttribute('data-src');
		});
	};
	document.addEventListener('pointerover', cargarFotos, { passive: true });
	document.addEventListener('touchstart', cargarFotos, { passive: true });
	document.addEventListener('focusin', cargarFotos);
	document.addEventListener('click', function (e) {
		var flecha = e.target.closest('.prop-fotos .eq-flecha');
		if (!flecha) return;
		var tira = flecha.parentNode.querySelector('.img');
		var n = tira.children.length;
		var i = Math.round(tira.scrollLeft / tira.clientWidth) + (flecha.classList.contains('eq-flecha-prev') ? -1 : 1);
		tira.scrollLeft = ((i + n) % n) * tira.clientWidth;
	});
	// «scroll» no burbujea: se escucha en captura.
	document.addEventListener('scroll', function (e) {
		var tira = e.target;
		if (!tira.classList || !tira.classList.contains('img') || !tira.clientWidth) return;
		var i = Math.round(tira.scrollLeft / tira.clientWidth);
		var caja = tira.parentNode;
		var contador = caja.querySelector('.foto-contador');
		if (contador) contador.textContent = (i + 1) + ' / ' + tira.children.length;
	}, { capture: true, passive: true });

	// ------------------------------------------------------------ Galería de la ficha

	var fichaLb = document.getElementById('ficha-lightbox');
	if (fichaLb && fichaLb.showModal) {
		var fotosFicha = Array.prototype.slice.call(fichaLb.querySelectorAll('.flb-fotos span'));
		var lbImg = fichaLb.querySelector('img');
		var lbPie = fichaLb.querySelector('figcaption');
		var actual = 0;
		var mostrar = function (i) {
			actual = (i + fotosFicha.length) % fotosFicha.length;
			lbImg.src = fotosFicha[actual].getAttribute('data-src');
			lbImg.alt = fotosFicha[actual].getAttribute('data-alt');
			lbPie.textContent = (actual + 1) + ' / ' + fotosFicha.length;
		};
		document.querySelectorAll('.ficha-foto, .ficha-ver-todas').forEach(function (btn) {
			btn.addEventListener('click', function () {
				mostrar(parseInt(btn.getAttribute('data-index'), 10) || 0);
				fichaLb.showModal();
			});
		});
		fichaLb.querySelector('.flb-cerrar').addEventListener('click', function () { fichaLb.close(); });
		fichaLb.querySelector('.flb-prev').addEventListener('click', function () { mostrar(actual - 1); });
		fichaLb.querySelector('.flb-next').addEventListener('click', function () { mostrar(actual + 1); });
		fichaLb.addEventListener('click', function (e) { if (e.target === fichaLb) fichaLb.close(); });
		document.addEventListener('keydown', function (e) {
			if (!fichaLb.open) return;
			if (e.key === 'ArrowLeft') mostrar(actual - 1);
			if (e.key === 'ArrowRight') mostrar(actual + 1);
		});
		// Deslizar con el dedo dentro del visor.
		var inicioX = null;
		fichaLb.addEventListener('touchstart', function (e) { inicioX = e.touches[0].clientX; }, { passive: true });
		fichaLb.addEventListener('touchend', function (e) {
			if (inicioX === null) return;
			var dx = e.changedTouches[0].clientX - inicioX;
			if (Math.abs(dx) > 40) mostrar(actual + (dx < 0 ? 1 : -1));
			inicioX = null;
		});
		// Contador del carrusel en celular.
		var galeria = document.querySelector('.ficha-galeria');
		var contador = document.querySelector('.ficha-contador');
		if (galeria && contador) {
			var fotoVisible = function () { return Math.round(galeria.scrollLeft / galeria.clientWidth); };
			galeria.addEventListener('scroll', function () {
				contador.textContent = (fotoVisible() + 1) + ' / ' + fotosFicha.length;
			}, { passive: true });
			// Flechas del carrusel: dan la vuelta al llegar al final.
			[['.ficha-flecha.eq-flecha-prev', -1], ['.ficha-flecha.eq-flecha-next', 1]].forEach(function (f) {
				document.querySelector(f[0]).addEventListener('click', function () {
					var i = (fotoVisible() + f[1] + fotosFicha.length) % fotosFicha.length;
					galeria.scrollLeft = i * galeria.clientWidth;
				});
			});
		}
	}

	// Reseñas de Google: se leen en vivo de /api/resenas-google. Arriba va una barra delgada
	// con la calificación y, si hay reseñas, entran como diapositivas al MISMO carrusel de los
	// testimonios del panel (un solo carrusel y un solo par de flechas). Si no está configurado
	// o falla, la sección queda igual que sin Google.
	// Todo se arma con textContent (nunca innerHTML) porque el texto viene de terceros.
	var cajaGoogle = document.getElementById('resenas-google');
	if (cajaGoogle && window.fetch) {
		var txt = cajaGoogle.dataset;
		var seccionResenas = cajaGoogle.closest('.sec-testimonials');
		var el = function (tag, clase, texto) {
			var n = document.createElement(tag);
			if (clase) n.className = clase;
			if (texto) n.textContent = texto;
			return n;
		};
		// Nombre completo de la clase (icon-…) para que el recorte de CSS del build la conserve.
		var icono = function (clase) {
			var i = el('span', clase + ' eq-ic');
			i.setAttribute('aria-hidden', 'true');
			return i;
		};
		// Cinco estrellas: llenas, media (si la calificación lo pide) y vacías.
		var estrellas = function (valor) {
			var v = Math.max(0, Math.min(5, Number(valor) || 0));
			var mitades = Math.round(v * 2);
			var cont = el('span', 'gr-estrellas');
			cont.setAttribute('role', 'img');
			cont.setAttribute('aria-label', (Math.round(v * 10) / 10) + ' ' + txt.estrellas);
			for (var i = 1; i <= 5; i++) {
				var e = el('span', mitades >= i * 2 ? 'icon-star' : (mitades === i * 2 - 1 ? 'icon-star-half-o' : 'icon-star gr-estrella-vacia'));
				e.setAttribute('aria-hidden', 'true');
				cont.appendChild(e);
			}
			return cont;
		};
		var enlace = function (url, texto, clase) {
			var a = el('a', clase, texto);
			a.href = url; a.target = '_blank'; a.rel = 'noopener';
			return a;
		};
		var urlSegura = function (u) { return typeof u === 'string' && /^https:\/\//i.test(u) ? u : ''; };
		// Sin nombre se muestra el ícono de persona en lugar de una letra.
		var inicial = function (nombre) {
			var letra = String(nombre || '').trim().charAt(0).toUpperCase();
			var av = letra ? el('span', 'gr-avatar gr-avatar-letra', letra) : el('span', 'gr-avatar gr-avatar-letra');
			if (!letra) av.appendChild(icono('icon-user'));
			av.setAttribute('aria-hidden', 'true');
			return av;
		};
		var avatar = function (r) {
			var foto = urlSegura(r.autorFoto) || (/^\/[^/]/.test(r.autorFoto || '') ? r.autorFoto : '');
			if (!foto) return inicial(r.autor);
			var img = el('img', 'gr-avatar');
			img.src = foto; img.alt = ''; img.width = 44; img.height = 44;
			img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
			img.addEventListener('error', function () { img.replaceWith(inicial(r.autor)); });
			return img;
		};
		// Una diapositiva con la misma estructura que las del panel (.item > …) para que el
		// carrusel la trate igual. El texto no se cambia: solo se recorta a la vista con CSS.
		var botonMas = function () {
			var mas = el('button', 'gr-leer-mas', txt.mas);
			mas.type = 'button';
			mas.hidden = true;
			mas.setAttribute('aria-expanded', 'false');
			return mas;
		};
		var diapositiva = function (r) {
			var autor = String(r.autor || '').trim() || txt.anonimo || 'Google';
			var item = el('div', 'item gr-item');
			var tarjeta = el('article', 'gr-resena');
			var cabeza = el('header', 'gr-resena-cabeza');
			cabeza.appendChild(avatar(r));
			var quien = el('div', 'gr-resena-quien');
			var nombre = el('h3', 'gr-resena-autor');
			var perfil = urlSegura(r.autorUrl);
			if (perfil) nombre.appendChild(enlace(perfil, autor)); else nombre.textContent = autor;
			quien.appendChild(nombre);
			var linea = el('p', 'gr-resena-linea');
			linea.appendChild(estrellas(r.estrellas));
			if (r.fecha) linea.appendChild(el('span', 'gr-resena-fecha', String(r.fecha)));
			quien.appendChild(linea);
			cabeza.appendChild(quien);
			tarjeta.appendChild(cabeza);

			// Llegan solo las que tienen texto (las de solo estrellas las quita netlify/functions/resenas-google.mjs).
			var cita = el('blockquote', 'gr-resena-texto');
			cita.appendChild(el('p', '', String(r.texto)));
			tarjeta.appendChild(cita);
			tarjeta.appendChild(botonMas());

			var pie = el('footer', 'gr-resena-pie');
			var fuente = el('span', 'gr-fuente');
			fuente.appendChild(icono('icon-google'));
			fuente.appendChild(document.createTextNode(txt.publicada + ' Google'));
			pie.appendChild(fuente);
			var verla = urlSegura(r.enlace);
			if (verla) {
				var a = enlace(verla, txt.verResena, 'gr-ver');
				a.appendChild(icono('icon-external-link'));
				pie.appendChild(a);
			}
			tarjeta.appendChild(pie);
			item.appendChild(tarjeta);
			return item;
		};

		// Barra delgada: 4.9 ★★★★★ · Reseñas en Google · Basado en N reseñas · enlaces.
		var barra = function (d, calif) {
			var nota = el('div', 'gr-nota');
			nota.appendChild(el('span', 'gr-nota-num', calif.toFixed(1)));
			nota.appendChild(estrellas(calif));
			var detalle = el('p', 'gr-nota-detalle');
			var titulo = el('strong', 'gr-nota-titulo');
			titulo.appendChild(icono('icon-google'));
			titulo.appendChild(document.createTextNode(txt.titulo));
			detalle.appendChild(titulo);
			if (d.total) detalle.appendChild(el('span', 'gr-nota-total', txt.basado + ' ' + d.total + ' ' + txt.total));
			nota.appendChild(detalle);
			cajaGoogle.appendChild(nota);
			var botones = el('div', 'gr-botones');
			var ver = urlSegura(d.verEnGoogle), dejar = urlSegura(d.dejarResena);
			if (ver) {
				var v = enlace(ver, txt.ver, 'gr-boton');
				v.appendChild(icono('icon-external-link'));
				botones.appendChild(v);
			}
			if (dejar) {
				var b = enlace(dejar, '', 'gr-boton gr-boton-dejar');
				b.appendChild(icono('icon-pencil'));
				b.appendChild(document.createTextNode(txt.dejar));
				botones.appendChild(b);
			}
			if (botones.childNodes.length) cajaGoogle.appendChild(botones);
			cajaGoogle.hidden = false;
		};

		var envoltura = seccionResenas && seccionResenas.querySelector('.testimonial-slider-wrap');
		var carrusel = null;
		// «Leer más» solo en las reseñas que no caben en las líneas visibles (también en las
		// copias que el carrusel crea para dar la vuelta).
		var revisar = function () {
			if (!envoltura) return;
			envoltura.querySelectorAll('.gr-resena, .testimonial').forEach(function (t) {
				var p = t.querySelector('blockquote p'), mas = t.querySelector('.gr-leer-mas');
				if (!p || !mas || t.classList.contains('is-abierta')) return;
				mas.hidden = p.scrollHeight <= p.clientHeight + 2;
			});
		};
		// Un solo manejador para todas las diapositivas, copias incluidas (cloneNode no copia eventos).
		if (envoltura) {
			envoltura.addEventListener('click', function (ev) {
				var mas = ev.target.closest ? ev.target.closest('.gr-leer-mas') : null;
				if (!mas) return;
				var tarjeta = mas.closest('.gr-resena, .testimonial');
				var abierta = tarjeta.classList.toggle('is-abierta');
				mas.textContent = abierta ? txt.menos : txt.mas;
				mas.setAttribute('aria-expanded', String(abierta));
				// Mientras alguien lee una reseña abierta, el carrusel no avanza solo.
				if (abierta && carrusel && carrusel.pause) carrusel.pause();
			});
		}
		// Sin Google y sin testimonios del panel no queda nada que mostrar.
		var siVacia = function () {
			var lista = envoltura && envoltura.querySelector('.testimonial-slider');
			if (seccionResenas && cajaGoogle.hidden && (!lista || !lista.children.length)) seccionResenas.hidden = true;
		};

		fetch('/api/resenas-google?lang=' + (txt.lang === 'en' ? 'en' : 'es'))
			.then(function (r) { return r.ok ? r.json() : null; })
			.then(function (d) {
				if (!d || !d.configurado || !d.calificacion) return siVacia();
				barra(d, Number(d.calificacion) || 0);
				var resenas = (d.resenas || []).slice(0, 5);
				if (!resenas.length || !envoltura || typeof window.eqIniciarTestimonios !== 'function') return;
				// Se desarma el carrusel, se agregan las reseñas de Google al inicio y se vuelve a armar.
				carrusel = window.eqIniciarTestimonios(function (lista) {
					var primera = lista.firstChild;
					resenas.forEach(function (r) { lista.insertBefore(diapositiva(r), primera); });
					// Los testimonios del panel se recortan igual, para que todas midan lo mismo.
					lista.querySelectorAll('.testimonial blockquote').forEach(function (b) { b.after(botonMas()); });
					envoltura.classList.add('gr-mixto');
					var flechas = document.getElementById('testimonial-nav');
					if (flechas) flechas.hidden = false;
				});
				// Las diapositivas fuera de la vista (y sus copias) no reciben el foco del teclado:
				// ahora llevan enlaces y botones, y tns solo las marca con aria-hidden.
				var ocultas = function () {
					envoltura.querySelectorAll('.testimonial-slider > .tns-item').forEach(function (x) {
						x.inert = x.getAttribute('aria-hidden') === 'true';
					});
				};
				if (carrusel && carrusel.events) {
					ocultas();
					carrusel.events.on('indexChanged', ocultas);
					carrusel.events.on('transitionEnd', ocultas);
					carrusel.events.on('newBreakpointEnd', ocultas);
				}
				revisar();
				window.addEventListener('resize', revisar, { passive: true });
				if (window.AOS) window.AOS.refresh();
			})
			.catch(siVacia);
	}

	// Asesores (portada): en el celular la descripción se ve en dos líneas; al tocarla se abre completa.
	document.querySelectorAll('.ini-bio').forEach(function (b) {
		b.addEventListener('click', function () {
			b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'));
		});
	});

	// ------------------------------------------------------------ «Preguntas» (el «?»; scripts/lib/templates.mjs preguntasPanel)
	// Las 8 destacadas vienen en la página; las respuestas aprobadas, de /feeds/preguntas-{es,en}.json (se piden al abrir).
	// Con «Respuestas con IA», lo escrito va a /api/pregunta, que solo devuelve el id de una aprobada: la respuesta sale
	// de aquí, tal cual la aprobó el equipo. Si el servidor no responde (apagada, tope, error), queda la lista sin el campo.
	(function () {
		var d = document.querySelector('dialog.pq');
		if (!d) return;
		var TP = JSON.parse(d.getAttribute('data-t') || '{}');
		var lista = d.querySelector('.pq-lista'), ver = d.querySelector('.pq-ver'), cuerpo = d.querySelector('.pq-cuerpo');
		var cab = d.querySelector('.pq-cab'), volver = d.querySelector('[data-pq-volver]'), form = d.querySelector('.pq-form');
		var escP = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
		var wa = TP.wa ? '<a class="btn btn-success" href="' + escP(TP.wa) + '" target="_blank" rel="noopener" data-track="Contact"><span class="icon-whatsapp" aria-hidden="true"></span>WhatsApp</a>' : '';
		var cargando = null;
		var respuestas = function () {
			if (!cargando) {
				cargando = fetch(d.getAttribute('data-feed')).then(function (r) { return r.ok ? r.json() : []; }).then(function (l) {
					var porId = {};
					(Array.isArray(l) ? l : []).forEach(function (q) { porId[q.id] = q; });
					return porId;
				}).catch(function () { cargando = null; return {}; });
			}
			return cargando;
		};
		var enLista = function () {
			lista.hidden = false; ver.hidden = true; ver.innerHTML = ''; volver.hidden = true; cab.classList.remove('con-atras');
		};
		var enVista = function (html) {
			lista.hidden = true; ver.hidden = false; ver.innerHTML = html; volver.hidden = false; cab.classList.add('con-atras'); cuerpo.scrollTop = 0;
		};
		var nada = function () { enVista('<div class="pq-nada"><p>' + escP(TP.nada) + '</p>' + wa + '</div>'); };
		var voto = function (v, icono, nombre) { return '<button type="button" class="btn btn-outline-primary btn-ico" data-voto="' + v + '" aria-label="' + escP(nombre) + '" title="' + escP(nombre) + '"><span class="icon-' + icono + '" aria-hidden="true"></span></button>'; };
		var mostrar = function (id) {
			respuestas().then(function (r) {
				var q = r[id];
				if (!q) return nada();
				enVista('<article class="pq-resp"><h3>' + escP(q.p) + '</h3><p>' + escP(q.r) + '</p></article><div class="pq-pie" data-id="' + escP(id) + '"><span>' + escP(TP.sirvio) + '</span>' +
					voto('si', 'thumbs-o-up', TP.si) + voto('no', 'thumbs-o-down', TP.no) + wa + '</div>');
			});
		};
		document.addEventListener('click', function (e) {
			var b = e.target.closest && e.target.closest('[data-preguntas]');
			if (!b) return;
			e.preventDefault();
			respuestas();
			enLista();
			if (!d.open) d.showModal();
		});
		lista.addEventListener('click', function (e) { var f = e.target.closest('.pq-fila'); if (f) mostrar(f.getAttribute('data-id')); });
		volver.addEventListener('click', enLista);
		d.querySelector('[data-pq-cerrar]').addEventListener('click', function () { d.close(); });
		d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
		// «¿Te sirvió?»: un toque por respuesta; el servidor lo cuenta sin saber quién es (y una vez por IP al día).
		ver.addEventListener('click', function (e) {
			var b = e.target.closest('[data-voto]');
			if (!b) return;
			var pie = b.closest('.pq-pie');
			if (pie.hasAttribute('data-votado')) return;
			pie.setAttribute('data-votado', '');
			b.classList.replace('btn-outline-primary', 'btn-primary');
			b.setAttribute('aria-pressed', 'true');
			fetch('/api/pregunta-voto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: pie.getAttribute('data-id'), voto: b.getAttribute('data-voto') }) }).catch(function () {});
		});
		// Sin respuesta del servidor: la lista, sin el campo (como con la IA apagada).
		var sinIA = function () {
			if (form) form.remove();
			form = null;
			var nota = cab.querySelector('p');
			if (nota) nota.remove();
			enLista();
		};
		if (form) form.addEventListener('submit', function (e) {
			e.preventDefault();
			var campo = form.querySelector('input'), boton = form.querySelector('button');
			var texto = campo.value.replace(/[<>]/g, ' ').trim();
			if (texto.length < 3 || boton.disabled) return;
			boton.disabled = true;
			var ctl = window.AbortController ? new AbortController() : null;
			var tope = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
			fetch('/api/pregunta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
				body: JSON.stringify({ pregunta: texto, lang: EN ? 'en' : 'es' }) })
				.then(function (r) {
					if (r.status === 422) return nada();
					if (!r.ok) return sinIA();
					return r.json().then(function (x) { if (x && x.id) mostrar(x.id); else nada(); });
				})
				.catch(sinIA)
				.then(function () { clearTimeout(tope); if (boton) boton.disabled = false; });
		});
	})();

	// Barra de navegación: fondo sólido al bajar de la portada.
	var siteNav = document.querySelector('.site-nav');
	if (siteNav) {
		var marcarScroll = function () { siteNav.classList.toggle('is-scrolled', window.scrollY > 40); };
		marcarScroll();
		window.addEventListener('scroll', marcarScroll, { passive: true });
	}

})();
