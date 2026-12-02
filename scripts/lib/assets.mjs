// Empaqueta el CSS y el JS públicos en un archivo cada uno: quita el CSS que
// ninguna página usa, minifica y les pone un hash para cachearlos un año.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { PurgeCSS } from 'purgecss';
import { transform, build } from 'esbuild';

const CSS_FILES = [
	'css/tema.css',
	'fonts/work-sans/work-sans.css',
	'fonts/icomoon/style.css',
	'css/tiny-slider.css',
	'css/aos.css',
	'css/style.css',
	'css/calendario.css',
	'css/site.css',
	'css/vip.css',
	'css/botones.css',
	'css/hilo.css'
];

// El orden importa: custom.js usa tns() y AOS; site.js va al final.
const JS_FILES = [
	'js/bootstrap.bundle.min.js',
	'js/tiny-slider.js',
	'js/aos.js',
	'js/navbar.js',
	'js/custom.js',
	'js/site.js'
];

// Calculadora de renta: paquete aparte, solo en las fichas en venta y en /calculadora-de-renta/.
const RENTA_FILES = ['js/calc-renta.js', 'js/calc-renta-ui.js'];

// Renta vacacional: calendario y cotización de la ficha (solo en propiedades por noches).
const VAC_FILES = ['js/calc-vacacional.js', 'js/vacacional.js', 'js/reserva-chat.js'];

// Clases que solo aparecen al ejecutar JavaScript (sliders, menú móvil, animaciones…).
const SAFELIST = {
	standard: [/^tns-/, /^aos-/, /^offcanvas-menu$/, /^active$/, /^show$/, /^collapse/, /^collapsing$/, /^collapsed$/,
		/^arrow-collapse$/, /^site-nav-wrap$/, /^copied$/, /^fade$/, /^is-wide$/, /^text-(success|danger)$/,
		/^sticky/, /^dropdown/, /^has-children$/, /^icofont-close$/, /^is-invalid$/, /^invalid-feedback$/, /^d-block$/, /^eq-aviso-breve$/, /^eq-compartir/, /^btn-success$/, /^sin-barra-ficha$/,
		/^btn-(link|sm|outline-primary)$/, /^p-0$/, /^align-baseline$/, /^ms-2$/, // botones que arman js/site.js y js/reserva-chat.js
		/^bs-sug/, /^icon-(map-marker|home|globe|close|bed|bath|car)$/, // sugerencias y filtros puestos del buscador (js/site.js)
		/^renta-d-/, // calc-renta-ui.js arma estas clases con «renta-d-» + tipo de fila
		/^vac-/, // js/vacacional.js arma el calendario y el desglose
		/^pq-/, /^con-atras$/, /^icon-(thumbs-o-up|thumbs-o-down|whatsapp)$/, // «Preguntas»: la respuesta y sus botones los arma js/site.js
		/^hilo-/, /^icon-(calendar-plus-o|check-circle|money|ban|lock|reply|exclamation-circle|camera|info-circle)$/], // el hilo del chat (admin/js/hilo.js) arma sus piezas y sus íconos
	deep: [/^tns-/, /^site-mobile-menu/, /^site-nav-wrap/, /^vip-lightbox/],
	greedy: [/data-aos/, /aos-animate/, /tns/],
	variables: [/.*/]
};

// Los formatos de admin/js/formato.js que usa js/site.js, como window.EQFormato: la misma regla que el panel y
// el generador (correo válido, precio de una propiedad, US$ para comparar precios), sin una segunda copia.
export const FORMATO_NAVEGADOR = ['correoValido', 'sugerenciaCorreo', 'telefonoValido', 'unirTelefono', 'montoPrecio', 'dineroCorto', 'enUSD', 'miles', 'rangoDias', 'diaLargo', 'diaDeChat', 'horaChat'];
// Un módulo del panel como variable global del navegador (`globalName`), con solo lo que se exporta aquí.
async function paraElNavegador(root, modulo, nombres, globalName) {
	const r = await build({
		stdin: { contents: `export { ${nombres.join(', ')} } from '${modulo}';`, resolveDir: root, loader: 'js' },
		bundle: true, format: 'iife', globalName, write: false, target: 'es2017', logLevel: 'silent'
	});
	return r.outputFiles[0].text;
}
const formatoParaElNavegador = (root) => paraElNavegador(root, './admin/js/formato.js', FORMATO_NAVEGADOR, 'EQFormato');
// El buscador de los listados (admin/js/buscador.js: estado, dirección, qué casas pasan, sugerencias de lugar) como
// window.EQBuscador: la misma pieza que prueba scripts/test-buscador.mjs.
const buscadorParaElNavegador = (root) => paraElNavegador(root, './admin/js/buscador.js',
	['vacio', 'numero', 'areaDeTipo', 'cambiarMoneda', 'pasa', 'conCambio', 'contar', 'hayLugar', 'zonasDe', 'lugarNombre', 'lugarCorto', 'sugerir', 'activos', 'estadoDeUrl', 'urlDeEstado', 'pideOtraPagina', 'conFiltros'], 'EQBuscador');
