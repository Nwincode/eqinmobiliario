// Capturas reales del instructivo, sacadas del entorno de pruebas local (scripts/entorno/), nunca de producción.
// Siembra los datos inventados del ejemplo (María José Castillo, «Casa Brisas de Monterrico», la reserva de Ana del 4 al 7
// de diciembre) y recorre el flujo de verdad: el cliente pide, el socio confirma (con «Revisé Airbnb»), el cliente sube su
// comprobante, el socio marca «Pago recibido» y ve lo que debe. Cada pantalla, a 390 px (celular) o 1280 px (computadora).
// La usa docs/instructivo/construir.mjs; el entorno ya tiene que estar levantado (bash scripts/entorno/levantar.sh).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

// El ejemplo: un solo lugar. Las fechas salen del año en curso (el instructivo se hizo en diciembre de 2026).
export const EJEMPLO = {
	socia: 'María José Castillo', correo: 'mjcastillo@ejemplo.com', casa: 'Casa Brisas de Monterrico', id: 'brisas-de-monterrico',
	precio: 100, limpieza: 50, cliente: 'Ana', apellido: 'López', llegada: '2026-12-04', salida: '2026-12-07'
};
const CLAVE = 'Pruebas.del.panel-2026';
const FS = 'http://127.0.0.1:8085/v1/projects/demo-eq/databases/(default)/documents';
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DUENO = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const valor = (v) => v === null || v === undefined ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
	: typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
		: Array.isArray(v) ? { arrayValue: { values: v.map(valor) } } : { mapValue: { fields: campos(v) } };
const campos = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, valor(v)]));
async function poner(ruta, datos, { soloEstos = false } = {}) {
	const mascara = soloEstos ? '?' + Object.keys(datos).map((k) => `updateMask.fieldPaths=${k}`).join('&') : '';
	const ahora = { timestampValue: new Date().toISOString() };
	const r = await fetch(`${FS}/${ruta}${mascara}`, { method: 'PATCH', headers: DUENO, body: JSON.stringify({ fields: soloEstos ? campos(datos) : { ...campos(datos), createdAt: ahora, updatedAt: ahora } }) });
	if (!r.ok) throw new Error(`No se pudo guardar ${ruta}: ${r.status} ${await r.text()}`);
}

