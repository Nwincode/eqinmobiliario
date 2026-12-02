// Arma el instructivo para socios y propietarios (PDF carta y una imagen por página).
//   node docs/instructivo/construir.mjs              levanta el entorno de pruebas, siembra el ejemplo, saca las capturas,
//                                                     arma el PDF y las imágenes, y apaga el entorno
//   node docs/instructivo/construir.mjs --solo-pdf   rehace el PDF con las capturas que ya están (sin entorno)
// Variables: ENTORNO_DIR (carpeta del entorno, la de scripts/entorno/levantar.sh) y SALIDA (por omisión
// docs/instructivo/salida). Lo que sale (PDF, páginas y capturas) no se sube al repositorio (.gitignore).
// Necesita lo del entorno (Java, npm) y Playwright con Chromium.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// La cuenta de Equipo Inmobiliario donde el socio deposita la comisión. Todavía no está decidida: mientras un dato esté
// vacío, el PDF deja su línea en blanco. Se llena aquí, una sola vez.
const CUENTA_EQUIPO = {
	banco: '',
	tipo: '',
	numero: '',
	titular: ''
};

const { chromium } = createRequire(import.meta.url)('playwright');
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(AQUI, '../..');
const SALIDA = path.resolve(process.env.SALIDA || path.join(AQUI, 'salida'));
const CAPTURAS = path.join(AQUI, 'capturas');
const DIR = process.env.ENTORNO_DIR || `${process.env.TMPDIR || '/tmp'}/eq-entorno-instructivo`;
const SITIO = `http://localhost:${process.env.PORT || 8090}`;
const NOMBRE = 'Instructivo-socios-Equipo-Inmobiliario';
const soloPdf = process.argv.includes('--solo-pdf');
const entorno = (accion) => execFileSync('bash', [path.join(REPO, 'scripts/entorno/levantar.sh'), ...(accion ? [accion] : [])], { cwd: REPO, stdio: 'inherit', env: { ...process.env, ENTORNO_DIR: DIR } });

if (!soloPdf) {
	const { sembrar, capturar } = await import('./capturas.mjs');
	rmSync(CAPTURAS, { recursive: true, force: true });
	try {
		entorno();
		await sembrar();
		entorno('publicar'); // la casa del ejemplo, en el sitio
		const { avisos } = await capturar({ dir: DIR, sitio: SITIO, carpeta: CAPTURAS });
		if (avisos.length) console.warn(`Avisos de las capturas:\n${avisos.join('\n')}`);
	} finally {
		entorno('apagar');
	}
}

// El HTML con la cuenta y la fecha puestas, junto al original (las rutas relativas siguen sirviendo).
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const hoy = new Date();
const llenar = { FECHA: `${MESES[hoy.getMonth()]} de ${hoy.getFullYear()}` };
for (const [k, clave] of [['banco', 'BANCO'], ['tipo', 'TIPO'], ['numero', 'NUMERO'], ['titular', 'TITULAR']]) {
	const v = String(CUENTA_EQUIPO[k] || '').trim();
	llenar[`CUENTA_${clave}`] = v; // vacío: queda la línea en blanco para escribirlo
	llenar[`CLASE_${clave}`] = v ? '' : 'vacio';
}
const html = readFileSync(path.join(AQUI, 'instructivo.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in llenar ? llenar[k] : m));
const armado = path.join(AQUI, '.armado.html');
writeFileSync(armado, html);

mkdirSync(SALIDA, { recursive: true });
for (const f of readdirSync(SALIDA)) if (/^pagina-\d+\.png$/.test(f)) rmSync(path.join(SALIDA, f));
const navegador = await chromium.launch();
try {
	const p = await navegador.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 });
	await p.goto(pathToFileURL(armado).href, { waitUntil: 'load' });
	await p.evaluate(() => document.fonts.ready);
	// Números de página y el índice (la página donde empieza cada sección).
	const revision = await p.evaluate(() => {
		const paginas = [...document.querySelectorAll('.pagina')];
		paginas.forEach((pg, i) => { const n = pg.querySelector('.np'); if (n) n.textContent = String(i + 1); });
		document.querySelectorAll('[data-pag]').forEach((x) => {
			const i = paginas.findIndex((pg) => pg.dataset.seccion === x.dataset.pag);
			x.textContent = i >= 0 ? String(i + 1) : '?';
		});
		// Lo que se sale de su página o de su caja (texto cortado) y las imágenes que no cargaron.
		const problemas = [];
		paginas.forEach((pg, i) => {
			const limite = pg.getBoundingClientRect().bottom - 48;
			for (const el of pg.querySelectorAll('*')) {
				if (el.closest('.pie') || el.closest('.portada')) continue;
				const r = el.getBoundingClientRect();
				const derecha = pg.getBoundingClientRect().right - 56;
				if (r.width && r.right > derecha + 1 && !el.closest('.recorte')) { problemas.push(`p. ${i + 1}: se sale a la derecha «${(el.textContent || el.getAttribute('alt') || el.className).trim().slice(0, 50)}»`); break; }
				if (r.height && r.bottom > limite + 1 && !el.closest('.recorte')) { problemas.push(`p. ${i + 1}: se sale abajo «${(el.textContent || el.getAttribute('alt') || el.className).trim().slice(0, 50)}»`); break; }
			}
			for (const img of pg.querySelectorAll('img')) if (!img.naturalWidth) problemas.push(`p. ${i + 1}: no cargó ${img.getAttribute('src')}`);
			for (const el of pg.querySelectorAll('p, li, h2, h3, span, b, dd')) if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'hidden') problemas.push(`p. ${i + 1}: cortado «${el.textContent.trim().slice(0, 40)}»`);
		});
		return { total: paginas.length, problemas };
	});
	const pdf = path.join(SALIDA, `${NOMBRE}.pdf`);
	await p.pdf({ path: pdf, format: 'Letter', printBackground: true, preferCSSPageSize: true });
	// Una imagen por página, para mirarlas.
	const secciones = await p.$$('.pagina');
	for (const [i, s] of secciones.entries()) await s.screenshot({ path: path.join(SALIDA, `pagina-${String(i + 1).padStart(2, '0')}.png`) });
	console.log(`Listo: ${pdf} · ${revision.total} páginas`);
	if (revision.problemas.length) console.warn(`Revisar:\n${revision.problemas.join('\n')}`);
} finally {
	await navegador.close();
	rmSync(armado, { force: true });
}