// La foto del comprobante que el huésped adjunta en el chat sale como las del panel (girada, reducida, WebP):
// admin/js/imagen.js como window.EQImagen, solo en el paquete de renta vacacional (js/reserva-chat.js).
const imagenParaElNavegador = (root) => paraElNavegador(root, './admin/js/imagen.js', ['procesarImagen'], 'EQImagen');
// El hilo de la conversación (admin/js/hilo.js) como window.EQHilo: la misma pieza que Mensajes del panel, solo en el
// paquete de renta vacacional (la página «Tu reserva»).
const hiloParaElNavegador = (root) => paraElNavegador(root, './admin/js/hilo.js', ['armarHilo', 'pintarHilo', 'tarjetaComprobante', 'pasosEnLinea', 'fotoDe', 'carpetaFotos', 'FOTOS_POR_CHAT'], 'EQHilo');

// Íconos (icomoon) del sitio: los códigos que pide el CSS ya depurado (`content: "\e900"`), de U+E000 a U+F8FF.
export const codigosEnCss = (css) => [...new Set([...css.matchAll(/content\s*:\s*["']\\([0-9a-f]{4,5})/gi)]
	.map((m) => parseInt(m[1], 16)).filter((c) => c >= 0xe000 && c <= 0xf8ff))];

// «U+e900-e903,U+f00c»: los códigos en rangos seguidos.
function rangos(codigos) {
	const out = [];
	for (const c of [...codigos].sort((a, b) => a - b)) {
		const ult = out[out.length - 1];
		if (ult && c === ult[1] + 1) ult[1] = c; else out.push([c, c]);
	}
	return out.map(([a, b]) => `U+${a.toString(16)}${b > a ? `-${b.toString(16)}` : ''}`).join(',');
}

// El sitio baja solo la fuente con sus íconos (fonts/icomoon/fonts/icomoon-sitio.woff2, ~10 KB, la arma
// scripts/fuente-iconos.mjs). Si el CSS pide uno que no está, ese código sale de la fuente completa (unicode-range:
// el navegador la baja solo si la página lo usa) y el build avisa para regenerar.
async function fuenteIconos(root, css) {
	const dir = path.join(root, 'fonts/icomoon');
	const { sitio, completa } = JSON.parse(await readFile(path.join(dir, 'sitio.json'), 'utf8'));
	const enSitio = new Set(sitio.map((h) => parseInt(h, 16)));
	const enCompleta = new Set(completa.map((h) => parseInt(h, 16)));
	const faltan = codigosEnCss(css).filter((c) => enCompleta.has(c) && !enSitio.has(c));
	if (faltan.length) console.warn(`⚠ ${faltan.length} íconos fuera de la fuente del sitio (${rangos(faltan)}): se bajan de la completa. Regenera con node scripts/fuente-iconos.mjs`);
	// Las fuentes se guardan un año (netlify.toml → /fonts/*): la versión en la URL cambia con el archivo.
	const v = async (f) => hash(await readFile(path.join(dir, 'fonts', f)));
	const caras = `@font-face{font-family:icomoon;src:url(/fonts/icomoon/fonts/icomoon-sitio.woff2?v=${await v('icomoon-sitio.woff2')}) format("woff2");unicode-range:${rangos(enSitio)};font-weight:normal;font-style:normal;font-display:swap}`
		+ (faltan.length ? `@font-face{font-family:icomoon;src:url(/fonts/icomoon/fonts/icomoon.woff2?v=${await v('icomoon.woff2')}) format("woff2");unicode-range:${rangos(faltan)};font-weight:normal;font-style:normal;font-display:swap}` : '');
	const sinCara = css.replace(/@font-face\s*{[^}]*font-family:\s*['"]?icomoon['"]?;[^}]*}/, caras);
	if (sinCara === css) throw new Error('assets.mjs: no se encontró la @font-face de icomoon en fonts/icomoon/style.css');
	return sinCara;
}

function hash(text) {
	return createHash('sha256').update(text).digest('hex').slice(0, 10);
}

// Las rutas relativas de las fuentes (url('fonts/x.woff')) pasan a absolutas,
// y se agrega font-display: swap para que el texto se vea mientras cargan.
function absolutizeUrls(css, file) {
	const dir = '/' + path.posix.dirname(file);
	return css
		.replace(/url\((['"]?)(?!data:|https?:|\/)([^'")]+)\1\)/g, (_, q, rel) => `url(${q}${path.posix.normalize(`${dir}/${rel}`)}${q})`)
		.replace(/@font-face\s*{/g, '@font-face{font-display:swap;');
}

async function listHtml(dir) {
	const out = [];
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name !== 'admin') out.push(...(await listHtml(full)));
		} else if (entry.name.endsWith('.html')) {
			out.push(full);
		}
	}
	return out;
}

export async function buildAssets({ root, dist }) {
	const css = (await Promise.all(CSS_FILES.map(async (f) => absolutizeUrls(await readFile(path.join(root, f), 'utf8'), f)))).join('\n');
	const htmlFiles = await listHtml(dist);
	const [purged] = await new PurgeCSS().purge({
		content: [...htmlFiles, ...[...JS_FILES, ...RENTA_FILES, ...VAC_FILES].filter((f) => !f.includes('bootstrap')).map((f) => path.join(root, f))],
		css: [{ raw: css }],
		safelist: SAFELIST,
		// Las animaciones que ninguna regla que queda usa (spinners y barras de Bootstrap) se quitan.
		keyframes: true,
		fontFace: false
	});
	const minCss = (await transform(await fuenteIconos(root, purged.css), { loader: 'css', minify: true })).code;

	const js = [await formatoParaElNavegador(root), await buscadorParaElNavegador(root), ...(await Promise.all(JS_FILES.map((f) => readFile(path.join(root, f), 'utf8'))))].join(';\n');
	const minJs = (await transform(js, { loader: 'js', minify: true, target: 'es2017' })).code;

	const rentaJs = (await Promise.all(RENTA_FILES.map((f) => readFile(path.join(root, f), 'utf8')))).join(';\n');
	const minRenta = (await transform(rentaJs, { loader: 'js', minify: true, target: 'es2017' })).code;

	const vacJs = [await imagenParaElNavegador(root), await hiloParaElNavegador(root), ...(await Promise.all(VAC_FILES.map((f) => readFile(path.join(root, f), 'utf8'))))].join(';\n');
	const minVac = (await transform(vacJs, { loader: 'js', minify: true, target: 'es2017' })).code;

	const version = hash(minCss + minJs + minRenta + minVac);
	const outDir = path.join(dist, 'assets', version);
	await mkdir(outDir, { recursive: true });
	await writeFile(path.join(outDir, 'site.css'), minCss);
	await writeFile(path.join(outDir, 'site.js'), minJs);
	await writeFile(path.join(outDir, 'renta.js'), minRenta);
	await writeFile(path.join(outDir, 'vacacional.js'), minVac);

	const cssUrl = `/assets/${version}/site.css`;
	const jsUrl = `/assets/${version}/site.js`;
	const rentaUrl = `/assets/${version}/renta.js`;
	const vacUrl = `/assets/${version}/vacacional.js`;
	for (const file of htmlFiles) {
		const html = await readFile(file, 'utf8');
		await writeFile(file, html.replaceAll('__CSS_BUNDLE__', cssUrl).replaceAll('__JS_BUNDLE__', jsUrl).replaceAll('__RENTA_BUNDLE__', rentaUrl).replaceAll('__VAC_BUNDLE__', vacUrl));
	}
	return {
		cssKb: Math.round(Buffer.byteLength(minCss) / 1024),
		cssOriginalKb: Math.round(Buffer.byteLength(css) / 1024),
		jsKb: Math.round(Buffer.byteLength(minJs) / 1024),
		jsOriginalKb: Math.round(Buffer.byteLength(js) / 1024),
		rentaKb: Math.round(Buffer.byteLength(minRenta) / 1024),
		vacKb: Math.round(Buffer.byteLength(minVac) / 1024)
	};
}