// Los datos del ejemplo, sobre lo que sembró scripts/entorno/sembrar.mjs (la socia es «socio-prueba» con otro nombre).
export async function sembrar() {
	const E = EJEMPLO;
	const pago = { banco: 'Banco Industrial', bancoOtro: '', tipoCuenta: 'Monetaria', moneda: 'USD', cuenta: '123-456789-0', titular: E.socia };
	const { textoPago } = await import('../../admin/js/datos-pago.js');
	await poner('propietarios/socio-prueba', { tipo: 'propietario', nombre: E.socia, telefono: '+502 5555 0101', email: E.correo, agentId: 'asesor-prueba', porNoche: true,
		propiedades: [{ propertyId: E.id }, { propertyId: 'residencial-san-antonio' }], pago, datosPago: textoPago(pago), acceso: { email: E.correo, activo: true } }, { soloEstos: true });
	await poner('agents/asesor-prueba', { nombre: 'Luis Herrera' }, { soloEstos: true });
	// Su cuenta para entrar al panel, con su correo.
	const r = await fetch(`${AUTH}/accounts:signUp?key=pruebas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: E.correo, password: CLAVE, returnSecureToken: true }) });
	const cuerpo = await r.json();
	if (cuerpo.localId) await poner(`users/${cuerpo.localId}`, { nombre: E.socia, rol: 'socio', activo: true, propietarioId: 'socio-prueba', email: E.correo });
	// La casa en venta (la del ejemplo de «venta o renta»), ahora suya, con dos interesados.
	await poner('properties/residencial-san-antonio', { propietarioId: 'socio-prueba', agentId: 'asesor-prueba' }, { soloEstos: true });
	await poner('clientes/cliente-a', { nombre: 'Interesado A', etapa: 'contacto', fuente: 'web', interes: ['residencial-san-antonio'], agentId: 'asesor-prueba' });
	await poner('clientes/cliente-b', { nombre: 'Interesado B', etapa: 'oferta', fuente: 'facebook', interes: ['residencial-san-antonio'], agentId: 'asesor-prueba' });
	// La casa por noche: su precio (100) más el 20 % = 120 al público; limpieza 50; Navidad a 150 (180 al público) con 3 noches
	// mínimas; uso propio del 18 al 21 de diciembre; el calendario de Airbnb pegado (aquí no responde: «Revisé Airbnb»).
	const fotos = [2, 4, 5, 6, 7, 8].map((n) => ({ url: `/images/img_${n}.webp` }));
	await poner(`properties/${E.id}`, {
		titulo: E.casa, slug: E.id, codigo: 'EQ-V101', operacion: 'vacacional', tipo: 'casa', publicado: true, estado: 'disponible', destacada: false,
		propietarioId: 'socio-prueba', agentId: '', moneda: 'USD', precio: 120, fotos, departamento: 'Santa Rosa', ciudad: 'Taxisco', zona: 'Monterrico',
		habitaciones: 3, banos: 2, parqueos: 2, amenidades: ['Piscina', 'Aire acondicionado', 'Wifi', 'Frente al mar'],
		descripcion: 'Casa de playa frente al mar en Monterrico, con piscina, rancho y tres habitaciones con aire acondicionado. A unos pasos de la arena negra y de la reserva de tortugas.',
		vacacional: { base: 120, finde: 0, tarifas: [{ desde: '2026-12-24', hasta: '2026-12-31', precio: 180 }], limpieza: E.limpieza, deposito: 0, nochesMin: 2, huespedesMax: 8,
			minimos: [{ desde: '2026-12-24', hasta: '2026-12-31', noches: 3 }], bloqueos: [{ desde: '2026-12-18', hasta: '2026-12-21' }], reservadas: [],
			checkIn: '15:00', checkOut: '11:00', camas: 5, mascotas: 'si', cancelacionPolitica: 'moderada', cancelacion: '',
			comoLlegar: 'Desde la capital, por la carretera a Puerto San José y Monterrico (unas 2 horas y media).', reglas: 'No se permiten fiestas.\nSilencio después de las 22:00.' }
	});
	await poner(`properties/${E.id}/privado/socio`, { precioBase: E.precio, margen: 20, tarifas: [{ desde: '2026-12-24', hasta: '2026-12-31', precio: 150 }], icalUrl: 'https://www.airbnb.com/calendar/ical/40112233.ics' });
	await poner(`properties/${E.id}/privado/llegada`, { direccion: 'Calle Principal, lote 14, frente al hotel Utz Tzaba, Monterrico', mapa: 'https://maps.google.com/?q=13.8930,-90.4830' });
}

export async function capturar({ dir, sitio, carpeta }) {
	mkdirSync(carpeta, { recursive: true });
	const E = EJEMPLO;
	const navegador = await chromium.launch();
	const avisos = [];
	async function persona(ancho, alto = 844) {
		const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, locale: 'es-GT', timezoneId: 'America/Guatemala' });
		const p = await ctx.newPage();
		p.on('pageerror', (e) => avisos.push(`${ancho}: ${e.message.slice(0, 160)}`));
		await ctx.route('**/*', async (r) => {
			const u = r.request().url();
			const sdk = u.match(/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z]+\.js)$/);
			if (sdk) return r.fulfill({ path: `${dir}/node_modules/firebase/${sdk[1]}`, contentType: 'text/javascript' });
			if (u.startsWith('https://firestore.googleapis.com')) return r.fulfill({ response: await r.fetch({ url: u.replace('https://firestore.googleapis.com', 'http://127.0.0.1:8085') }) });
			if (u.startsWith('https://firebasestorage.googleapis.com')) return r.fulfill({ response: await r.fetch({ url: u.replace('https://firebasestorage.googleapis.com', 'http://127.0.0.1:9199') }) });
			// Las fotos redimensionadas las sirve el CDN de Netlify; aquí, la foto original.
			const cdn = /\/\.netlify\/images\?url=([^&]+)/.exec(u);
			if (cdn) return r.fulfill({ response: await r.fetch({ url: new URL(decodeURIComponent(cdn[1]), u).href }) });
			return /^http:\/\/(localhost|127\.0\.0\.1)/.test(u) ? r.continue() : r.abort();
		});
		return p;
	}
	// El entorno sirve en localhost; en producción el mismo dato dice eqinmobiliario.gt (p. ej. el enlace del calendario).
	const sinLocal = (p) => p.evaluate(() => {
		const real = (t) => t.replace(/http:\/\/localhost:\d+/g, 'https://eqinmobiliario.gt');
		document.querySelectorAll('input, textarea').forEach((x) => { if (/localhost/.test(x.value)) x.value = real(x.value); });
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		while (w.nextNode()) if (/localhost/.test(w.currentNode.nodeValue)) w.currentNode.nodeValue = real(w.currentNode.nodeValue);
	}).catch(() => {});
	const foto = async (p, nombre, { completa = false, de = null, recorte = null } = {}) => {
		await espera(500);
		await sinLocal(p);
		const ruta = path.join(carpeta, `${nombre}.png`);
		if (de) await p.locator(de).first().screenshot({ path: ruta });
		else await p.screenshot({ path: ruta, fullPage: completa, ...(recorte ? { clip: recorte } : {}) });
	};
	const ir = async (p, ruta, ms = 3000) => { await p.evaluate((r) => { location.hash = '#/inicio'; setTimeout(() => { location.hash = r; }, 80); }, ruta); await espera(ms); };
	async function entrar(correo, ancho, { capturaLogin = '' } = {}) {
		const p = await persona(ancho);
		await p.goto(`${sitio}/admin/`);
		await p.fill('#login-email', correo);
		await p.fill('#login-pass', CLAVE);
		if (capturaLogin) await foto(p, capturaLogin);
		await p.locator('button[type=submit]', { hasText: 'Entrar' }).click();
		await p.locator('.admin-user-role').waitFor({ timeout: 20000 });
		await espera(1500);
		return p;
	}

	// 1. El administrador abre Propietarios (rehace el resumen de la socia, con la casa en venta y sus datos de pago).
	const admin = await entrar('admin@example.com', 1280);
	await ir(admin, '#/propietarios', 8000);
	await ir(admin, '#/propiedades', 5000);

	// 2. El correo «Crea o cambia tu contraseña» (el de «Dar acceso»), tal como sale.
	{
		const html = execFileSync(process.execPath, ['--import', './scripts/entorno/red-local.mjs', '--input-type=module', '-e',
			`const m = await import('./netlify/lib/correo-contrasena.mjs'); const r = await m.correoContrasena({ link: '${sitio}/admin/', email: '${E.correo}' }); process.stdout.write(r.html);`],
		{ cwd: `${dir}/sitio`, encoding: 'utf8' });
		const p = await persona(390);
		await p.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0">${html}</body>`, { waitUntil: 'load' });
		await espera(800);
		await foto(p, 'correo-acceso', { completa: true });
		await p.context().close();
	}

	// 3. La socia entra (celular) y ve «Mis propiedades».
	const movil = await entrar(E.correo, 390, { capturaLogin: 'entrar-390' });
	await ir(movil, '#/mis-casas', 3500);
	await foto(movil, 'mis-propiedades-390');
	const pc = await entrar(E.correo, 1280);
	await ir(pc, '#/mis-casas', 3500);
	await foto(pc, 'mis-propiedades-1280');
	// La casa por noche: calendario y precios; «La casa» (lo que ve el huésped, su llegada, calendarios y pausa).
	await ir(movil, `#/mis-casas/${E.id}`, 4000);
	await foto(movil, 'casa-precios-390', { completa: true });
	await ir(pc, `#/mis-casas/${E.id}`, 4000);
	await foto(pc, 'casa-precios-1280', { completa: true });
	await ir(pc, `#/mis-casas/${E.id}/casa`, 5000);
	await foto(pc, 'casa-la-casa-1280', { completa: true });
	// Sus partes, recortadas entre el título de una sección y el de la siguiente.
	const tramo = async (nombre, desde, hasta) => {
		const caja = await pc.evaluate(([a, b]) => {
			const y = (t) => { const el = [...document.querySelectorAll('.admin-main *')].find((e) => !e.children.length && e.textContent.trim().toLowerCase() === t.toLowerCase()); return el ? el.getBoundingClientRect().top + scrollY : null; };
			const forma = document.querySelector('.admin-main form') || document.querySelector('.admin-main');
			const r = forma.getBoundingClientRect();
			const y1 = y(a), y2 = b ? y(b) : r.bottom + scrollY;
			return y1 === null || y2 === null ? null : { x: r.left, y: y1 - 16, width: r.width, height: y2 - y1 + (b ? 0 : 8) };
		}, [desde, hasta]);
		if (caja) await foto(pc, nombre, { completa: true, recorte: caja }); else avisos.push(`tramo ${nombre}: no encontrado`);
	};
	await tramo('casa-estancia-1280', 'La estancia', 'Llegada (privada)');
	await tramo('casa-llegada-1280', 'Llegada (privada)', 'En la página');
	await tramo('casa-pausa-1280', 'En la página', null);
	// La casa en venta: su resumen.
	await ir(pc, '#/mis-casas/residencial-san-antonio', 4000);
	await foto(pc, 'venta-resumen-1280', { completa: true });
	await ir(movil, '#/mis-casas/residencial-san-antonio', 4000);
	await foto(movil, 'venta-resumen-390', { completa: true });
	// «Agregar casa»: la ficha nueva.
	await ir(pc, '#/mis-casas', 3000);
	await pc.locator('button, a', { hasText: 'Agregar casa' }).first().click().catch(() => {});
	await espera(2500);
	await pc.locator('[data-campo="operacion"] select').selectOption('vacacional').catch(() => {});
	await espera(800);
	await foto(pc, 'agregar-casa-1280');
	// La ficha entera (sin el scroll de la ventana): una ventana muy alta.
	await pc.setViewportSize({ width: 1280, height: 4200 });
	await espera(800);
	await foto(pc, 'agregar-casa-completa-1280', { de: '.modal-content' });
	await pc.setViewportSize({ width: 1280, height: 844 });
	await pc.keyboard.press('Escape');

	// 4. El cliente: la casa en el sitio (celular), elige 4 al 7 de diciembre y pide.
	const cli = await persona(390);
	await cli.goto(`${sitio}/propiedad/${E.id}/`);
	await espera(2500);
	await foto(cli, 'sitio-casa-390');
	await cli.goto(`${sitio}/propiedad/${E.id}/?llegada=${E.llegada}&salida=${E.salida}&huespedes=2`);
	await espera(3000);
	await cli.fill('.vac-card [name=nombre]', `${E.cliente} ${E.apellido}`);
	await cli.locator('.vac-card [name=codigo]').selectOption('502').catch(() => {});
	await cli.fill('.vac-card [name=telefono]', '5555 1234');
	await cli.fill('.vac-card [name=email]', 'ana.lopez@ejemplo.com');
	await cli.locator('.vac-card [name=huespedes]').selectOption('2').catch(() => {});
	await espera(800);
	// Sin la barra de arriba ni la de «Reservar» (fijas) encima del cuadro.
	await cli.evaluate(() => document.querySelectorAll('body *').forEach((e) => { const pos = getComputedStyle(e).position; if ((pos === 'fixed' || pos === 'sticky') && !e.closest('.vac-card')) e.style.visibility = 'hidden'; }));
	await foto(cli, 'sitio-pedido-390', { de: '.vac-card' });
	await cli.evaluate(() => document.querySelectorAll('body *').forEach((e) => { if (e.style.visibility === 'hidden') e.style.visibility = ''; }));
	await cli.locator('.vac-card button[type=submit]').click();
	await cli.waitForURL(/\/reserva\/#/, { timeout: 20000 });
	await espera(3000);
	const codigo = (await cli.locator('[data-out="codigo"]').innerText()).trim();
	const escribir = async (texto) => { await cli.fill('.vac-chat-form textarea', texto); await cli.keyboard.press('Enter'); await espera(1800); };
	await escribir('Hola, ¿podemos llegar a las 2 de la tarde?');
	await cli.fill('.vac-chat-form textarea', 'Mejor escríbeme al 5555-1234');
	await cli.keyboard.press('Enter');
	await espera(1500);
	await foto(cli, 'cliente-filtro-390');
	await cli.fill('.vac-chat-form textarea', '');
	await foto(cli, 'cliente-pidio-390');

	// 5. La socia: la solicitud en Solicitudes y en Mensajes; responde y confirma (Airbnb no responde: «Revisé Airbnb»).
	await ir(movil, `#/solicitudes/${codigo}`, 4000);
	await foto(movil, 'solicitud-390', { de: `.card:has-text("${codigo}")` });
	await ir(pc, `#/mensajes/${codigo}`, 4000);
	await pc.fill('.msj-hilo textarea, .hilo-escribir textarea', '¡Hola Ana! Sí, desde las 2 p. m. la casa está lista.').catch(() => {});
	await pc.keyboard.press('Enter');
	await espera(2000);
	await foto(pc, 'mensajes-1280');
	await ir(movil, `#/solicitudes/${codigo}`, 4000);
	await movil.locator(`.card:has-text("${codigo}")`).first().locator('button', { hasText: 'Confirmar' }).click();
	await espera(1200);
	await foto(movil, 'confirmar-390');
	await movil.locator('.modal button', { hasText: /Confirmar/ }).last().click();
	await espera(9000);
	await foto(movil, 'revise-airbnb-390');
	await movil.locator('.modal button', { hasText: /Revisé/ }).last().click().catch(() => {});
	await espera(7000);

	// 6. El cliente ve los datos de pago y sube su comprobante.
	await cli.reload();
	await espera(3500);
	await foto(cli, 'cliente-pago-390');
	const comprobante = path.join(carpeta, '..', 'comprobante.png');
	{
		const p = await persona(300, 300);
		await p.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;font-family:Arial;background:#e8f3ec"><div style="height:300px;display:flex;flex-direction:column;justify-content:center;align-items:center;color:#0e1920">
			<div style="font-size:44px">✓</div><div style="font-size:16px;color:#5b666f">Transferencia exitosa</div><div style="font-size:34px;font-weight:bold;margin-top:6px">US$ 500.20</div></div></body>`);
		await p.screenshot({ path: comprobante });
		await p.context().close();
	}
	await cli.setInputFiles('.vac-chat-form input[type=file]', comprobante);
	await espera(4500);
	await foto(cli, 'cliente-comprobante-390');

	// 7. La socia ve el comprobante y marca «Pago recibido»; el cliente recibe la dirección.
	await ir(pc, `#/mensajes/${codigo}`, 4500);
	await foto(pc, 'mensajes-comprobante-1280');
	await pc.locator('.msj-lado button', { hasText: 'Pago recibido' }).first().click();
	await espera(1200);
	await foto(pc, 'pago-recibido-1280');
	await pc.locator('.modal button', { hasText: 'Pago recibido' }).last().click();
	await espera(5000);
	await cli.reload();
	await espera(3500);
	await foto(cli, 'cliente-llegada-390', { completa: true });

	// 8. Lo que debe a Equipo Inmobiliario: el aviso, «Ver lo que debo» y el comprobante de la comisión.
	await ir(movil, '#/solicitudes', 4000);
	await foto(movil, 'debo-aviso-390');
	await ir(movil, '#/solicitudes/cobrar', 4000);
	await foto(movil, 'debo-390');
	await movil.locator('.card .menu-mas-btn').first().click().catch(() => {});
	await espera(800);
	await foto(movil, 'debo-menu-390');

	// 9. El estado de cuenta del mes (el correo del día 1), tal cual, con la vista del administrador.
	{
		const tok = (await (await fetch(`${AUTH}/accounts:signInWithPassword?key=pruebas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@example.com', password: CLAVE, returnSecureToken: true }) })).json()).idToken;
		const r = await fetch(`${sitio}/api/estado-cuenta`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }, body: JSON.stringify({ accion: 'vista', propietarioId: 'socio-prueba', mes: E.llegada.slice(0, 7) }) });
		const d = await r.json().catch(() => ({}));
		if (d.html) {
			const p = await persona(390);
			await p.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0">${d.html}</body>`, { waitUntil: 'load' });
			await espera(800);
			await foto(p, 'estado-cuenta-390', { completa: true });
			await p.context().close();
		} else avisos.push(`estado de cuenta: ${r.status} ${JSON.stringify(d).slice(0, 160)}`);
	}
	// Los correos que salieron en el recorrido (el de la solicitud nueva a la socia, entre ellos).
	const correos = readFileSync(`${dir}/correos.jsonl`, 'utf8').trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
	const nueva = correos.find((c) => (c.to || []).some((t) => JSON.stringify(t).includes(E.correo)) && /solicitud|reserva/i.test(c.subject || ''));
	if (nueva?.htmlbody || nueva?.html) {
		const p = await persona(390);
		await p.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0">${nueva.htmlbody || nueva.html}</body>`, { waitUntil: 'load' });
		await espera(800);
		await foto(p, 'correo-solicitud-390', { completa: true });
		await p.context().close();
	} else avisos.push(`correo de la solicitud: no encontrado (${correos.map((c) => c.subject).join(' | ').slice(0, 300)})`);

	await navegador.close();
	writeFileSync(path.join(carpeta, '..', 'avisos-capturas.txt'), avisos.join('\n'));
	return { codigo, avisos };
}
