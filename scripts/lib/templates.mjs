// Plantillas HTML del sitio público. Cada función devuelve un string.
import {
	esc, formatPrice, TIPOS, ESTADOS, plural, lugarDe, truncate, markdown, stripMarkdown, resumenSeo,
	videoEmbedUrl, mapEmbedUrl, whatsappLink, cifra, departamentoDe
} from './util.mjs';
import { buscar, paginaDeZona, zonasHermanas, padres, nombreTipo } from './landings.mjs';
import { TEXTOS, RUTAS, TIPOS_EN, ESTADOS_EN, M2_A_FT2, M2_A_V2, fmt, textosCliente } from './i18n.mjs';
import { cssTema, colorTema } from '../../admin/js/tema-def.js';
import { estadoDe, precioVisible, esDePrueba, amenidadComun, AMENIDADES_COMUNES, CONDICIONES, condicionTexto, condicionDe, entregaDe } from '../../admin/js/estados.js';
import { lugarBuscador, lugaresPublicados, residencialesPublicados } from '../../admin/js/lugares.js';
import { puntosConIcono } from '../../admin/js/puntos.js';
import { textoCancelacion } from '../../admin/js/cancelacion.js';
import { destacadas } from '../../admin/js/preguntas.js';
import { CODIGOS_PAIS, enUSD, piesCuadrados, slugify, TIPO_CAMBIO, dinero } from '../../admin/js/formato.js';
import { autoSeoTitle as autoSeoTitleBase, autoSeoDescripcion, huespedesDe, recortar, TITULO_MAX, direccionEsLugar } from '../../admin/js/seo-auto.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fotoCdn, pasaPorCdn } from './foto-cdn.mjs';

// Motor de la calculadora de renta (script clásico js/calc-renta.js): el mismo que usa el navegador.
const EQRenta = (() => {
	const sandbox = { module: { exports: {} }, Intl };
	vm.runInNewContext(readFileSync(new URL('../../js/calc-renta.js', import.meta.url), 'utf8'), sandbox);
	return sandbox.module.exports;
})();

// Idioma: ctx.lang ('es' por defecto); las propiedades traducidas llevan p._lang = 'en'.
const tr = (ctx) => TEXTOS[(ctx && ctx.lang) || 'es'];
// Ícono decorativo (el texto de al lado ya dice lo mismo). `fin` = va después del texto (flechas).
const ic = (nombre, fin = false) => `<span class="icon-${nombre} eq-ic${fin ? ' eq-ic-fin' : ''}" aria-hidden="true"></span>`;
// Flechas de carrusel (regla «Botones de carrusel»): solo el chevrón fino, sin texto;
// el nombre para lectores de pantalla va en aria-label. tiny-slider toma el 1.º y 2.º hijo.
const chevron = (d) => `<svg class="eq-flecha-ic" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FLECHA_PREV = 'M14.5 5.5 8 12l6.5 6.5';
const FLECHA_NEXT = 'M9.5 5.5 16 12l-6.5 6.5';
// Teléfono del sitio como enlace tel: (vacío si no hay).
const telLink = (ctx) => { const n = String(ctx.site.contacto.telefono || '').replace(/[^\d+]/g, ''); return n ? `tel:${n}` : ''; };
const flechasCarrusel = (id, t, extra = '') => `<div id="${id}" class="eq-flechas" role="group" aria-label="${esc(t.navCarrusel)}"${extra}>
	<button type="button" class="eq-flecha eq-flecha-prev" data-controls="prev" aria-label="${esc(t.anterior)}">${chevron(FLECHA_PREV)}</button>
	<button type="button" class="eq-flecha eq-flecha-next" data-controls="next" aria-label="${esc(t.siguiente)}">${chevron(FLECHA_NEXT)}</button>
</div>`;
const rt = (ctx) => RUTAS[(ctx && ctx.lang) || 'es'];
// Enlaces según lo que existe (scripts/lib/landings.mjs crearEnlaces): un listado vacío no se enlaza y un enlace
// del contenido a un listado que no existe va a su padre. Sin plan (pruebas sueltas), todo queda igual.
const visible = (ctx, href) => !ctx.enlaces || ctx.enlaces.visible(href);
const md = (ctx, texto, nivel = 2) => markdown(texto, ctx.enlaces ? ctx.enlaces.resolver : null, nivel);
const lng = (p) => p._lang || 'es';
const price = (p) => formatPrice(precioVisible(p), p.moneda, p.operacion, lng(p));

// Precio rebajado: el último cambio de precio (misma moneda) fue una baja hace 60 días o menos.
// Sale del historial de precio que guarda el panel. Devuelve el precio anterior o 0.
const DIAS_REBAJA = 60;
export function precioAnterior(p, hoy = Date.now()) {
	if (!p || !Number(p.precio) || p.operacion === 'vacacional' || (p.estado && p.estado !== 'disponible')) return 0;
	if (!precioVisible(p)) return 0;
	const h = (p.historialPrecio || []).filter((x) => x && Number(x.precio));
	if (h.length < 2) return 0;
	const ultimo = h[h.length - 1];
	const previo = h[h.length - 2];
	if (Number(ultimo.precio) !== Number(p.precio) || (ultimo.moneda || 'USD') !== (p.moneda || 'USD') || (previo.moneda || 'USD') !== (p.moneda || 'USD')) return 0;
	if (Number(previo.precio) <= Number(p.precio)) return 0;
	const f = Date.parse(ultimo.fecha);
	if (!f || hoy - f > DIAS_REBAJA * 864e5) return 0;
	return Number(previo.precio);
}
const precioAntes = (p) => {
	const a = precioAnterior(p);
	return a ? `<s class="precio-antes"><em class="visually-hidden">${TEXTOS[lng(p)].antes}: </em>${esc(formatPrice(a, p.moneda, p.operacion, lng(p)))}</s>` : '';
};
// Etiqueta de la operación: «En venta», «En renta» o «Renta vacacional».
// Casas por noche: la dirección y el mapa exactos no se publican (solo la zona); se dan al confirmar la reserva.
const porNoche = (p) => p.operacion === 'vacacional';
// Ancla del cuadro de reserva de la ficha vacacional.
const RESERVA = '#vac-titulo';
const enOperacion = (p, t) => (p.operacion === 'vacacional' ? t.enVacacional : p.operacion === 'renta' ? t.enRenta : t.enVenta);
const opNombre = (p, t) => (p.operacion === 'vacacional' ? t.vacacional : p.operacion === 'renta' ? t.renta : t.venta);
const tipoLabel = (p) => (lng(p) === 'en' ? TIPOS_EN[p.tipo] : TIPOS[p.tipo]) || p.tipo;
const estadoLabel = (p) => (lng(p) === 'en' ? ESTADOS_EN[p.estado] : ESTADOS[p.estado]) || p.estado;
// Superficie: m² en español; pies cuadrados (con m²) en inglés.
const area = (m2, lang) => (lang === 'en'
	? `${piesCuadrados(m2)} (${cifra(m2)} m²)`
	: `${cifra(m2)} m²`);
// Terreno: en Guatemala se habla en varas cuadradas (v²); en inglés, pies cuadrados.
const areaTerreno = (m2, lang) => (lang === 'en' ? area(m2, lang) : `${cifra(Math.round(m2 * M2_A_V2))} v² (${cifra(m2)} m²)`);

export function propertyUrl(p) {
	const r = RUTAS[lng(p)];
	return `${p.vip ? r.fichaVip : r.ficha}${p.slug}/`;
}

function absUrl(ctx, path) {
	if (!path) return '';
	if (/^https?:\/\//.test(path)) return path;
	return ctx.siteUrl.replace(/\/$/, '') + (path.startsWith('/') ? path : `/${path}`);
}

function firstPhoto(p) {
	return (p.fotos && p.fotos[0] && p.fotos[0].url) || '/images/hero_bg_1.webp';
}

// Ancho en pantalla de una tarjeta de propiedad y de cada foto de la galería de la ficha
// (css/site.css: .ficha-galeria-N). En celular la galería es un carrusel a todo el ancho.
const SIZES_TARJETA = '(max-width: 767px) 100vw, (max-width: 991px) 50vw, 33vw';
function sizesGaleria(n, i) {
	const [principal, resto] = n <= 1 ? [100] : n <= 3 ? [67, 33] : [50, 25];
	return `(max-width: 767px) 100vw, ${i ? resto : principal}vw`;
}

// Lo escrito a mano se respeta. «Título – foto N» lo guardaba el panel solo (hasta nov. 2026): se arma de nuevo con el
// título y el orden de hoy, así una casa vieja no queda con el nombre o el número de antes.
const ALT_AUTOMATICO = / – (foto|photo) \d+$/;
export function photoAlt(p, i = 0) {
	const alt = p.fotos?.[i]?.alt;
	return (alt && !ALT_AUTOMATICO.test(alt) && alt) || `${p.titulo} – ${lng(p) === 'en' ? 'photo' : 'foto'} ${i + 1}`;
}

// Fondo con variante liviana para celulares cuando existe (/images/x-800.webp).
function bgStyle(ctx, url) {
	const mobile = ctx.mobileVariant(url);
	return `--bg:url('${esc(url)}')${mobile ? `;--bg-m:url('${esc(mobile)}')` : ''}`;
}

// CDN de imágenes de Netlify (netlify.toml → [images]): sirve una foto a otro ancho o formato (`/.netlify/images?url=…&w=…`).
// Pasan por él las fotos de Firebase Storage (permitidas en `remote_images`) y las del propio sitio (/images/…).
// Fuera de Netlify no existe: `npm run serve` redirige cada pedido a la foto original (scripts/serve.mjs).
export { fotoCdn } from './foto-cdn.mjs';

// Foto a un ancho menor; null si la foto no pasa por el CDN (se usa la original).
export function fotoAncho(url, w) {
	return pasaPorCdn(url) ? fotoCdn(url, w) : null;
}

// Versiones reducidas de una foto; vacío si la foto no pasa por el CDN.
function fotoSrcset(url, anchos = [480, 800, 1200]) {
	return anchos.map((w) => [fotoAncho(url, w), w]).filter(([u]) => u).map(([u, w]) => `${u} ${w}w`).join(', ');
}

// La única pieza que escribe una foto del sitio (tarjetas, galería de la ficha, VIP, blog): la original en `src`
// (respaldo), las versiones del CDN en `srcset` con el ancho que ocupa en pantalla (`sizes`), y width/height del
// ancho mayor pedido con la proporción en que se muestra (así no salta la página al cargar).
export function imgFoto(url, { alt = '', sizes, anchos = [480, 800, 1200], aspecto = [4, 3], lazy = true, prioridad = false, clase = '' } = {}) {
	const set = sizes ? fotoSrcset(url, anchos) : '';
	const ancho = Math.max(...anchos);
	return `<img src="${esc(url)}" alt="${esc(alt)}"${clase ? ` class="${clase}"` : ''}${set ? ` srcset="${esc(set)}" sizes="${sizes}"` : ''}`
		+ `${prioridad ? ' fetchpriority="high"' : lazy ? ' loading="lazy"' : ''} width="${ancho}" height="${Math.round((ancho * aspecto[1]) / aspecto[0])}">`;
}

// Imagen al compartir (og:image, twitter:image): la foto recortada por el CDN a 1200×630 en JPG, el tamaño y formato
// que piden Facebook, WhatsApp y X (una .webp de 1920 px a veces no sale). Si la foto no pasa por el CDN, la original
// sin medidas (no se conocen).
const OG = [1200, 630];
function ogImagen(ctx, foto) {
	return pasaPorCdn(foto)
		? { url: absUrl(ctx, fotoCdn(foto, OG[0], `&h=${OG[1]}&fit=cover&fm=jpg`)), ancho: OG[0], alto: OG[1] }
		: { url: absUrl(ctx, foto) };
}

// `sizes`: la imagen es un <img> con srcset y la precarga tiene que pedir la misma versión.
// `media`: solo en esa pantalla (la portada que la computadora no muestra).
function preloadTags(ctx, url, sizes, media = '') {
	if (!url) return '';
	const set = sizes && fotoSrcset(url);
	if (set) return `<link rel="preload" as="image" href="${esc(url)}" imagesrcset="${esc(set)}" imagesizes="${sizes}" fetchpriority="high">`;
	const mobile = ctx.mobileVariant(url);
	if (media) return `<link rel="preload" as="image" href="${esc(mobile || url)}" media="${media}" fetchpriority="high">`;
	if (!mobile) return `<link rel="preload" as="image" href="${esc(url)}" fetchpriority="high">`;
	return `<link rel="preload" as="image" href="${esc(mobile)}" media="(max-width: 800px)" fetchpriority="high">
	<link rel="preload" as="image" href="${esc(url)}" media="(min-width: 801px)" fetchpriority="high">`;
}

function jsonLd(data) {
	return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

function breadcrumbLd(ctx, items) {
	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: items.map((it, i) => ({
			'@type': 'ListItem', position: i + 1, name: it.name, item: absUrl(ctx, it.url)
		}))
	};
}

function trackingHead(site) {
	const { gtmId, pixelId, ga4Id, adsId } = site.tracking || {};
	let out = '';
	// Google Analytics 4 y Google Ads comparten la misma etiqueta (gtag.js).
	const gtagIds = [ga4Id, adsId].filter(Boolean);
	if (gtagIds.length) {
		out += `<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(gtagIds[0])}"></script>\n`;
		out += `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${gtagIds.map((id) => `gtag('config',${JSON.stringify(id)}${/^AW-/.test(id) ? ',{allow_enhanced_conversions:true}' : ''});`).join('')}</script>\n`;
	}
	if (gtmId) {
		out += `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(gtmId)});</script>\n`;
	}
	if (pixelId) {
		out += `<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/es_LA/fbevents.js');fbq('init',${JSON.stringify(pixelId)});fbq('track','PageView');</script>\n`;
	}
	return out;
}

function trackingBody(site) {
	const { gtmId, pixelId } = site.tracking || {};
	let out = '';
	if (gtmId) out += `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${esc(gtmId)}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>\n`;
	if (pixelId) out += `<noscript><img height="1" width="1" style="display:none" alt="" src="https://www.facebook.com/tr?id=${esc(pixelId)}&ev=PageView&noscript=1"></noscript>\n`;
	return out;
}

// Work Sans va en el CSS del sitio (fonts/work-sans/work-sans.css): se precarga la de latín, la que usa todo el texto.
// La misma URL que en ese CSS (si no, el navegador la baja dos veces); `crossorigin` lo exige la precarga de fuentes.
export const FUENTE_PRECARGA = '/fonts/work-sans/work-sans-v24-latin.woff2';

function head(ctx, page) {
	const site = ctx.site;
	// Google corta los títulos de más de ~60 caracteres: si sobra, se quita el nombre de la marca del final.
	let title = page.title || site.seo.titulo;
	while (title.length > 60 && title.includes(' | ')) title = title.slice(0, title.lastIndexOf(' | '));
	const description = truncate(page.description || site.seo.descripcion, 160);
	const og = ogImagen(ctx, page.image || site.seo.imagen);
	const url = absUrl(ctx, page.path);
	const seo = site.seo || {};
	const noindex = page.noindex || ctx.noindex;
	return `<!doctype html>
<html lang="${tr(ctx).htmlLang}">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>${esc(title)}</title>
	<meta name="description" content="${esc(description)}">
	${site.seo.keywords ? `<meta name="keywords" content="${esc(site.seo.keywords)}">` : ''}
	<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
	${seo.googleVerification ? `<meta name="google-site-verification" content="${esc(seo.googleVerification)}">` : ''}
	${seo.bingVerification ? `<meta name="msvalidate.01" content="${esc(seo.bingVerification)}">` : ''}
	<link rel="canonical" href="${esc(url)}">
	<link rel="icon" href="${esc(site.general.favicon || '/favicon.png')}">
	<link rel="apple-touch-icon" href="/apple-touch-icon.png">
	<meta property="og:locale" content="${tr(ctx).ogLocale}">
	${Object.entries(page.alternates || {}).map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${esc(absUrl(ctx, u))}">`).join('\n\t')}
	${page.alternates && page.alternates.es ? `<link rel="alternate" hreflang="x-default" href="${esc(absUrl(ctx, page.alternates.es))}">` : ''}
	<meta property="og:site_name" content="${esc(site.general.nombre)}">
	<meta property="og:type" content="${esc(page.ogType || 'website')}">
	<meta property="og:title" content="${esc(title)}">
	<meta property="og:description" content="${esc(description)}">
	<meta property="og:url" content="${esc(url)}">
	<meta property="og:image" content="${esc(og.url)}">
	${og.ancho ? `<meta property="og:image:type" content="image/jpeg">
	<meta property="og:image:width" content="${og.ancho}">
	<meta property="og:image:height" content="${og.alto}">` : ''}
	<meta property="og:image:alt" content="${esc(page.imageAlt || title)}">
	<meta name="twitter:card" content="summary_large_image">
	<meta name="twitter:title" content="${esc(title)}">
	<meta name="twitter:description" content="${esc(description)}">
	<meta name="twitter:image" content="${esc(og.url)}">
	<meta name="theme-color" content="${colorTema(site.tema, 'dark')}">
	${preloadTags(ctx, page.preloadImage, page.preloadSizes, page.preloadMedia)}
	<link rel="preload" as="font" type="font/woff2" href="${FUENTE_PRECARGA}" crossorigin>
	<link rel="stylesheet" href="__CSS_BUNDLE__">
	${page.noReferrer ? '<meta name="referrer" content="no-referrer">' : ''}
	${(page.extraCss || []).map((h) => `<link rel="stylesheet" href="${esc(h)}">`).join('\n\t')}
	${cssTema(site.tema) ? `<style id="eq-tema">${cssTema(site.tema)}</style>` : ''}
	${page.sinRastreo ? '' : trackingHead(site)}
	${(page.jsonLd || []).map(jsonLd).join('\n\t')}
	<script>window.EQ_CONFIG=${JSON.stringify({ ...ctx.publicConfig, t: textosCliente(ctx.lang || 'es') }).replace(/</g, '\\u003c')};</script>
</head>`;
}

function nav(ctx, active) {
	const site = ctx.site;
	const hasVip = visible(ctx, rt(ctx).vip) && ctx.properties.some((p) => p.vip);
	// El enlace de contacto se muestra como el botón de acción de la barra.
	const items = (site.navegacion || []).filter((it) => visible(ctx, it.enlace)).map((it) => {
		const cls = [it.enlace === active ? 'active' : '', /#conta/.test(it.enlace || '') ? 'nav-cta' : '', it.enlace === rt(ctx).inicio ? 'nav-home' : ''].filter(Boolean).join(' ');
		// Todos los enlaces del menú, solo con texto (Contacto se distingue por ser botón).
		return `<li${cls ? ` class="${cls}"` : ''}><a href="${esc(it.enlace)}"${it.enlace === active ? ' aria-current="page"' : ''}>${esc(it.texto)}</a></li>`;
	});
	const t = tr(ctx);
	const r = rt(ctx);
	const propActive = active && active.startsWith(r.propiedades) ? ' active' : '';
	// Submenú de Propiedades solo con dos opciones o más (Comprar, Rentar, Renta vacacional, VIP): con una sola,
	// «Propiedades» lleva directo al listado, que ya tiene filtros. «Ver todas» no va: repetía «Propiedades».
	const opciones = [...operaciones(ctx), ...(hasVip ? [`<a href="${r.vip}">${ic('diamond')}${t.propiedadesVip}</a>`] : [])];
	const propMenu = opciones.length > 1
		? `<li class="has-children${propActive}">
								<a href="${r.propiedades}">${t.propiedades}</a>
								<ul class="dropdown">
									${opciones.map((a) => `<li>${a}</li>`).join('')}
								</ul>
							</li>`
		: `<li${propActive ? ' class="active"' : ''}><a href="${r.propiedades}"${active === r.propiedades ? ' aria-current="page"' : ''}>${t.propiedades}</a></li>`;
	items.splice(Math.min(1, items.length), 0, propMenu);
	// Selector de idioma segmentado: el idioma actual queda marcado y el otro enlaza a la página equivalente.
	// Va fuera del menú para que en el celular se vea siempre junto a las tres rayas.
	let langSwitch = '';
	const cta = items.findIndex((it) => it.includes('nav-cta'));
	const ctaItem = cta >= 0 ? items.splice(cta, 1)[0] : '';
	if (ctx.altLang) {
		const otro = `<a href="${esc(ctx.altLang(active))}" hreflang="${ctx.lang === 'en' ? 'es' : 'en'}" lang="${ctx.lang === 'en' ? 'es' : 'en'}" aria-label="${t.otroIdiomaLabel}">${t.otroIdioma}</a>`;
		const actual = `<span aria-current="true">${ctx.lang === 'en' ? 'EN' : 'ES'}</span>`;
		langSwitch = `<div class="lang-switch">${ctx.lang === 'en' ? otro + actual : actual + otro}</div>`;
	}
	if (ctaItem) items.push(ctaItem);
	return `<div class="site-mobile-menu site-navbar-target">
		<div class="site-mobile-menu-header">
			<div class="site-mobile-menu-close">
				<span class="icofont-close js-menu-toggle"></span>
			</div>
		</div>
		<div class="site-mobile-menu-body"></div>
	</div>

	<nav class="site-nav" aria-label="${ctx.lang === 'en' ? 'Main' : 'Principal'}">
		${ctx.lang !== 'en' && ctx.altLang ? `<div class="aviso-idioma" hidden>${ic('globe')}<a href="${esc(ctx.altLang(active))}" hreflang="en" lang="en">View this site in English</a><button type="button" class="btn btn-ico" aria-label="${t.cerrarAviso}">${ic('close')}</button></div>` : ''}
		<div class="container">
			<div class="menu-bg-wrap">
				<a href="${rt(ctx).inicio}" class="logo nav-brand">${site.general.logoMenu
					? `<img class="nav-logo-img" src="${esc(site.general.logoMenu)}" alt="${esc(site.general.nombre)}" height="40">`
					: `<svg class="nav-mark" viewBox="0 0 110 110" aria-hidden="true"><g transform="translate(-49.847218,-93.347217)"><path class="nav-mark-aro" d="m 0,0 c -74.439,0 -135,-60.561 -135,-135 0,-74.439 60.561,-135 135,-135 74.439,0 135,60.561 135,135 C 135,-60.561 74.439,0 0,0 m 0,-280 c -79.953,0 -145,65.047 -145,145 0,79.953 65.047,145 145,145 79.953,0 145,-65.047 145,-145 0,-79.953 -65.047,-145 -145,-145" transform="matrix(0.35172414,0,0,-0.35172414,104.84722,100.86446)"/><path class="nav-mark-casa" d="m 0,0 -21.857,-0.254 c -1.469,-0.017 -2.65,-1.212 -2.65,-2.681 V -53.64 c 0,-4.451 -3.608,-8.058 -8.058,-8.058 h -50.297 l -0.017,50.26 c 0,4.977 -2.021,9.489 -5.281,12.75 -3.26,3.265 -7.766,5.28 -12.749,5.286 -9.953,-0.006 -18.023,-8.077 -18.023,-18.036 l 0.042,-50.26 h -50.266 c -4.454,0 -8.064,3.61 -8.064,8.064 V -2.94 c 0,1.468 -1.181,2.664 -2.65,2.68 L -201.913,0 c -9.213,0 -13.529,11.699 -6.776,17.963 l 100.777,93.524 c 3.958,3.672 10.085,3.672 14.048,0 l 37.125,-34.639 -0.018,5.054 c -0.012,3.486 2.81,6.318 6.296,6.318 h 19.618 c 3.487,0 6.306,-2.825 6.3,-6.306 L -24.585,46.768 6.908,17.963 C 13.667,11.699 9.22,0 0,0" transform="matrix(0.35239486,0,0,-0.35239486,140.40585,157.60516)"/></g></svg><span>${esc(site.general.nombre.replace(/\s*S\.A\.?$/i, ""))}</span>`}</a>
				<div class="site-navigation">
					<ul class="js-clone-nav d-none d-lg-flex site-menu">
						${items.join('\n\t\t\t\t\t\t')}
					</ul>
					${langSwitch}
					<a href="#" class="burger light site-menu-toggle js-menu-toggle d-inline-block d-lg-none" aria-label="${tr(ctx).abrirMenu}">
						<span></span>
					</a>
				</div>
			</div>
		</div>
	</nav>`;
}

// Nombre legal de la empresa: sale en el pie y en el copyright.
const EMPRESA = 'Equipo Inmobiliario S.A.';

function footer(ctx) {
	const site = ctx.site;
	const t = tr(ctx);
	const c = site.contacto || {};
	const r = site.redes || {};
	const todos = (site.footer.enlaces || []).map((l) => [l.enlace, l.texto]);
	if (ctx.posts.length) todos.push([rt(ctx).blog, t.blog]);
	ctx.pages.filter((p) => p.enFooter).forEach((p) => todos.push([p.url, p.titulo]));
	todos.push([rt(ctx).calculadora, t.rentaLink]);
	// Sin listados vacíos (Propiedades en renta sin casas, VIP sin propiedades) y un solo enlace por destino.
	const links = todos.filter(([url], i) => url && visible(ctx, url) && todos.findIndex(([u]) => u === url) === i);
	const boton = ([href, icono, nombre]) => href
		? `<a class="btn btn-outline-light btn-ico" href="${esc(href)}"${/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : ''} aria-label="${nombre}">${ic(icono)}</a>` : '';
	const botones = [
		[whatsappLink(c.whatsapp, site.whatsappFlotante && site.whatsappFlotante.mensaje), 'whatsapp', 'WhatsApp'],
		[c.telefono && `tel:${c.telefono.replace(/[^\d+]/g, '')}`, 'phone', t.llamar],
		[c.email && `mailto:${c.email}`, 'envelope-o', t.correoBtn],
		[r.instagram, 'instagram', 'Instagram'],
		[r.facebook, 'facebook', 'Facebook'],
		[r.linkedin, 'linkedin', 'LinkedIn'],
		[r.youtube, 'youtube-play', 'YouTube'],
		[r.tiktok, 'play', 'TikTok']
	].map(boton).join('');
	const datos = [c.direccion, c.horario].filter(Boolean).map(esc);
	return `<footer class="pie">
		<div class="container">
			<div class="pie-marca">
				<p class="pie-nombre">${EMPRESA}</p>
				${site.footer.texto ? `<p>${esc(site.footer.texto)}</p>` : ''}
			</div>
			<nav class="pie-enlaces" aria-label="${t.enlaces}">
				${links.map(([url, texto]) => `<a href="${esc(url)}">${esc(texto)}</a>`).join('')}
			</nav>
			<div class="pie-botones">${botones}</div>
			<p class="pie-legal">${datos.length ? `${datos.join(' · ')} · ` : ''}&copy; ${new Date().getFullYear()} ${EMPRESA}</p>
		</div>
	</footer>`;
}

// «reserva»: en la ficha de renta vacacional lleva al cuadro de reserva, para que toda consulta quede registrada.
function whatsappFloat(ctx, mensaje, reserva = false) {
	const site = ctx.site;
	if (!site.whatsappFlotante || !site.whatsappFlotante.visible) return '';
	if (reserva) return `<a href="${RESERVA}" class="wa-float" aria-label="${tr(ctx).vacReservar}"><span class="icon-whatsapp"></span></a>`;
	const wa = whatsappLink(site.contacto.whatsapp, mensaje || site.whatsappFlotante.mensaje);
	if (!wa) return '';
	return `<a href="${esc(wa)}" class="wa-float" target="_blank" rel="noopener" aria-label="${tr(ctx).escribenos}" data-track="Contact"><span class="icon-whatsapp"></span></a>`;
}

// «Preguntas» (diseño aprobado «Preguntas»): el «?» flotante encima del WhatsApp y su panel (hoja abajo en el celular,
// 400 px en la computadora), con el fondo, las esquinas y la sombra del aviso de compartir (.eq-compartir). Solo con
// alguna pregunta aprobada (ctx.preguntas, del build). Las 8 destacadas van en la página (en una casa por noche, lo de
// reservar primero); las respuestas las trae js/site.js de /feeds/preguntas-{es,en}.json al abrir. El campo «Escribe
// tu pregunta» solo con «Respuestas con IA» encendida (Contenido → Herramientas); sin él, la lista funciona igual.
const hayPreguntas = (ctx) => Boolean(ctx.preguntas && ctx.preguntas.lista.length);
const botonPreguntas = (ctx, cls) => `<button type="button" class="btn ${cls} btn-ico" data-preguntas aria-label="${tr(ctx).pqTitulo}" title="${tr(ctx).pqTitulo}">${ic('question')}</button>`;
const enlacePreguntas = (ctx) => (hayPreguntas(ctx) ? `<a class="pq-enlace" href="#preguntas" data-preguntas>${ic('question-circle')}${tr(ctx).pqTitulo}</a>` : '');
function preguntasPanel(ctx, noche = false) {
	if (!hayPreguntas(ctx)) return '';
	const t = tr(ctx);
	const P = ctx.preguntas;
	const filas = destacadas(P.lista, noche);
	const wa = whatsappLink(ctx.site.contacto.whatsapp, ctx.site.whatsappFlotante && ctx.site.whatsappFlotante.mensaje);
	const textos = { sirvio: t.pqSirvio, si: t.pqSi, no: t.pqNo, nada: t.pqNada, wa: wa || '' };
	return `${botonPreguntas(ctx, 'btn-primary pq-flot')}
	<dialog class="eq-compartir pq" aria-labelledby="pq-titulo" data-feed="/feeds/preguntas-${ctx.lang === 'en' ? 'en' : 'es'}.json"${P.ia ? ' data-ia' : ''} data-t="${esc(JSON.stringify(textos))}">
		<div class="pq-cab"><button type="button" class="btn btn-ico" data-pq-volver aria-label="${t.pqVolver}" title="${t.pqVolver}" hidden>${ic('chevron-left')}</button><div class="pq-cab-txt"><h2 id="pq-titulo">${t.pqTitulo}</h2>${P.ia ? `<p>${t.pqNota}</p>` : ''}</div><button type="button" class="btn btn-ico" data-pq-cerrar aria-label="${t.cerrar}" title="${t.cerrar}">${ic('close')}</button></div>
		<div class="pq-cuerpo"><div class="pq-lista">${filas.map((q) => `<button type="button" class="pq-fila" data-id="${esc(q.id)}"><span>${esc(q.p)}</span>${ic('chevron-right')}</button>`).join('')}${P.todas ? `<a class="pq-todas" href="${esc(P.todas)}">${t.pqTodas}</a>` : ''}</div><div class="pq-ver" hidden></div></div>
		${P.ia ? `<form class="pq-form"><input class="form-control" type="text" name="pregunta" minlength="3" maxlength="200" placeholder="${t.pqEscribe}" aria-label="${t.pqEscribe}" autocomplete="off" required><button class="btn btn-primary btn-ico" aria-label="${t.pqPreguntar}" title="${t.pqPreguntar}">${ic('paper-plane')}</button></form>` : ''}
	</dialog>`;
}

function scripts(extra = '') {
	return `<script src="__JS_BUNDLE__" defer></script>
	${extra}`;
}

function layout(ctx, page, body) {
	const bodyAttrs = page.bodyAttrs ? ` ${page.bodyAttrs}` : '';
	// La imagen de portada (LCP) se precarga aunque la página no la indique.
	if (!page.preloadImage) {
		const hero = /--bg:url\('([^']+)'\)/.exec(body);
		if (hero) page = { ...page, preloadImage: hero[1] };
	}
	return `${head(ctx, page)}
<body${bodyAttrs}>
	${page.sinRastreo ? '' : trackingBody(ctx.site)}
	${page.bare ? '' : nav(ctx, page.path)}
	<main>
	${body}
	</main>
	${page.bare ? '' : footer(ctx)}
	${page.sinFlotante ? '' : whatsappFloat(ctx, page.waMensaje, page.waReserva)}
	${page.sinPreguntas ? '' : preguntasPanel(ctx, page.preguntasNoche)}
	${scripts(page.extraJs)}
</body>
</html>
`;
}

// `sinH1`: el título de la página (h1) va en otra parte (el listado con buscador: en su barra); aquí solo se ve.
function pageHero(ctx, title, image, crumbs, { sinH1 = false } = {}) {
	return `<div class="hero page-inner overlay" style="${bgStyle(ctx, image)}">
		<div class="container">
			<div class="row justify-content-center align-items-center">
				<div class="col-lg-9 text-center mt-5">
					${sinH1 ? `<p class="heading" aria-hidden="true">${esc(title)}</p>` : `<h1 class="heading">${esc(title)}</h1>`}
					<nav aria-label="breadcrumb">
						<ol class="breadcrumb text-center justify-content-center">
							${crumbs.map((c, i) => i === crumbs.length - 1
								? `<li class="breadcrumb-item active text-white-50" aria-current="page">${esc(c.name)}</li>`
								: `<li class="breadcrumb-item"><a href="${esc(c.url)}">${i === 0 ? ic('home') : ''}${esc(c.name)}</a></li>`).join('')}
						</ol>
					</nav>
				</div>
			</div>
		</div>
	</div>`;
}

// Datos cortos de la tarjeta: "3 hab · 4 baños · 2 parq." (o el área si no hay habitaciones).
function specs(p) {
	const t = TEXTOS[lng(p)];
	const dato = (icono, valor, nombre) => (valor ? `<span class="prop-dato">${ic(icono)}${esc(valor)}<span class="visually-hidden"> ${esc(nombre)}</span></span>` : '');
	// El mismo orden e íconos que la fila de casa del panel (admin/js/ficha-casa.js `datosDe`).
	return dato('bed', p.habitaciones, t.fHabitaciones) + dato('bath', p.banos, t.fBanos) + dato('car', p.parqueos, t.fParqueos) + dato('users', vacacionalVisible(p) && datosVacacional(p).huespedesMax, t.vacHuespedes)
		// Construcción y terreno, los dos cuando existen (en una casa el terreno pesa tanto como lo construido).
		+ dato('construccion', p.m2Construccion && area(p.m2Construccion, lng(p)), t.fConstruccion) + dato('terreno', p.m2Terreno && areaTerreno(p.m2Terreno, lng(p)), t.fTerreno);
}

// Clases completas (el CSS se depura buscando estos nombres tal cual).
const CLASE_ESTADO = {
	proximamente: 'prop-badge-estado-proximamente',
	reservada: 'prop-badge-estado-reservada',
	vendida: 'prop-badge-estado-cerrada',
	rentada: 'prop-badge-estado-cerrada'
};

function estadoBadge(p) {
	const parts = [];
	if (p.vip) parts.push('<span class="prop-badge prop-badge-vip">VIP</span>');
	const t = TEXTOS[lng(p)];
	if (precioAnterior(p)) parts.push(`<span class="prop-badge prop-badge-rebaja">${t.precioRebajado}</span>`);
	parts.push(`<span class="prop-badge">${enOperacion(p, t)}</span>`);
	if (p.estado && p.estado !== 'disponible') parts.push(`<span class="prop-badge prop-badge-estado ${CLASE_ESTADO[p.estado] || ''}">${esc(estadoLabel(p))}</span>`);
	return `<div class="prop-badges">${parts.join('')}</div>`;
}

// Lo que filtra el buscador del listado (admin/js/buscador.js), además de lo de toda tarjeta: dónde está (con el
// municipio de la tabla, lugares.js `lugarBuscador`), baños, parqueos, m² de construcción y de terreno, las amenidades
// de la lista común (por su clave: «garita-de-seguridad», en los dos idiomas) y la condición. Solo lo que tiene valor:
// la casa sin ese dato no pasa el filtro, como sin el atributo.
export const claveAmenidad = (a) => slugify(amenidadComun(a));
function datosBuscador(p) {
	const l = lugarBuscador(p);
	const amenidades = [...new Set((p.amenidades || []).map(claveAmenidad).filter(Boolean))].join(' ');
	return [['departamento', l.departamento], ['ciudad', l.municipio], ['banos', p.banos], ['parqueos', p.parqueos], ['m2c', p.m2Construccion], ['m2t', p.m2Terreno],
		['amenidades', amenidades], ['condicion', condicionDe(p)]].filter(([, v]) => v);
}

export function propertyCard(p, { lazy = true, prioridad = false, unaFoto = false, buscador = false } = {}) {
	const url = propertyUrl(p);
	const data = [
		// Precio en US$ (formato.js `enUSD`, un solo tipo de cambio): así el orden y los filtros comparan Q con US$.
		['operacion', p.operacion], ['tipo', p.tipo], ['zona', p.zona], ['precio', Math.round(enUSD(precioVisible(p), p.moneda))],
		['habitaciones', p.habitaciones || 0], ['fecha', p.fechaOrden || 0],
		['texto', [p.titulo, p.zona, p.ciudad, porNoche(p) ? '' : p.direccion, tipoLabel(p)].filter(Boolean).join(' ').toLowerCase()],
		...(buscador ? datosBuscador(p) : []),
		...(vacacionalVisible(p) ? [['vac', JSON.stringify((({ bloqueos, huespedesMax, nochesMin, minimos, plan, limpieza }) => ({ id: p.id, bloqueos, huespedesMax, nochesMin, minimos, plan, limpieza, moneda: p.moneda || 'USD' }))(datosVacacional(p)))]] : [])
	].map(([k, v]) => `data-${k}="${esc(v ?? '')}"`).join(' ');
	const t = TEXTOS[lng(p)];
	// Hasta 8 fotos por tarjeta; solo la primera se descarga, el resto al primer gesto (js/site.js).
	// En la portada va una sola: ahí las flechas mueven el carrusel de tarjetas, no las fotos.
	const fotos = (p.fotos || []).filter((f) => f && f.url).slice(0, unaFoto ? 1 : 8);
	const varias = fotos.length > 1;
	return `<div class="property-item" ${data}>
								<div class="prop-fotos"${varias ? ` role="group" aria-label="${esc(`${t.galeriaFotos}: ${p.titulo}`)}"` : ''}>
									<a href="${url}" class="img" tabindex="-1" aria-hidden="true">
										${imgFoto(firstPhoto(p), { alt: photoAlt(p), clase: 'img-fluid', sizes: SIZES_TARJETA, anchos: [480, 800], lazy, prioridad })}
										${fotos.slice(1).map((f, i) => `<img data-src="${esc(fotoAncho(f.url, 800) || f.url)}" alt="${esc(photoAlt(p, i + 1))}" class="img-fluid" width="800" height="600">`).join('')}
									</a>
									${estadoBadge(p)}
									${varias ? `<button type="button" class="eq-flecha eq-flecha-sobre eq-flecha-prev" aria-label="${t.anteriorFoto}">${chevron(FLECHA_PREV)}</button>
									<button type="button" class="eq-flecha eq-flecha-sobre eq-flecha-next" aria-label="${t.siguienteFoto}">${chevron(FLECHA_NEXT)}</button>
									<span class="foto-contador" aria-hidden="true">1 / ${fotos.length}</span>` : ''}
								</div>
								<div class="property-content">
									<a href="${url}" class="prop-titulo stretched-link">${esc(p.titulo)}</a>
									<span class="prop-etiqueta">${esc([tipoLabel(p), p.zona || p.ciudad].filter(Boolean).join(' · '))}</span>
									<div class="prop-pie">
										<div class="price"><span>${esc(price(p))}</span>${precioAntes(p)}</div>
										<span class="prop-datos">${specs(p)}</span>
									</div>
								</div>
							</div>`;
}

export function leadForm({ origen, property = null, agentId = '', titulo = '', boton = '', dark = false, visita = false, corto = false, lang = 'es', mensaje = '', icono = 'paper-plane' }) {
	const t = TEXTOS[lang];
	const pid = property ? property.id : '';
	const ptitle = property ? property.titulo : '';
	const msg = mensaje === false ? '' : mensaje || (property ? fmt(t.msgInteres, { titulo: property.titulo }) : '');
	// Una casa por noche no lleva asesor: su solicitud la atienden el administrador y su dueño (las reglas lo exigen).
	const asesor = property && property.operacion === 'vacacional' ? '' : agentId;
	return `<form class="lead-form${dark ? ' lead-form-dark' : ''}" data-origen="${esc(origen)}" data-property-id="${esc(pid)}" data-property-titulo="${esc(ptitle)}" data-agent-id="${esc(asesor)}" data-lang="${lang}" novalidate>
		${titulo ? `<h2 class="h5 mb-3">${ic(visita ? 'calendar' : 'comments')}${esc(titulo)}</h2>` : ''}
		<div class="mb-3"><label class="form-label" for="lf-nombre-${esc(origen)}">${t.nombre} *</label><input id="lf-nombre-${esc(origen)}" class="form-control" name="nombre" required maxlength="100" autocomplete="name"></div>
		<div class="mb-3"><label class="form-label" for="lf-tel-${esc(origen)}">${t.telefono} *</label>
			<div class="input-group">
				<select class="form-select lf-codigo" name="codigo" aria-label="${t.codigoPais}" autocomplete="tel-country-code">${CODIGOS_PAIS.map(([c, pais]) => `<option value="${c}"${c === (lang === 'en' ? '1' : '502') ? ' selected' : ''}>+${c} ${pais}</option>`).join('')}</select>
				<input id="lf-tel-${esc(origen)}" class="form-control" name="telefono" type="tel" inputmode="tel" required maxlength="24" autocomplete="tel-national"${t.telefonoPh ? ` placeholder="${t.telefonoPh}"` : ''}>
			</div></div>
		${origen === 'reserva' ? `<div class="mb-3"><label class="form-label" for="lf-email-reserva">${t.vacCorreo} *</label><input id="lf-email-reserva" class="form-control" name="email" type="email" required maxlength="120" autocomplete="email"></div>` : ''}
		${mensaje === false ? '' : visita
		// Agendar visita: solo lo necesario; el mensaje va listo y oculto.
		? `<input type="hidden" name="mensaje" value="${esc(msg)}">`
		: corto
		? `<div class="mb-3"><label class="form-label" for="lf-msg-${esc(origen)}">${t.vendeQue}</label><input id="lf-msg-${esc(origen)}" class="form-control" name="mensaje" maxlength="200" placeholder="${t.vendeQuePh}"></div>`
		: `<div class="mb-3"><label class="form-label" for="lf-email-${esc(origen)}">${t.correo}</label><input id="lf-email-${esc(origen)}" class="form-control" name="email" type="email" maxlength="120" autocomplete="email"></div>
		<div class="mb-3"><label class="form-label" for="lf-msg-${esc(origen)}">${t.mensaje}</label><textarea id="lf-msg-${esc(origen)}" class="form-control" name="mensaje" rows="3" maxlength="2000">${esc(msg)}</textarea></div>`}
		${visita ? `<div class="row g-2 mb-3">
			<div class="col-sm-6"><label class="form-label" for="lf-tipo-${esc(origen)}">${t.tipoVisita}</label><select id="lf-tipo-${esc(origen)}" class="form-select" name="tipoVisita"><option value="presencial">${t.presencial}</option><option value="videollamada"${lang === 'en' ? ' selected' : ''}>${t.videollamada}</option></select></div>
			<div class="col-sm-6"><label class="form-label" for="lf-fecha-${esc(origen)}">${t.fechaVisita}</label><input id="lf-fecha-${esc(origen)}" class="form-control" name="fechaVisita" type="date"></div>
		</div>` : ''}
		<div class="hp-field" aria-hidden="true"><label>${t.trampa}<input name="eq_vacio" tabindex="-1" autocomplete="off"></label></div>
		<div class="text-end"><button type="submit" class="btn btn-primary">${ic(icono)}<span class="btn-texto">${esc(boton || t.enviar)}</span></button></div>
		<div class="lead-form-status mt-3" role="status" aria-live="polite"></div>
	</form>`;
}

function agentBox(ctx, agent, property) {
	if (!agent) return '';
	const t = tr(ctx);
	const msg = property ? fmt(t.msgAsesor, { nombre: agent.nombre, titulo: property.titulo }) : '';
	const wa = whatsappLink(agent.whatsapp || ctx.site.contacto.whatsapp, msg);
	return `<div class="d-block agent-box p-4">
						<div class="img mb-3"><img src="${esc(agent.foto || '/images/person_1-min.webp')}" alt="${esc(agent.nombre)}" class="img-fluid" loading="lazy" width="80" height="80"></div>
						<div class="text">
							<h3 class="mb-0">${esc(agent.nombre)}</h3>
							<div class="meta mb-3">${esc(agent.cargo || t.asesorInmobiliario)}</div>
							${agent.bio ? `<p>${esc(agent.bio)}</p>` : ''}
							<ul class="list-unstyled d-flex flex-wrap gap-2 mb-0">
								${wa ? `<li><a href="${esc(wa)}" class="btn btn-success btn-ico" target="_blank" rel="noopener" data-track="Contact" aria-label="WhatsApp">${ic('whatsapp')}</a></li>` : ''}
								${agent.email ? `<li><a href="mailto:${esc(agent.email)}" class="btn btn-outline-primary btn-ico" data-track="Contact" aria-label="${t.correoBtn}">${ic('envelope-o')}</a></li>` : ''}
							</ul>
						</div>
					</div>`;
}

// Bloque para compradores que viven fuera de Guatemala (diáspora y estadounidenses).
function bloqueExterior(ctx) {
	const b = ctx.site.bloqueExterior;
	if (!b || !b.visible) return '';
	return `<section class="ini-exterior">
		<div class="container">
			<div>
				${b.etiqueta ? `<p class="ini-ceja">${esc(b.etiqueta)}</p>` : ''}
				<h2>${esc(b.titulo)}</h2>
				<p class="ini-texto-ancho">${esc(b.texto)}</p>
			</div>
			<ul>${puntosConIcono(b.puntos).map((pt) => `<li><span class="${esc(pt.icono)} eq-ic" aria-hidden="true"></span>${esc(pt.texto)}</li>`).join('')}</ul>
			${b.enlace && visible(ctx, b.enlace) ? `<a href="${esc(b.enlace)}" class="btn btn-primary">${esc(b.boton)}</a>` : ''}
		</div>
	</section>`;
}

// El título de «Te ayudaremos a…» y su subtítulo forman una sola frase: van en un solo título.
const tituloServicios = (sv) => {
	const sub = String(sv.subtitulo || '').trim();
	const tit = String(sv.titulo || '').trim();
	return sub && /(\.\.\.|…)$/.test(tit) ? `${tit.replace(/\s*(\.\.\.|…)$/, '')} ${sub[0].toLowerCase()}${sub.slice(1)}` : tit;
};
// El cargo de un asesor se escribe en su fila solo si no es el mismo de todos (si lo es, el título de la sección ya lo dice).
const cargoPropio = (agents, a) => a.cargo && agents.some((x) => x.cargo !== a.cargo);

// ---------------------------------------------------------------- Inicio

export function homePage(ctx) {
	const s = ctx.site;
	const t = tr(ctx);
	const r = rt(ctx);
	const destacadas = ctx.properties.filter((p) => p.destacada);
	// Sin destacadas, las primeras del listado; con 1 o 2, la fila de 3 se completa con las siguientes (mismo orden de
	// Propiedades: build.mjs), sin hueco.
	const slider = !destacadas.length ? ctx.properties.slice(0, 8)
		: destacadas.length >= 3 ? destacadas : [...destacadas, ...ctx.properties.filter((p) => !p.destacada)].slice(0, 3);
	const heroImgs = (s.hero.imagenes || []).filter(Boolean);
	const orgLd = {
		'@context': 'https://schema.org',
		'@type': 'RealEstateAgent',
		'@id': orgId(ctx),
		name: s.general.nombre,
		alternateName: s.general.nombreCorto || undefined,
		url: absUrl(ctx, r.inicio),
		logo: absUrl(ctx, s.general.logoGoogle || '/logo-equipo-inmobiliario.png'),
		areaServed: { '@type': 'Country', name: 'Guatemala' },
		knowsLanguage: ['es', 'en'],
		image: absUrl(ctx, s.seo.imagen),
		telephone: s.contacto.telefono || undefined,
		email: s.contacto.email || undefined,
		address: { '@type': 'PostalAddress', streetAddress: s.contacto.direccion || undefined, addressLocality: 'Guatemala', addressCountry: 'GT' },
		geo: geoDe(s.contacto.mapa),
		hasMap: s.tracking && s.tracking.googleBusinessUrl ? s.tracking.googleBusinessUrl : undefined,
		openingHoursSpecification: ctx.horarioLd || undefined,
		contactPoint: s.contacto.telefono ? { '@type': 'ContactPoint', telephone: s.contacto.telefono, contactType: 'sales', availableLanguage: ['Spanish', 'English'], areaServed: ['GT', 'US'], hoursAvailable: ctx.horarioLd || undefined } : undefined,
		sameAs: [...new Set([...Object.values(s.redes || {}), s.tracking && s.tracking.googleBusinessUrl].filter((u) => /^https?:\/\//.test(u || '')))]
	};
	const webLd = {
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		name: s.general.nombre,
		url: absUrl(ctx, r.inicio),
		inLanguage: t.htmlLang,
		potentialAction: {
			'@type': 'SearchAction',
			target: `${absUrl(ctx, r.propiedades)}?q={search_term_string}`,
			'query-input': 'required name=search_term_string'
		}
	};

	// Las cifras (vendidas, alquiladas…) respaldan «Te ayudaremos a…»: van al final de esa sección, o solas si está oculta.
	const cifras = s.contadores.visible && (s.contadores.items || []).length ? `<dl class="ini-cifras">
			${s.contadores.items.map((c) => `<div><dt>${esc(c.etiqueta)}</dt><dd>${esc(c.valor)}</dd></div>`).join('')}
		</dl>` : '';

	const body = `
	<div class="hero ini-hero">
		<div class="hero-slide">
			${heroImgs.map((img, i) => `<div class="img overlay" ${i ? 'data-bg' : 'style'}="${bgStyle(ctx, img)}"></div>`).join('\n\t\t\t')}
		</div>
		<div class="container">
			<h1>${esc(s.hero.titulo)}</h1>
			<form action="${r.propiedades}" method="get" class="ini-buscar" role="search">
				<label class="visually-hidden" for="hero-q">${t.buscarPropiedades}</label>
				<input id="hero-q" type="search" name="q" autocomplete="off" class="form-control" placeholder="${esc(s.hero.placeholderBusqueda)}">
				<button type="submit" class="btn btn-primary" aria-label="${t.buscar}">${ic('search')}<span>${t.buscar}</span></button>
			</form>
		</div>
	</div>

	${slider.length ? `<section class="ini-sec container ini-populares">
		<h2>${esc(s.destacadas.titulo)}</h2>
		${slider.length <= 3 ? `<div class="row rejilla-tarjetas propiedades-pocas">
			${slider.map((p) => `<div class="col-md-6 col-lg-4">${propertyCard(p, { unaFoto: true })}</div>`).join('\n')}
		</div>` : `${flechasCarrusel('property-nav', t)}
		<div class="property-slider-wrap">
			<div class="property-slider">
				${slider.map((p) => propertyCard(p, { unaFoto: true })).join('\n')}
			</div>
		</div>`}
		<a href="${r.propiedades}" class="ini-ver">${esc(s.destacadas.boton)}${chevron(FLECHA_NEXT)}</a>
	</section>` : ''}

	${s.testimonios.visible && (ctx.testimonials.length || s.testimonios.google) ? `<section class="ini-sec container sec-testimonials">
		<div class="ini-cab">
			<h2>${esc(s.testimonios.titulo)}</h2>
			${flechasCarrusel('testimonial-nav', t, ctx.testimonials.length ? '' : ' hidden')}
		</div>
		${s.testimonios.google ? `<div id="resenas-google" class="resenas-google" hidden data-lang="${ctx.lang || 'es'}" data-titulo="${esc(t.resenasGoogle)}" data-ver="${esc(t.verEnGoogle)}" data-dejar="${esc(t.dejarResena)}" data-total="${esc(t.resenasTotal)}" data-estrellas="${esc(t.deEstrellas)}" data-basado="${esc(t.basadoEn)}" data-mas="${esc(t.leerMas)}" data-menos="${esc(t.leerMenos)}" data-ver-resena="${esc(t.verResena)}" data-publicada="${esc(t.publicadaEn)}" data-anonimo="${esc(t.anonimo)}"></div>` : ''}
		<div class="testimonial-slider-wrap">
			<div class="testimonial-slider">
				${ctx.testimonials.map((tm) => `<div class="item">
					<div class="testimonial">
						<blockquote><p>&ldquo;${esc(tm.texto)}&rdquo;</p></blockquote>
						<p class="ini-firma"><b>${esc(tm.nombre)}</b>${tm.rol ? `<span>${esc(tm.rol)}</span>` : ''}</p>
					</div>
				</div>`).join('\n')}
			</div>
		</div>
	</section>` : ''}

	${s.servicios.visible ? `<section id="servicios" class="ini-sec container">
		<h2>${esc(tituloServicios(s.servicios))}</h2>
		<ul class="ini-ayuda">
			${(s.servicios.items || []).map((it) => `<li><span class="${esc(it.icono || 'icon-home2')}" aria-hidden="true"></span><h3>${esc(it.titulo)}</h3></li>`).join('\n')}
		</ul>
		${cifras}
	</section>` : cifras ? `<div class="ini-sec container">${cifras}</div>` : ''}

	${s.asesores.visible && ctx.agents.length ? `<section id="asesores" class="ini-sec container">
		<h2>${esc(s.asesores.titulo)}</h2>
		<ul class="ini-asesores">
			${ctx.agents.map((a) => {
				const wa = whatsappLink(a.whatsapp);
				return `<li>
				<img src="${esc(a.foto || '/images/person_1-min.webp')}" alt="" loading="lazy" width="48" height="48">
				<div>
					<h3>${esc(a.nombre)}${cargoPropio(ctx.agents, a) ? `<span>${esc(a.cargo)}</span>` : ''}</h3>
					${a.bio ? `<button type="button" class="ini-bio" aria-expanded="false"><span>${esc(a.bio)}</span></button>` : ''}
				</div>
				${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener" class="ini-ico ini-wa" data-track="Contact" aria-label="${esc(`${t.escribir}: ${a.nombre}`)}" title="${esc(`${t.escribir}: ${a.nombre}`)}">${ic('whatsapp')}</a>` : ''}
			</li>`;
			}).join('\n')}
		</ul>
	</section>` : ''}

	${bloqueExterior(ctx)}

	${porZona(ctx)}

	<section id="${ctx.lang === 'en' ? 'contact' : 'contacto'}" class="ini-sec container ini-contacto">
		<div>
			<h2>${esc(s.contacto.titulo)}</h2>
			<ul class="ini-vias">
				${s.contacto.telefono ? `<li><a href="tel:${esc(s.contacto.telefono.replace(/[^\d+]/g, ''))}" data-track="Contact" aria-label="${esc(`${t.llamar}: ${s.contacto.telefono}`)}">${ic('phone')}<span>${esc(s.contacto.telefono)}</span></a></li>` : ''}
				${s.contacto.whatsapp ? `<li><a class="ini-wa" href="${esc(whatsappLink(s.contacto.whatsapp))}" target="_blank" rel="noopener" data-track="Contact" aria-label="WhatsApp">${ic('whatsapp')}<span>WhatsApp</span></a></li>` : ''}
				${s.contacto.email ? `<li><a href="mailto:${esc(s.contacto.email)}" data-track="Contact" aria-label="${esc(`${t.correoBtn}: ${s.contacto.email}`)}">${ic('envelope-o')}<span>${esc(s.contacto.email)}</span></a></li>` : ''}
				${s.contacto.horario ? `<li class="ini-dato">${ic('clock-o')}${esc(s.contacto.horario)}</li>` : ''}
				${s.contacto.direccion ? `<li class="ini-dato">${ic('map-marker')}${esc(s.contacto.direccion)}</li>` : ''}
			</ul>
		</div>
		<div>${leadForm({ origen: ctx.lang === 'en' ? 'contacto-en' : 'contacto', lang: ctx.lang })}</div>
	</section>`;

	return layout(ctx, {
		path: r.inicio,
		alternates: ctx.enActivo ? { es: '/', en: '/en/' } : null,
		preloadImage: heroImgs[0],
		title: s.seo.titulo,
		description: s.seo.descripcion,
		image: s.seo.imagen,
		jsonLd: [orgLd, webLd]
	}, body);
}

// Enlaces a Comprar, Rentar y Renta vacacional (esta solo si hay alguna): los usan el menú y «Buscar por zona».
function operaciones(ctx) {
	const t = tr(ctx), r = rt(ctx);
	return [[r.venta, 'home', t.comprar], [r.renta, 'key', t.rentar], [r.vacacional, 'plane', t.vacacional]]
		.filter(([url]) => visible(ctx, url) && (ctx.enlaces || url !== r.vacacional || ctx.properties.some((p) => p.operacion === 'vacacional')))
		.map(([url, icono, txt]) => `<a href="${url}">${ic(icono)}${txt}</a>`);
}

// «Buscar por zona y tipo»: enlaces a cada zona y a cada tipo con propiedades (y cuántas tienen) y a las
// operaciones. Va al final de la portada y de los listados, para que las personas y Google lleguen a cada página.
// En una página de zona, las zonas son sus hermanas (misma operación y tipo) que se indexan, si las hay.
// En los listados de renta vacacional las zonas son los destinos: solo los que tienen casas por noche.
const ICONO_TIPO = { casa: 'home', apartamento: 'building-o', terreno: 'map-o', oficina: 'briefcase', local: 'shopping-bag', bodega: 'archive', finca: 'tree' };
function porZona(ctx, e = null) {
	const plan = ctx.plan || [];
	const en = ctx.lang === 'en';
	const actual = e ? e.url : '';
	const vac = e && e.operacion === 'vacacional';
	const chip = (url, icono, txt, n) => `<a href="${url}">${ic(icono)}${esc(txt)} (${n})</a>`;
	const hermanas = e && e.zona ? zonasHermanas(plan, e) : [];
	const zonas = hermanas.length ? hermanas.map((x) => [x.url, x.zona, x.total])
		: [...new Set(plan.filter((x) => x.zona).map((x) => x.zona))].map((z) => {
			const deZona = ctx.properties.filter((p) => p.zona === z && (!vac || p.operacion === 'vacacional'));
			const pg = deZona.length && paginaDeZona(plan, z, vac ? 'vacacional' : '');
			// Solo páginas que se indexan (landings.mjs `bastante`); las casas de una zona chica ya están en el listado de arriba.
			return pg && pg.indexable ? [pg.url, z, deZona.length] : null;
		}).filter(Boolean).sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1], 'es', { numeric: true }));
	const zonasHtml = zonas.filter(([url]) => url !== actual).map(([url, z, n]) => chip(url, 'map-marker', z, n)).join('');
	// Solo las páginas de tipo que se indexan (con pocas casas, sus casas ya están en el listado de la operación).
	const tipos = plan.filter((x) => x.pagina === 'tipo' && x.indexable && x.url !== actual).map((x) => chip(x.url, ICONO_TIPO[x.tipo] || 'building-o', nombreTipo(x.tipo, x.operacion, en), x.total)).join('');
	if (!zonasHtml && !tipos) return '';
	return `<nav class="section pt-0" aria-labelledby="por-zona">
		<div class="container">
			<h2 class="h5 mb-3" id="por-zona">${tipos ? tr(ctx).porZonaTipo : tr(ctx).porZona}</h2>
			${[zonasHtml, tipos].filter(Boolean).map((x) => `<div class="chips mb-3">${x}</div>`).join('')}
			<div class="chips">${operaciones(ctx).join('')}</div>
		</div>
	</nav>`;
}

// ---------------------------------------------------------------- Listado

// Buscador del listado vacacional: fechas y huéspedes; js/vacacional.js oculta las casas ocupadas.
function vacBuscador(ctx, list) {
	const t = tr(ctx);
	const max = Math.max(2, ...list.map((p) => datosVacacional(p).huespedesMax));
	return `<form class="vac-buscar" id="vac-buscar" data-total1="${esc(t.vlTotal1)}" data-totaln="${esc(t.vlTotalN)}" role="search" aria-label="${t.vlBuscar}">
				${ic('calendar')}
				<div class="vac-buscar-campos">
					<span class="vac-buscar-fechas">
						<input type="date" name="llegada" aria-label="${t.vacLlegada}" required>
						<span aria-hidden="true">–</span>
						<input type="date" name="salida" aria-label="${t.vacSalida}" required>
					</span>
					<select name="huespedes" aria-label="${t.vacHuespedes}">
						${Array.from({ length: max }, (_, i) => `<option value="${i + 1}"${i === 1 ? ' selected' : ''}>${i ? fmt(t.vacHuespedesN, { n: i + 1 }) : t.vacHuesped1}</option>`).join('')}
					</select>
				</div>
				<button type="submit" class="btn btn-primary btn-ico" aria-label="${t.vlBuscar}">${ic('search')}</button>
			</form>`;
}

// Precios de una zona (scripts/lib/landings.mjs estadisticasPrecio): rango, mediana y precio por m², por noche o al mes.
function bloquePrecios(ctx, precios, zona) {
	if (!precios || !precios.length) return '';
	const t = tr(ctx), en = ctx.lang === 'en';
	const varias = precios.length > 1;
	const filas = precios.flatMap((s) => {
		const unidad = (x) => formatPrice(x, s.moneda, s.operacion === 'vacacional' ? 'renta' : s.operacion, ctx.lang || 'es')
			.replace(en ? ' /mo' : ' /mes', s.operacion === 'renta' ? (en ? ' /mo' : ' /mes') : s.operacion === 'vacacional' ? (en ? ' /night' : ' /noche') : '');
		const pre = varias ? `${opNombre({ operacion: s.operacion }, t)} · ` : '';
		return [
			['usd', `${pre}${t.preciosRango}`, `${unidad(s.min)} – ${unidad(s.max)}`],
			['bar-chart', `${pre}${t.preciosMediana}`, unidad(s.mediana)],
			s.porM2 ? ['area-chart', `${pre}${en ? t.preciosPorFt2 : t.preciosPorM2}`, formatPrice(Math.round(en ? s.porM2 / M2_A_FT2 : s.porM2), s.moneda, 'venta', ctx.lang || 'es')] : null
		].filter(Boolean);
	});
	const base = precios.map((s) => fmt(t.preciosBase, { n: s.n, moneda: s.moneda === 'GTQ' ? 'Q' : 'US$' })).join(' · ');
	return `<section class="zona-precios mb-4" aria-labelledby="zona-precios-t">
				<h2 class="h5 mb-0" id="zona-precios-t">${ic('line-chart')}${esc(fmt(t.preciosTitulo, { zona }))}</h2>
				${facts(filas)}
				<p class="small text-black-50 mt-2 mb-0">${esc(base)}</p>
			</section>`;
}

// Buscador de los listados (venta, renta y todas): la búsqueda sencilla (lugar con sugerencias, operación, tipo, precio
// máximo y Buscar), siempre arriba de los resultados, y «Búsqueda avanzada» (hoja abajo en el celular, panel de 400 px a
// la derecha en computadora), las dos con un mismo estado que va en la dirección (js/site.js con admin/js/buscador.js).
// Los lugares: solo los de las casas publicadas (lugares.js `lugaresPublicados`). Lo que cambia con el número de casas
// (los números de cada lugar, «Ver N propiedades») lo pone js/site.js.
const MAS_A_LA_VISTA = 6; // amenidades a la vista; las demás, tras «Ver todas (N)»
// Solo en el listado de venta, y si al menos la mitad de sus casas la tienen: si no, el filtro dejaría fuera a casi todas.
export function condicionEnBuscador(list, operacion) {
	if (operacion !== 'venta') return false;
	const venta = list.filter((p) => p.operacion === 'venta');
	return venta.length > 0 && venta.filter((p) => condicionDe(p)).length * 2 >= venta.length;
}
function buscadorListado(ctx, { list, operacion, tipo, hayVacacional }) {
	const t = tr(ctx), en = ctx.lang === 'en';
	const tipos = [...new Set(ctx.properties.map((p) => p.tipo).filter(Boolean))];
	const tipoNombre = (tp) => (en ? TIPOS_EN[tp] : TIPOS[tp]) || tp;
	const ops = [['venta', t.venta], ['renta', t.renta], ['vacacional', t.vacacionalCorto, t.vacacional]]
		.filter(([v]) => v === operacion || (v === 'vacacional' ? hayVacacional : visible(ctx, rt(ctx)[v])));
	const chip = (name, [v, txt, titulo], tipoInput = 'radio') => `<label${titulo ? ` title="${esc(titulo)}"` : ''}><input type="${tipoInput}" name="${name}" value="${esc(v)}"${titulo ? ` aria-label="${esc(titulo)}"` : ''}><span>${txt}</span></label>`;
	const grupoChips = (name, opciones, tipoInput) => `<div class="chips">${opciones.map((o) => chip(name, o, tipoInput)).join('')}</div>`;
	const grupo = (titulo, cuerpo) => `<fieldset class="filtro-grupo"><legend class="form-label">${titulo}</legend>${cuerpo}</fieldset>`;
	const minimo = (name, icono, nombre) => `<div class="filtro-min" role="radiogroup" aria-label="${esc(nombre)}" title="${esc(nombre)}">${ic(icono)}${grupoChips(name, [['', t.todas], ['1', '1+'], ['2', '2+'], ['3', '3+'], ['4', '4+']].map(([v, x]) => [v, esc(x)]))}</div>`;
	// Precio: la moneda va dentro de cada campo (Q o US$), sin agrandar la fila de la etiqueta.
	const monedas = '<option value="USD">US$</option><option value="GTQ">Q</option>';
	const campoPrecio = (name, ph) => `<div class="campo-moneda"><select class="moneda-prefijo" name="moneda-${name}" aria-label="${t.moneda}">${monedas}</select><input class="form-control" name="${name}" inputmode="numeric" autocomplete="off" placeholder="${ph}" aria-label="${t.precio} · ${ph}"></div>`;
	// Amenidades de la lista común que tienen las casas del listado, de la más usada a la menos.
	const usadas = {};
	for (const p of list) for (const a of new Set((p.amenidades || []).map(amenidadComun).filter(Boolean))) usadas[a] = (usadas[a] || 0) + 1;
	const amenidades = AMENIDADES_COMUNES.filter(([es]) => usadas[es]).sort((a, b) => usadas[b[0]] - usadas[a[0]])
		.map(([es, ing]) => chip('amenidades', [slugify(es), `${ic(iconoTexto(es, 'check'))}${esc(en ? ing : es)}`], 'checkbox'));
	const chev = '<svg class="filtro-chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M5.5 9.5 12 16l6.5-6.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
	const n = plural(list.length, t.propiedad, t.propiedadesN);
	// Búsqueda por frase (IA): solo con la casilla de Contenido encendida (ia.busquedaFrase). El servidor arma las listas
	// de la IA como estas (netlify/functions/buscar-frase.mjs); js/site.js revisa lo que vuelve contra los datos de esta
	// página (los residenciales, solo para eso) y lo pone como cualquier otro filtro.
	const conIA = Boolean(ctx.site.ia && ctx.site.ia.busquedaFrase);
	const frase = conIA ? `<div class="filtro-ia"><label class="form-label" for="ia-frase">${esc(t.iaFrase)}</label><div class="ia-fila"><textarea class="form-control" id="ia-frase" rows="2" maxlength="200" autocomplete="off" enterkeyhint="search" placeholder="${esc(t.iaFrasePh)}"></textarea><button type="button" class="btn btn-primary btn-ico" id="ia-buscar" aria-label="${esc(t.iaBuscar)}" title="${esc(t.iaBuscar)}">${ic('search')}</button></div><p class="filtro-nota" id="ia-nota" role="status">${esc(t.iaNota)}</p></div>` : '';
	const avanzada = `<form class="listing-filters buscador" id="listing-filters" autocomplete="off" role="search" aria-label="${t.busquedaAvanzada}">
				<div class="filtros-cabeza"><h2 class="filtros-titulo">${t.busquedaAvanzada}</h2><button type="button" class="btn btn-outline-secondary btn-ico" id="filtros-cerrar" aria-label="${t.cerrarFiltros}">${ic('close')}</button></div>${frase ? `
				${frase}` : ''}
				${grupo(t.ubicacion, `<div class="filtro-pila"><select class="form-select" name="dep" aria-label="${t.departamento}"></select><div class="filtro-par filtro-lugar" id="mun-zona" hidden><select class="form-select" name="mun" aria-label="${t.municipio}"></select><select class="form-select" name="zona" aria-label="${t.zona}"></select></div></div>`)}
				${grupo(t.operacion, grupoChips('operacion', [['', t.todas], ...ops].map(([v, x, ti]) => [v, esc(x), ti])))}
				${grupo(t.tipo, grupoChips('tipo', [['', t.todos], ...tipos.map((tp) => [tp, tipoNombre(tp)])].map(([v, x]) => [v, esc(x)])))}
				${grupo(t.precio, `<div class="filtro-par filtro-precio">${campoPrecio('min', t.minimo)}${campoPrecio('max', t.maximo)}</div><p class="filtro-nota">1 US$ = ${dinero(TIPO_CAMBIO, 'GTQ')}</p>`)}
				<fieldset class="filtro-grupo"><legend class="visually-hidden">${t.fHabitaciones}, ${t.fBanos}, ${t.fParqueos}</legend><div class="filtro-pila">${minimo('habitaciones', 'bed', t.fHabitaciones)}${minimo('banos', 'bath', t.fBanos)}${minimo('parqueos', 'car', t.fParqueos)}</div></fieldset>
				<details class="filtro-mas"><summary>${t.masFiltros} <span id="mas-n"></span>${chev}</summary><div class="filtro-mas-cuerpo">
					<div><label class="form-label" for="f-q">${t.residencial}</label><input class="form-control" id="f-q" name="q" type="search" autocomplete="off" placeholder="${t.residencial}"></div>
					${grupo(t.areaM2, `${grupoChips('area', [['construccion', esc(t.fConstruccion)], ['terreno', esc(t.fTerreno)]])}<div class="filtro-par"><input class="form-control" name="amin" inputmode="decimal" autocomplete="off" placeholder="${t.minimo}" aria-label="${t.areaM2} · ${t.minimo}"><input class="form-control" name="amax" inputmode="decimal" autocomplete="off" placeholder="${t.maximo}" aria-label="${t.areaM2} · ${t.maximo}"></div>`)}
					${condicionEnBuscador(list, operacion) ? grupo(t.fCondicion, grupoChips('condicion', [['', t.todas], ...CONDICIONES.map(([v, es, ing]) => [v, en ? ing : es])].map(([v, x]) => [v, esc(x)]))) : ''}
					${amenidades.length ? grupo(t.amenidades, `<div class="chips" id="amenidades">${amenidades.slice(0, MAS_A_LA_VISTA).join('')}${amenidades.length > MAS_A_LA_VISTA ? `<span class="chips-resto" hidden>${amenidades.slice(MAS_A_LA_VISTA).join('')}</span><button type="button" class="btn btn-link chips-ver" id="ver-todas">${esc(fmt(t.verTodasN, { n: amenidades.length }))}</button>` : ''}</div>`) : ''}
				</div></details>
				<div class="filtros-pie"><button type="reset" class="btn btn-link">${t.limpiar}</button><button type="submit" class="btn btn-primary" id="listing-ver">${t.jsVer} ${n}</button></div>
			</form>`;
	const simple = `<form class="busqueda-simple" id="busqueda-simple" autocomplete="off" role="search" aria-label="${t.buscarPropiedades}">
				<div class="bs-fila"><div class="bs-lugar">${ic('map-marker')}<input class="form-control" id="bs-lugar" type="search" autocomplete="off" placeholder="${t.lugarPh}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="bs-sugerencias" aria-label="${t.lugar}"><ul class="bs-sugerencias" id="bs-sugerencias" role="listbox" aria-label="${t.lugar}" hidden></ul></div>
				<button type="submit" class="btn btn-primary bs-buscar" aria-label="${t.buscar}" title="${t.buscar}">${ic('search')}</button></div>
				<div class="bs-fila2"><select class="form-select" name="operacion" aria-label="${t.operacion}"><option value="">${t.operacion}</option>${ops.map(([v, x]) => `<option value="${v}">${esc(x)}</option>`).join('')}</select>
				<select class="form-select" name="tipo" aria-label="${t.tipo}"><option value="">${t.tipo}</option>${tipos.map((tp) => `<option value="${esc(tp)}">${esc(tipoNombre(tp))}</option>`).join('')}</select>
				<div class="campo-moneda"><select class="moneda-prefijo" name="moneda" aria-label="${t.moneda}">${monedas}</select><input class="form-control" name="max" inputmode="numeric" autocomplete="off" placeholder="${t.maximo}" aria-label="${t.precioMax}"></div></div>
			</form>`;
	const boton = `<button type="button" class="btn btn-outline-primary btn-ico btn-avanzada" id="filtros-abrir" aria-label="${t.busquedaAvanzada}" title="${t.busquedaAvanzada}" aria-controls="listing-filters" aria-expanded="false">${ic('sliders')}<span class="btn-texto">${t.busquedaAvanzada}</span><span class="filtros-num" id="filtros-num" hidden></span></button>`;
	// Lo que js/site.js necesita y la página no dice: los lugares con casas, los nombres de los tipos y los textos.
	const datos = {
		lugares: lugaresPublicados(list),
		tipos: Object.fromEntries(tipos.map((tp) => [tp, tipoNombre(tp)])),
		operaciones: Object.fromEntries(ops.map(([v, x]) => [v, x])),
		amenidades: Object.fromEntries(AMENIDADES_COMUNES.map(([es, ing]) => [slugify(es), [en ? ing : es, iconoTexto(es, 'check')]])),
		condiciones: Object.fromEntries(CONDICIONES.map(([v, es, ing]) => [v, en ? ing : es])),
		...(conIA ? { ia: { residenciales: residencialesPublicados(list) } } : {}),
		t: Object.fromEntries(['todosDepartamentos', 'municipio', 'zona', 'sinResultadosGrupo', 'departamento', 'municipioDe', 'quitar', 'desde', 'hasta', 'filtrosPuestos',
			'busquedaAvanzada', 'fConstruccion', 'fTerreno', 'fHabitaciones', 'fBanos', 'fParqueos', 'propiedad', 'propiedadesN', 'jsVer', 'limpiar', ...(conIA ? ['iaNota', 'iaError'] : [])].map((k) => [k, t[k]]))
	};
	return { avanzada, simple, boton, datos: `<script type="application/json" id="buscador-datos">${JSON.stringify(datos).replace(/</g, '\\u003c')}</script>` };
}

export function listingPage(ctx, { path, title, heading, description, operacion = '', zona = '', tipo = '', intro = '', alternates = null, contenido = '', imagen = '', precios = [], entrada = null }) {
	const heroImg = imagen || ctx.site.hero.imagenes[0] || '/images/hero_bg_1.webp';
	const t = tr(ctx);
	const vac = operacion === 'vacacional';
	const list = ctx.properties.filter((p) => (!operacion || p.operacion === operacion) && (!zona || p.zona === zona) && (!tipo || p.tipo === tipo));
	const hayVacacional = ctx.properties.some((p) => p.operacion === 'vacacional');
	// Migas: inicio → propiedades → operación → tipo, según las páginas de arriba que existen (landings.mjs padres).
	const arriba = entrada && ctx.plan ? padres(ctx.plan, entrada).map((x) => ({ name: x.pagina === 'todas' ? t.propiedades : (x.opts && x.opts.heading) || t.propiedades, url: x.url }))
		: [(zona || operacion) && { name: t.propiedades, url: rt(ctx).propiedades }, vac && zona && { name: t.vacacional, url: rt(ctx).vacacional }].filter(Boolean);
	const crumbs = [{ name: t.inicio, url: rt(ctx).inicio }, ...arriba, { name: heading, url: path }];
	const itemListLd = {
		'@context': 'https://schema.org',
		'@type': 'ItemList',
		// Sin las casas de prueba: no se indexan (noindex), así que tampoco van en la lista que lee Google.
		itemListElement: list.filter((p) => !p._prueba).slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: absUrl(ctx, propertyUrl(p)), name: p.titulo }))
	};

	// Introducción y precios: entre el buscador y las casas.
	const contexto = `${intro ? `<p class="lead text-black-50 mb-4">${esc(intro)}</p>` : ''}
			${bloquePrecios(ctx, precios, zona)}`;
	// Con buscador (venta, renta y todas, con casas): en computadora sin portada (el título va en la barra del listado,
	// la búsqueda arriba de los resultados); en celular la portada corta lleva el título a la vista.
	const conBuscador = !vac && list.length > 0;
	const b = conBuscador ? buscadorListado(ctx, { list, operacion, tipo, hayVacacional }) : null;
	const body = `
	${pageHero(ctx, heading, heroImg, crumbs, { sinH1: conBuscador })}
	<div class="section">
		<div class="container">
			${vac ? vacBuscador(ctx, list) : ''}
			${vac ? contexto : ''}
			${conBuscador ? `<div class="listado">
			<div class="listing-barra">
				<h1 class="listado-titulo">${esc(heading)}</h1>
				<p class="mb-0" id="listing-count" aria-live="polite">${plural(list.length, t.propiedad, t.propiedadesN)}</p>
				${b.boton}
				<label class="listing-orden btn btn-outline-primary btn-ico">
					${ic('sort')}<span class="visually-hidden">${t.ordenar}</span>
					<select class="form-select" id="f-orden" name="orden" form="listing-filters">
						<option value="recientes">${t.recientes}</option>
						<option value="precio-asc">${t.precioAsc}</option>
						<option value="precio-desc">${t.precioDesc}</option>
					</select>
				</label>
			</div>
			${b.avanzada}
			${b.simple}
			<div class="chips chips-activos" id="chips-activos"></div>
			${contexto}` : vac ? '' : contexto}

			${list.length ? `<div class="row rejilla-tarjetas" id="${vac ? 'vac-grid' : 'listing-grid'}">
				${list.map((p, i) => `<div class="col-md-6 col-lg-4 listing-col">${propertyCard(p, { lazy: i > 1, prioridad: !i, buscador: conBuscador })}</div>`).join('\n')}
			</div>
			<p class="text-center text-black-50 py-5" id="listing-empty" hidden>${vac ? t.vlSinCasas : t.sinResultados} <a href="#contacto-listado">${t.cuentanos}</a> ${t.teAyudamos}</p>
			<nav class="custom-pagination text-center" id="listing-pagination" aria-label="${t.paginacion}"></nav>`
			// Listado sin casas (no es un filtro): se dice así y se ofrece lo que sí hay, sin buscador que no filtraría nada.
			: `<p class="text-center text-black-50 py-5" id="listing-empty">${t.listadoVacio}${path === rt(ctx).propiedades ? '' : ` <a href="${rt(ctx).propiedades}">${t.verTodasPropiedades}</a>.`} <a href="#contacto-listado">${t.cuentanos}</a> ${t.teAyudamos}</p>`}
			${conBuscador ? `${b.datos}
			</div>` : ''}
			${vac ? `<h2 class="h5 mt-4 mb-3">${t.vlComo}</h2>
			<ol class="vac-pasos">${[t.vlPaso1, t.vlPaso2, t.vlPaso3].map((x) => `<li>${x}</li>`).join('')}</ol>` : ''}
		</div>
	</div>
	${contenido ? `<div class="section pt-0">
		<div class="container">
			<div class="row justify-content-center">
				<article class="col-lg-8 content-page zona-guia">${md(ctx, contenido)}</article>
			</div>
		</div>
	</div>` : ''}

	${porZona(ctx, entrada || (zona || operacion ? { url: path, zona, operacion } : null))}

	<div class="section bg-light" id="contacto-listado">
		<div class="container">
			<div class="row justify-content-center">
				<div class="col-lg-6">
					<div class="lead-card">${leadForm({ origen: 'listado', titulo: t.noEncuentras, lang: ctx.lang })}</div>
				</div>
			</div>
		</div>
	</div>`;

	return layout(ctx, {
		path,
		title,
		description,
		alternates,
		jsonLd: [breadcrumbLd(ctx, crumbs), itemListLd].filter(Boolean),
		// Un listado sin propiedades no aporta nada a Google: no se indexa hasta que tenga alguna. Una zona con pocas
		// (scripts/lib/landings.mjs MIN_INDEXABLE) tampoco: sus casas siguen enlazadas desde el listado de arriba.
		noindex: !list.length || (entrada ? !entrada.indexable : false),
		image: imagen || (list.length ? firstPhoto(list[0]) : undefined),
		extraJs: vac ? VAC_JS : '',
		preloadImage: heroImg,
		// Con buscador, la portada solo se ve en el celular: en computadora no se descarga.
		preloadMedia: conBuscador ? '(max-width: 767.98px)' : '',
		bodyAttrs: `data-listing="1"${conBuscador ? ' data-buscador="1"' : ''} data-preset-operacion="${esc(operacion)}" data-preset-zona="${esc(zona)}" data-preset-tipo="${esc(tipo)}" data-base="${rt(ctx).propiedades}" data-ruta-venta="${rt(ctx).venta}" data-ruta-renta="${rt(ctx).renta}"${hayVacacional ? ` data-ruta-vacacional="${rt(ctx).vacacional}"` : ''}`
	}, body);
}

// ---------------------------------------------------------------- Detalle

// Código corto para que el cliente cite la propiedad por teléfono o WhatsApp.
export function propertyCode(p) {
	// El código del panel (p. ej. VLM-Z15-JA-001); las propiedades antiguas sin código usan EQ-xxxxxx.
	if (p.codigo) return String(p.codigo).trim().toUpperCase();
	return `EQ-${String(p.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase()}`;
}

// Calculadora de cuota (sistema francés), referencial. Valores por defecto editables en el panel.
function mortgageCalculator(ctx, p) {
	const c = ctx.site.calculadora || {};
	const t = tr(ctx);
	if (c.visible === false || p.operacion === 'renta' || p.operacion === 'vacacional' || !precioVisible(p)) return '';
	return `<div class="calc-card mt-4" data-calc data-precio="${esc(p.precio)}" data-moneda="${esc(p.moneda || 'USD')}" data-lang="${ctx.lang || 'es'}">
						<h3 class="h5 mb-3">${ic('calculator')}${t.calcTitulo}</h3>
						<div class="row g-2">
							<div class="col-4"><label class="form-label" for="calc-enganche">${t.enganche}</label><input id="calc-enganche" class="form-control" type="number" min="0" max="90" step="1" value="${esc(c.enganche ?? 20)}" name="enganche"></div>
							<div class="col-4"><label class="form-label" for="calc-tasa">${t.tasa}</label><input id="calc-tasa" class="form-control" type="number" min="0" max="30" step="0.1" value="${esc(c.tasa ?? 8.5)}" name="tasa"></div>
							<div class="col-4"><label class="form-label" for="calc-anios">${t.anios}</label><input id="calc-anios" class="form-control" type="number" min="1" max="40" step="1" value="${esc(c.anios ?? 20)}" name="anios"></div>
						</div>
						<p class="calc-result mt-3 mb-1" aria-live="polite"></p>
						<p class="small text-black-50 mb-0">${t.calcNota}</p>
					</div>`;
}

// Calculadora de renta (versión pública). Las cuentas las hace js/calc-renta.js en el navegador.
// Se muestra en fichas en venta (no terrenos) con precio, y vacía en /calculadora-de-renta/.
export function rentaVisible(p) {
	return Boolean(p && p.operacion === 'venta' && p.tipo !== 'terreno' && precioVisible(p) > 0);
}
function rentaWidget(ctx, p = null) {
	const t = tr(ctx);
	const lang = ctx.lang || 'es';
	const moneda = (p && p.moneda) || 'USD';
	const uso = EQRenta.usoPorTipo(p && p.tipo);
	const sugerida = p ? EQRenta.rentaSugerida(Number(p.precio), p.tipo) : null;
	const renta = sugerida ? Math.round(sugerida / 10) * 10 : '';
	const pre = moneda === 'GTQ' ? 'Q' : 'US$';
	const textos = Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith('renta')));
	const opt = (v, txt, sel) => `<option value="${v}"${sel ? ' selected' : ''}>${esc(txt)}</option>`;
	const num = (id, name, label, value, attrs) => `<label class="form-label" for="${id}">${label}</label><input id="${id}" class="form-control" name="${name}" type="number" inputmode="decimal" ${attrs} value="${esc(value)}">`;
	return `<div class="renta-card" data-renta data-tipo="${esc((p && p.tipo) || '')}" data-moneda="${esc(moneda)}" data-lang="${lang}" data-form="${p ? '.ficha-contacto .lead-form' : '.lead-form[data-origen=&quot;calculadora&quot;]'}">
						<script type="application/json" class="renta-t">${JSON.stringify(textos).replace(/</g, '\\u003c')}</script>
						<div class="row g-3">
							${p ? '' : `<div class="col-5 col-sm-3"><label class="form-label" for="rc-moneda">${t.rentaMoneda}</label><select id="rc-moneda" class="form-select" name="moneda">${opt('USD', 'US$', moneda === 'USD')}${opt('GTQ', 'Q', moneda === 'GTQ')}</select></div>`}
							<div class="${p ? 'col-sm-6' : 'col-7 col-sm-4'}">${num('rc-precio', 'precio', `${t.rentaPrecio} <span class="renta-moneda">(${pre})</span>`, p ? p.precio : '', 'min="0" step="1000"')}</div>
							<div class="${p ? 'col-sm-6' : 'col-sm-5'}">${num('rc-renta', 'renta', `${t.rentaMensual} <span class="renta-moneda">(${pre})</span>`, renta, `min="0" step="10"${p ? ' aria-describedby="rc-renta-ayuda"' : ''}`)}</div>
							${p ? `<p id="rc-renta-ayuda" class="renta-ayuda col-12 mt-1">${t.rentaSugerida}</p>` : ''}
							<div class="col-sm-6"><label class="form-label" for="rc-uso">${t.rentaUso}</label><select id="rc-uso" class="form-select" name="uso">${opt('habitacional', t.rentaHabitacional, uso === 'habitacional')}${opt('mixto', t.rentaMixto, uso === 'mixto')}${opt('comercial', t.rentaComercial, uso === 'comercial')}</select></div>
							<div class="col-sm-6"><label class="form-label" for="rc-regimen">${t.rentaRegimen}</label><select id="rc-regimen" class="form-select" name="regimen">${opt('pequeno', t.rentaRegPequeno, true)}${opt('general', t.rentaRegGeneral, false)}${opt('ninguno', t.rentaRegNinguno, false)}</select></div>
						</div>
						<details class="renta-supuestos">
							<summary>${ic('sliders')}${t.rentaSupuestos}</summary>
							<div class="row g-3 pt-2">
								<div class="col-6">${num('rc-vacancia', 'vacancia', t.rentaVacancia, 5, 'min="0" max="100" step="1"')}</div>
								<div class="col-6">${num('rc-gastos', 'gastos', t.rentaGastos, 10, 'min="0" max="100" step="1"')}</div>
								<div class="col-sm-6"><label class="form-label" for="rc-plazo">${t.rentaPlazoContrato}</label><select id="rc-plazo" class="form-select" name="plazoContrato">${[1, 2, 3, 5, 10, 30].map((n) => opt(n, n === 1 ? t.rentaPlazoAnio : String(t.rentaPlazoAnios).replace('{n}', n), n === EQRenta.PARAMS.plazoContrato.valor)).join('')}</select></div>
							</div>
						</details>
						<div class="renta-resultado" aria-live="polite" aria-atomic="true">
							<p class="renta-kpi-label">${t.rentaNetoMensual}</p>
							<p class="renta-kpi" data-out="neto">—</p>
							<div class="renta-mini">
								<div><span>${t.rentaRendNeto}</span><strong data-out="rendNeto">—</strong></div>
								<div><span>${t.rentaRendBruto}</span><strong data-out="rendBruto">—</strong></div>
							</div>
							<p class="renta-vacio" data-out="vacio">${t.rentaVacio}</p>
						</div>
						<div class="renta-desglose" data-out="desglose" hidden></div>
						<p class="renta-iva" data-out="iva" hidden></p>
						<div class="renta-escenarios" data-out="escenarios" hidden>
							<${p ? 'h3' : 'h2'} class="renta-sub">${t.rentaEscenarios}</${p ? 'h3' : 'h2'}>
							<div class="renta-esc-grid"></div>
						</div>
						<button type="button" class="btn btn-primary w-100 renta-cta" data-renta-cta>${ic('comments')}${t.rentaCta}</button>
						<p class="renta-estado" role="status" aria-live="polite"></p>
						<p class="renta-nota">${ic('info-circle')}${t.rentaNota}</p>
						<p class="renta-nota mb-0">${t.rentaAviso}</p>
					</div>`;
}
function rentaCalculator(ctx, p) {
	if (!rentaVisible(p)) return '';
	const t = tr(ctx);
	return `<section class="ficha-bloque renta-bloque" id="renta">
						<h2>${ic('line-chart')}${t.rentaTitulo}</h2>
						<p class="renta-intro">${t.rentaIntro}</p>
						${rentaWidget(ctx, p)}
					</section>`;
}

// «mar 2027» / «Mar 2027»: el mes de entrega de una preventa.
const mesEntrega = (ym, lang) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-US' : 'es-GT', { month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('.', '').replace(/ de /, ' ');
function factsList(p) {
	const t = TEXTOS[lng(p)];
	const en = lng(p) === 'en';
	const m2 = p.m2Construccion || p.m2Terreno;
	const rows = [
		['building', t.fTipo, tipoLabel(p)],
		['tag', t.fOperacion, opNombre(p, t)],
		// Vendida o rentada ya lo dicen el sello de la foto y el aviso.
		['info-circle', t.fEstado, estadoDe(p).visibilidad === 'cerrada' ? '' : estadoLabel(p)],
		['certificate', t.fCondicion, [condicionTexto(condicionDe(p), lng(p)), entregaDe(p) && fmt(t.entregaMes, { mes: mesEntrega(entregaDe(p), lng(p)) })].filter(Boolean).join(' · ')],
		['layers', t.fNiveles, p.niveles],
		['calendar', t.fAnio, p.anioConstruccion],
		['wrench', t.fMantenimiento, p.mantenimiento ? formatPrice(p.mantenimiento, p.moneda, 'renta', lng(p)) : ''],
		['map-marker', t.fUbicacion, lugarDe(p, !porNoche(p))],
		['usd', t.fPrecioM2, p.operacion === 'venta' && precioVisible(p) && m2
			? formatPrice(Math.round(p.precio / (en ? m2 * M2_A_FT2 : m2)), p.moneda, 'venta', lng(p)) : ''],
		['hashtag', t.fCodigo, propertyCode(p)]
	];
	return facts(rows);
}
const facts = (rows) => `<dl class="prop-facts">${rows.filter(([, , v]) => v).map(([i, k, v]) => `<div><dt>${ic(i)}${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

// Ícono según lo que dice el texto (amenidades y reglas); si nada calza, el genérico que se pida.
const ICONOS_TEXTO = [
	// Primero los más específicos (una «vista al lago» no es una piscina; «ropa de cama» no es una cama aparte).
	// Juegos infantiles antes que los niños en general (cuna, bebé: child_friendly) y que los juegos (consola, billar).
	[/c[aá]mara|vigilancia|camera|cctv/, 'video-camera'],
	[/juegos? infantil|juegos? (para|de) ni[ñn]os|playground|play area/, 'toys'], [/ni[ñn]o|infantil|cuna|beb[eé]|kid|child|crib/, 'child_friendly'],
	[/juego|billar|futbolito|ping ?pong|consola|game|pool table/, 'videogame_asset'],
	// Las de la lista común (admin/js/estados.js AMENIDADES_COMUNES) que no tenían el suyo.
	[/[aá]rea social|social area/, 'people'], [/estudio|study/, 'laptop'], [/amueblad|furnished/, 'weekend'],
	[/cuarto de servicio|service quarters/, 'room_service'], [/cisterna|cistern/, 'opacity'], [/terraza|terrace/, 'wb_sunny'],
	[/bodega|storage/, 'storage'],
	[/vista|mirador|volc[aá]n|monta[ñn]a|view|mountain/, 'terrain'], [/muelle|embarcadero|dock|pier/, 'anchor'],
	[/lancha|bote|barco|velero|yate|boat/, 'directions_boat'], [/kayak|canoa|remo|paddle|sup\b/, 'rowing'],
	[/hamaca|hammock|balc[oó]n|sala\b|lounge|deck/, 'weekend'], [/rancho|palapa|p[eé]rgola|sombra|gazebo/, 'umbrella'],
	[/ropa de cama|s[aá]bana|cama|habitaci|dormitor|bed|linen/, 'bed'], [/toalla|towel|ba[ñn]o|bath/, 'bath'],
	[/planta el[eé]ctrica|generador|energ[ií]a|luz|power|generator|solar/, 'flash_on'],
	[/\bbar\b|cantina|cocteler/, 'local_bar'],
	[/spa|sauna|temazcal|masaje|massage/, 'spa'], [/golf/, 'golf_course'], [/bicicleta|bike|bicycle/, 'directions_bike'],
	[/m[uú]sica|bocina|sonido|speaker|sound/, 'speaker'],
	[/accesible|silla de ruedas|wheelchair|accessible/, 'accessible'], 
	[/agua pura|purificada|filtrada|drinking water/, 'local_drink'], [/tienda|supermercado|store|shop/, 'local_convenience_store'],
	[/cocinera|chef|servicio a la|room service|mesero|limpieza diaria|housekeep/, 'room_service'], [/lago|\br[ií]o\b|\bmar\b|lake|river|\bsea\b/, 'beach_access'],
	[/wi-?fi|internet/, 'wifi'], [/piscina|alberca|pool/, 'pool'], [/jacuzzi|hot tub/, 'hot_tub'], [/cocina|kitchen/, 'kitchen'],
	[/aire acond|a\/c|air con/, 'ac_unit'], [/parqueo|estacionamiento|parking|garage/, 'local_parking'], [/gimnasio|gym/, 'fitness_center'],
	[/\btv\b|televis|netflix/, 'tv'], [/chimenea|fogata|churrasqu|parrilla|barbacoa|asador|bbq|grill|fire/, 'fire'], [/jard[ií]n|garden|bosque/, 'tree'],
	[/seguridad|garita|security/, 'shield'], [/playa|beach/, 'beach_access'], [/lavander|lavadora|laundry|washer/, 'local_laundry_service'],
	[/mascota|\bpets?\b/, 'pets'], [/desayuno|breakfast|caf[eé]|coffee/, 'free_breakfast'], [/agua caliente|ducha|shower/, 'shower'],
	[/fum|smok/, 'smoke_free'], [/ruido|silencio|m[uú]sica|fiesta|noise|quiet|part(y|ies)/, 'volume-off'], [/hu[eé]sped|visita|guest/, 'users']
];
const iconoTexto = (texto, generico) => (ICONOS_TEXTO.find(([re]) => re.test(String(texto).toLowerCase())) || [0, generico])[1];
const lineas = (texto) => String(texto || '').split('\n').map((x) => x.trim()).filter(Boolean);

// Lo que un huésped pregunta antes de reservar: horarios, cargos, mascotas, cómo llegar, reglas y cancelación.
// Reglas y cancelación: las de la casa o, si no tiene, las generales de Contenido → Textos. Cancelación: la política
// elegida, en el idioma de la página (admin/js/cancelacion.js), y la nota de la casa.
function antesDeReservar(p, enlace = '') {
	const t = TEXTOS[lng(p)];
	const v = p.vacacional || {};
	const d = datosVacacional(p);
	const precio = (x) => (x > 0 ? formatPrice(x, p.moneda, 'venta', lng(p)) : '');
	const nota = (icono, titulo, texto) => (texto ? `<p class="ficha-nota"><strong>${ic(icono)}${titulo}</strong>${esc(texto)}</p>` : '');
	const reglas = lineas(v.reglas || t.vacReglasGenerales);
	return `<section class="ficha-bloque">
						<h2${enlace ? ' class="con-preguntas"' : ''}>${ic('info-circle')}${t.vacAntes}${enlace}</h2>
						${facts([
		['clock-o', t.vacLlegada, fmt(t.vacCheckIn, { hora: d.checkIn })],
		['clock-o', t.vacSalida, fmt(t.vacCheckOut, { hora: d.checkOut })],
		['moon-o', t.fNochesMin, d.nochesMin > 1 ? fmt(t.vacNochesN, { n: d.nochesMin }) : t.vacNoche1],
		['pets', t.fMascotas, { si: t.vacMascotasSi, no: t.vacMascotasNo }[v.mascotas]],
		['brush', t.fLimpieza, precio(d.limpieza)],
		['shield', t.vacDeposito, precio(d.deposito)]
	])}
						${nota('directions_car', t.vacComoLlegar, v.comoLlegar)}
						${reglas.length ? `<div class="ficha-nota"><strong>${ic('list-ul')}${t.vacReglas}</strong><ul class="ficha-amenidades">${reglas.map((r) => `<li>${ic(iconoTexto(r, 'info-circle'))}${esc(r)}</li>`).join('')}</ul></div>` : ''}
						${nota('calendar-times-o', t.vacCancelacion, textoCancelacion(v.cancelacionPolitica, v.cancelacion, lng(p)) || t.vacCancelacionGeneral)}
					</section>`;
}

// Coordenadas a partir del enlace de Google Maps (…@14.6,-90.5… o …q=14.6,-90.5…).
function geoDe(mapa) {
	const m = /(?:@|[?&](?:q|ll|query)=)(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/.exec(String(mapa || ''));
	return m ? { '@type': 'GeoCoordinates', latitude: Number(m[1]), longitude: Number(m[2]) } : undefined;
}

export function orgId(ctx) {
	return `${ctx.siteUrl.replace(/\/$/, '')}/#organizacion`;
}

// schema.org/ItemAvailability de cada estado (los cerrados u ocultos: SoldOut).
const DISPONIBILIDAD_LD = { disponible: 'InStock', proximamente: 'PreOrder', reservada: 'LimitedAvailability' };

function listingLd(ctx, p) {
	const agent = ctx.agentsById && ctx.agentsById[p.agentId];
	const video = videoEmbedUrl(p.video);
	const vac = p.operacion === 'vacacional' && p.vacacional;
	const offer = {
		'@type': 'Offer',
		url: absUrl(ctx, propertyUrl(p)),
		price: precioVisible(p) || undefined,
		priceCurrency: p.moneda || 'USD',
		// Renta vacacional: el precio es por noche, antes de impuestos.
		priceSpecification: p.operacion === 'vacacional' && precioVisible(p)
			? { '@type': 'UnitPriceSpecification', price: p.precio, priceCurrency: p.moneda || 'USD', unitText: lng(p) === 'en' ? 'night' : 'noche', valueAddedTaxIncluded: false }
			: undefined,
		offeredBy: agent
			? { '@type': 'RealEstateAgent', name: agent.nombre, telephone: agent.telefono || undefined, worksFor: { '@id': orgId(ctx) } }
			: { '@id': orgId(ctx) },
		availability: `https://schema.org/${DISPONIBILIDAD_LD[p.estado] || (estadoDe(p).visibilidad === 'visible' ? 'InStock' : 'SoldOut')}`,
		businessFunction: p.operacion === 'renta' || p.operacion === 'vacacional' ? 'http://purl.org/goodrelations/v1#LeaseOut' : 'http://purl.org/goodrelations/v1#Sell'
	};
	return {
		'@context': 'https://schema.org',
		'@type': 'RealEstateListing',
		name: p.titulo,
		description: truncate(resumenSeo(p.descripcion), 300),
		url: absUrl(ctx, propertyUrl(p)),
		image: (p.fotos || []).map((f) => absUrl(ctx, f.url)),
		datePosted: p.createdAt || undefined,
		dateModified: p.updatedAt || undefined,
		inLanguage: lng(p),
		identifier: propertyCode(p),
		offers: offer,
		video: video ? { '@type': 'VideoObject', name: p.titulo, description: truncate(resumenSeo(p.descripcion), 200), embedUrl: video, thumbnailUrl: absUrl(ctx, firstPhoto(p)), uploadDate: p.updatedAt || p.createdAt || undefined } : undefined,
		about: {
			'@type': p.tipo === 'apartamento' ? 'Apartment' : p.tipo === 'casa' ? 'SingleFamilyResidence' : p.tipo === 'terreno' ? 'Place' : 'Accommodation',
			name: p.titulo,
			numberOfRooms: p.habitaciones || undefined,
			numberOfBedrooms: p.habitaciones || undefined,
			numberOfBathroomsTotal: p.banos || undefined,
			yearBuilt: p.anioConstruccion || undefined,
			floorSize: p.m2Construccion ? { '@type': 'QuantitativeValue', value: p.m2Construccion, unitCode: 'MTK' } : undefined,
			// Renta vacacional: cuántos caben, camas y mascotas (lo que filtra quien busca dónde quedarse).
			occupancy: huespedesDe(p) ? { '@type': 'QuantitativeValue', maxValue: huespedesDe(p), unitCode: 'C62' } : undefined,
			bed: vac && Number(p.vacacional.camas) > 0 ? { '@type': 'BedDetails', numberOfBeds: Number(p.vacacional.camas) } : undefined,
			petsAllowed: vac ? { si: true, no: false }[p.vacacional.mascotas] : undefined,
			amenityFeature: [
				...(p.amenidades || []).map((a) => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })),
				p.parqueos ? { '@type': 'LocationFeatureSpecification', name: lng(p) === 'en' ? 'Parking spaces' : 'Parqueos', value: p.parqueos } : null,
				p.m2Terreno ? { '@type': 'LocationFeatureSpecification', name: lng(p) === 'en' ? 'Lot size (m²)' : 'Terreno (m²)', value: p.m2Terreno } : null
			].filter(Boolean),
			geo: porNoche(p) ? undefined : geoDe(p.mapa),
			// Departamento según el municipio (util.mjs departamentoDe); si no se conoce, no se pone.
			address: { '@type': 'PostalAddress', streetAddress: (!porNoche(p) && direccionEsLugar(p.direccion) && p.direccion) || undefined, addressLocality: lugarDe(p), addressRegion: departamentoDe(p) || undefined, addressCountry: 'GT' }
		}
	};
}

export function autoSeoTitle(p) {
	return autoSeoTitleBase(p, lng(p) === 'en');
}

// El título para Google escrito en la ficha, si dice lo suficiente (30 letras o más); si no, el automático (mismo
// criterio que la descripción, abajo, y que la vista previa del panel: properties.js tituloCorto).
export function seoTitle(p) {
	const propio = p.seo && p.seo.titulo;
	return p._tituloUnico || (propio && String(propio).length >= 30 && propio) || autoSeoTitle(p);
}
// El título de una ficha que repetía el de otra: con su código (o su id) detrás del nombre, sin pasar del largo para
// Google (si no cabe, se quita lo de después de « | » y luego se acorta el nombre). Quién lo lleva no depende del orden
// en que llegan: build.mjs se lo da a la más nueva (por fecha de creación y, si empatan, por código).
export function tituloUnico(p, titulo, vistos) {
	const extra = p.codigo || String(p.id || '').slice(0, 6);
	const [base, ...resto] = titulo.split(' | ');
	let n = 0, out;
	do {
		const marca = ` · ${extra}${n ? `-${n}` : ''}`;
		out = [`${base}${marca}`, ...resto].join(' | ');
		if (out.length > TITULO_MAX) out = `${base}${marca}`;
		if (out.length > TITULO_MAX) out = `${recortar(base, TITULO_MAX - marca.length)}${marca}`;
	} while (vistos.has(out) && ++n < 50);
	return out;
}

// La descripción para Google de una casa: la escrita en la ficha si dice lo suficiente (70 letras o más); si no, la
// automática con los datos de la casa (precio, habitaciones, baños, personas o m²).
function seoDescription(p) {
	const t = TEXTOS[lng(p)];
	const propia = p.seo && p.seo.descripcion;
	return (propia && propia.length >= 70 && propia) || autoSeoDescripcion(p, price(p), [
		p.habitaciones && plural(p.habitaciones, t.habitacion, t.habitaciones),
		p.banos && plural(p.banos, t.bano, t.banos),
		// Renta vacacional: a quien busca dónde quedarse le importa cuántos caben, no los m².
		huespedesDe(p) ? (huespedesDe(p) === 1 ? t.vacHuesped1 : t.vacHuespedesN.replace('{n}', huespedesDe(p))) : p.m2Construccion && area(p.m2Construccion, lng(p))
	]);
}

function viewContentAttrs(p) {
	return `data-view-content='${esc(JSON.stringify({ content_ids: [p.id], content_name: p.titulo, content_type: 'home_listing', value: precioVisible(p), currency: p.moneda || 'USD' }))}'`;
}

function shareButtons(ctx, p) {
	const t = tr(ctx);
	const url = absUrl(ctx, propertyUrl(p));
	const text = `${p.titulo} – ${price(p)}`;
	return `<div class="share-buttons mb-3" aria-label="${t.compartir}">
						<span class="small text-black-50 me-1">${t.compartir}:</span>
						<a href="https://wa.me/?text=${esc(encodeURIComponent(`${text} ${url}`))}" target="_blank" rel="noopener" aria-label="${t.compartirWa}"><span class="icon-whatsapp"></span></a>
						<a href="https://www.facebook.com/sharer/sharer.php?u=${esc(encodeURIComponent(url))}" target="_blank" rel="noopener" aria-label="${t.compartirFb}"><span class="icon-facebook"></span></a>
						<button type="button" class="js-copy-link" data-url="${esc(url)}" aria-label="${t.copiarEnlace}"><span class="icon-link"></span></button>
					</div>`;
}

// ---------------------------------------------------------------- Renta vacacional
// Cuadro de reserva de la ficha: calendario, fechas, huéspedes y desglose. Las cuentas las hace
// js/calc-vacacional.js en el navegador. Aquí solo van datos públicos (precios al público por
// noche y fechas ocupadas); el costo del socio, la ganancia y el iCal viven en privado/socio.
const VAC_JS = '<script src="__VAC_BUNDLE__" defer></script>';
export function vacacionalVisible(p) {
	return Boolean(p && p.operacion === 'vacacional' && p.vacacional && Number(p.vacacional.base) > 0);
}
// El precio de viernes y sábado, cuando es distinto del de entre semana: el precio no lleva «desde» (no se negocia),
// así que lo que cambia se dice. js/vacacional.js lo pone al día con los precios de hoy.
function notaFinde(p, t) {
	const { base, finde } = datosVacacional(p).plan;
	const visible = finde > 0 && finde !== base;
	return `<span class="ficha-precio-nota vac-finde"${visible ? '' : ' hidden'}>${fmt(t.vacFinde, { precio: `<span data-out="finde">${esc(visible ? formatPrice(finde, p.moneda, 'venta', lng(p)) : '')}</span>` })}</span>`;
}

function datosVacacional(p) {
	const v = p.vacacional || {};
	const num = (x, d = 0) => (Number.isFinite(Number(x)) && Number(x) >= 0 ? Number(x) : d);
	const fecha = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? String(x) : '';
	const hora = (x, d) => /^\d{2}:\d{2}$/.test(String(x || '')) ? String(x) : d;
	return {
		plan: {
			base: num(v.base),
			finde: num(v.finde),
			tarifas: (v.tarifas || []).map((x) => ({ desde: fecha(x.desde), hasta: fecha(x.hasta), precio: num(x.precio) })).filter((x) => x.desde && x.hasta && x.precio > 0)
		},
		nochesMin: Math.max(1, Math.round(num(v.nochesMin, 1)) || 1),
		// Mínimos de noches por fechas (Navidad, Semana Santa…): los pone el socio o el equipo.
		minimos: (v.minimos || []).map((x) => ({ desde: fecha(x.desde), hasta: fecha(x.hasta), noches: Math.round(num(x.noches)) })).filter((x) => x.desde && x.hasta && x.desde <= x.hasta && x.noches > 1),
		huespedesMax: Math.max(1, Math.round(num(v.huespedesMax, 2)) || 1),
		limpieza: num(v.limpieza),
		deposito: num(v.deposito),
		checkIn: hora(v.checkIn, '15:00'),
		checkOut: hora(v.checkOut, '11:00'),
		// Fechas ocupadas: bloqueos del panel y reservas confirmadas.
		bloqueos: [...(v.bloqueos || []), ...(v.reservadas || [])].map((x) => ({ desde: fecha(x.desde), hasta: fecha(x.hasta) })).filter((x) => x.desde && x.hasta)
	};
}
function reservaBox(ctx, p) {
	const t = tr(ctx);
	const lang = ctx.lang || 'es';
	const d = datosVacacional(p);
	// Textos de la ficha por noche; los del chat viajan solo a /reserva/ (de ellos aquí solo hace falta «Ver tu reserva»).
	const textos = Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith('vac') && (!k.startsWith('vacChat') || k === 'vacChatVer')));
	const json = JSON.stringify({ ...d, moneda: p.moneda || 'USD', t: textos }).replace(/</g, '\\u003c');
	// Personas: sin número puesto (el cliente lo elige; si no, se lo salta sin verlo), salvo en una casa para 1 sola.
	const huespedes = (d.huespedesMax > 1 ? `<option value="" selected disabled>${t.vacCuantas}</option>` : '') + Array.from({ length: d.huespedesMax }, (_, i) => i + 1)
		.map((n) => `<option value="${n}"${d.huespedesMax === 1 ? ' selected' : ''}>${n === 1 ? t.vacHuesped1 : fmt(t.vacHuespedesN, { n })}</option>`).join('');
	return `<section class="lead-card vac-card" data-vacacional data-id="${esc(p.id)}" data-lang="${lang}" aria-labelledby="vac-titulo">
						<script type="application/json" class="vac-datos">${json}</script>
						<h2 id="vac-titulo" class="h5 mb-1">${ic('calendar')}${t.vacTitulo}</h2>
						<ol class="vac-guia" aria-label="${esc(t.vacPasos)}">
							<li data-paso="fechas"><button type="button">${ic('calendar')}<span>${t.vacPasoFechas}</span></button></li>
							<li data-paso="personas"><button type="button">${ic('users')}<span>${t.vacPasoPersonas}</span></button></li>
							<li data-paso="datos"><button type="button">${ic('user')}<span>${t.vacPasoDatos}</span></button></li>
						</ol>
						<div class="vac-fechas">
							<button type="button" class="vac-fecha" data-campo="llegada" aria-describedby="vac-ayuda">
								<span class="vac-fecha-label">${t.vacLlegada}</span>
								<strong class="vac-fecha-valor" data-out="llegada">${t.vacSinFecha}</strong>
								<span class="vac-fecha-hora">${fmt(t.vacCheckIn, { hora: d.checkIn })}</span>
							</button>
							<button type="button" class="vac-fecha" data-campo="salida" aria-describedby="vac-ayuda">
								<span class="vac-fecha-label">${t.vacSalida}</span>
								<strong class="vac-fecha-valor" data-out="salida">${t.vacSinFecha}</strong>
								<span class="vac-fecha-hora">${fmt(t.vacCheckOut, { hora: d.checkOut })}</span>
							</button>
						</div>
						<div class="vac-cal" role="group" aria-label="${esc(t.vacCalendario)}">
							<div class="vac-cal-cabecera">
								<button type="button" class="eq-flecha vac-cal-prev" aria-label="${esc(t.vacMesAnterior)}">${chevron(FLECHA_PREV)}</button>
								<h3 class="vac-cal-mes" aria-live="polite"></h3>
								<button type="button" class="eq-flecha vac-cal-next" aria-label="${esc(t.vacMesSiguiente)}">${chevron(FLECHA_NEXT)}</button>
							</div>
							<div class="vac-cal-cuerpo"></div>
						</div>
						<p class="vac-ayuda" id="vac-ayuda" role="status" aria-live="polite">${t.vacEligeLlegada}</p>
						<div class="vac-huespedes">
							<label class="form-label" for="vac-huespedes">${ic('users')}${t.vacHuespedes}</label>
							<select id="vac-huespedes" class="form-select" name="huespedes">${huespedes}</select>
						</div>
						<div class="vac-desglose" data-out="desglose" aria-live="polite" hidden></div>
						${leadForm({ origen: 'reserva', property: p, agentId: p.agentId, boton: t.vacSolicitar, icono: 'calendar', lang, mensaje: false })}
						<p class="vac-nota">${ic('info-circle')}${t.vacSinCobro}</p>
					</section>`;
}

// Tarjeta de venta y renta: mismo diseño que la de reserva (precio, acción y asesor en una sola).
function visitaBox(ctx, p, agent) {
	const t = tr(ctx);
	return `<section class="lead-card vac-card" id="ficha-form" aria-labelledby="visita-titulo">
						<h2 id="visita-titulo" class="h5 mb-1${hayPreguntas(ctx) ? ' con-preguntas' : ''}">${ic('calendar')}${t.agendaVisita}${enlacePreguntas(ctx)}</h2>
						<p class="vac-desde"><strong>${esc(price(p))}</strong>${precioAntes(p)}</p>
						<p class="vac-impuestos">${esc([enOperacion(p, t), p.zona].filter(Boolean).join(' · '))}</p>
						${leadForm({ origen: 'propiedad', property: p, agentId: p.agentId, boton: t.agendarVisita, icono: 'calendar', visita: true, lang: ctx.lang })}
						${agentBox(ctx, agent, p)}
					</section>`;
}

export function propertyPage(ctx, p) {
	const t = tr(ctx);
	const r = rt(ctx);
	const agent = ctx.agentsById[p.agentId];
	const fotos = (p.fotos && p.fotos.length) ? p.fotos : [{ url: firstPhoto(p) }];
	// Su zona y la página más específica de su zona (zona + operación, o zona + tipo + operación) si existen y se
	// indexan (landings.mjs `bastante`); una zona con pocas casas no se enlaza: sus casas ya están en el listado de arriba.
	const indexable = (x) => (x && x.indexable ? x : null);
	const zona = p.zona ? indexable(buscar(ctx.plan || [], 'zona', { zona: p.zona })) : null;
	const fina = p.zona ? indexable(paginaDeZona(ctx.plan || [], p.zona, p.operacion, p.tipo)) : null;
	const crumbs = [{ name: t.inicio, url: r.inicio }, { name: t.propiedades, url: r.propiedades },
		zona && { name: p.zona, url: zona.url }, fina && fina !== zona && { name: fina.opts ? fina.opts.heading : p.zona, url: fina.url },
		{ name: p.titulo, url: propertyUrl(p) }].filter(Boolean);
	const video = videoEmbedUrl(p.video);
	const mapa = p.mapa && !porNoche(p) ? mapEmbedUrl(p.mapa) : '';
	// Vendida o rentada: la página sigue en su enlace con el aviso y propiedades parecidas.
	const cerrada = estadoDe(p).visibilidad === 'cerrada';
	const esVac = vacacionalVisible(p) && !cerrada;
	const related = parecidas(ctx, p, cerrada ? 6 : 3);
	const waMsg = fmt(cerrada ? t.msgWaCerrada : t.msgWaFicha, { titulo: p.titulo, url: absUrl(ctx, propertyUrl(p)) });
	const waCerrada = cerrada ? whatsappLink(ctx.site.contacto.whatsapp, waMsg) : '';
	const aviso = cerrada ? `<section class="ficha-aviso" aria-labelledby="ficha-aviso-titulo">
				<span class="ficha-aviso-icono" aria-hidden="true">${ic('key')}</span>
				<div class="ficha-aviso-texto">
					<p class="ficha-aviso-titular" id="ficha-aviso-titulo">${p.estado === 'rentada' ? t.avisoRentada : t.avisoVendida}</p>
					<p>${t.avisoCerradaTexto}</p>
					<div class="ficha-aviso-acciones">
						${related.length ? `<a href="#similares" class="btn btn-primary">${ic('th-large')}${t.verSimilares}</a>` : `<a href="${r.propiedades}" class="btn btn-primary">${ic('search')}${t.verPropiedades}</a>`}
						${waCerrada ? `<a href="${esc(waCerrada)}" class="btn btn-outline-primary" target="_blank" rel="noopener" data-track="Contact">${ic('whatsapp')}WhatsApp</a>` : ''}
					</div>
				</div>
			</section>` : '';

	// Barra fija de celular: la acción principal con texto y el resto solo con ícono.
	const waFicha = whatsappLink((agent && agent.whatsapp) || ctx.site.contacto.whatsapp, waMsg);
	const tel = telLink(ctx);
	const barra = `<div class="ficha-barra d-lg-none">
		<a href="#${esVac ? 'vac-titulo' : 'ficha-form'}" class="btn btn-primary">${ic(cerrada ? 'envelope-o' : 'calendar')}${esVac ? t.vacReservar : cerrada ? t.quieroInfo : t.agendarVisita}</a>
		${waFicha && !esVac ? `<a href="${esc(waFicha)}" class="btn btn-success btn-ico" target="_blank" rel="noopener" data-track="Contact" aria-label="WhatsApp">${ic('whatsapp')}</a>` : ''}
		${tel ? `<a href="${tel}" class="btn btn-outline-primary btn-ico" data-track="Contact" aria-label="${t.llamar}">${ic('phone')}</a>` : ''}
		<button type="button" class="btn btn-outline-primary btn-ico js-copy-link" data-compartir data-url="${esc(absUrl(ctx, propertyUrl(p)))}" aria-label="${t.compartir}">${ic('share-alt')}</button>
		${esVac && hayPreguntas(ctx) ? botonPreguntas(ctx, 'btn-outline-primary') : ''}
	</div>`;

	const lugar = lugarDe(p);
	const datosClave = [
		[esVac ? datosVacacional(p).huespedesMax : '', t.vacHuespedes, 'users'],
		[esVac ? p.vacacional.camas : '', t.fCamas, 'airline_seat_individual_suite'],
		[p.habitaciones, t.fHabitaciones, 'bed'],
		[p.banos, t.fBanos, 'bath'],
		[p.parqueos, t.fParqueos, 'car'],
		[p.m2Construccion ? area(p.m2Construccion, lng(p)) : '', t.fConstruccion, 'construccion'],
		[p.m2Terreno ? areaTerreno(p.m2Terreno, lng(p)) : '', t.fTerreno, 'terreno']
	].filter(([v]) => v);
	const visibles = fotos;
	const galeria = `<div class="ficha-galeria-wrap">
	<section class="ficha-galeria ficha-galeria-${Math.min(fotos.length, 5)}" aria-label="${t.galeriaFotos}">
		${visibles.map((f, i) => `<button type="button" class="ficha-foto" data-index="${i}" aria-label="${t.verFoto} ${i + 1}">
			${imgFoto(f.url, { alt: photoAlt(p, i), sizes: sizesGaleria(fotos.length, i), prioridad: !i })}
		</button>`).join('')}
	</section>
	${cerrada ? `<span class="ficha-sello">${ic('key')}${esc(estadoLabel(p))}</span>` : ''}
	${fotos.length > 1 ? `<button type="button" class="ficha-ver-todas" data-index="0">${ic('camera')}${fmt(t.verFotosN, { n: fotos.length })}</button>
	<button type="button" class="eq-flecha eq-flecha-sobre eq-flecha-prev ficha-flecha" aria-label="${t.anteriorFoto}">${chevron(FLECHA_PREV)}</button>
	<button type="button" class="eq-flecha eq-flecha-sobre eq-flecha-next ficha-flecha" aria-label="${t.siguienteFoto}">${chevron(FLECHA_NEXT)}</button>` : ''}
	</div>
	<dialog class="ficha-lightbox" id="ficha-lightbox" aria-label="${t.galeriaFotos}">
		<button type="button" class="flb-cerrar" aria-label="${t.cerrar}">${ic('close')}</button>
		<button type="button" class="flb-prev" aria-label="${t.anteriorFoto}">${ic('chevron-left')}</button>
		<figure><img alt=""><figcaption></figcaption></figure>
		<button type="button" class="flb-next" aria-label="${t.siguienteFoto}">${ic('chevron-right')}</button>
		<div class="flb-fotos" hidden>${fotos.map((f, i) => `<span data-src="${esc(f.url)}" data-alt="${esc(photoAlt(p, i))}"></span>`).join('')}</div>
	</dialog>`;

	// Precio, acción y asesor (la casa por noche no muestra asesor: la atiende su anfitrión por la reserva).
	// En renta vacacional va justo después del precio y los datos, para que en
	// celular el calendario quede arriba; en computadora sigue siendo la columna derecha.
	const lateral = `<aside class="col-lg-4">
					<div class="ficha-contacto${esVac ? '' : ' ficha-contacto-corta'}">
						${esVac ? reservaBox(ctx, p) : cerrada
							? agentBox(ctx, agent, p) + `<div class="lead-card" id="ficha-form">${leadForm({ origen: 'propiedad', property: p, agentId: p.agentId, titulo: t.buscasParecida, boton: t.quieroInfo, lang: ctx.lang, mensaje: waMsg })}</div>`
							: visitaBox(ctx, p, agent)}
						${shareButtons(ctx, p)}
					</div>
				</aside>`;

	// Migas cortas: sin el título (el h1 lo dice justo abajo); completas en los datos para Google (breadcrumbLd).
	const body = `
	${galeria}
	<div class="ficha">
		<div class="container">
			<nav aria-label="breadcrumb" class="ficha-migas">
				<ol class="breadcrumb">${crumbs.slice(0, -1).map((c, i) => `<li class="breadcrumb-item"><a href="${esc(c.url)}">${i === 0 ? ic('home') : ''}${esc(c.name)}</a></li>`).join('')}</ol>
			</nav>
			${aviso}
			<div class="row justify-content-between${esVac ? ' ficha-vac' : ''}">
				<div class="col-lg-7">
					<header class="ficha-cabecera">
						<p class="ficha-tipo">${esc(tipoLabel(p))}${cerrada ? '' : ` · ${enOperacion(p, t)}${estadoLabel(p) && p.estado && p.estado !== 'disponible' ? ` · ${esc(estadoLabel(p))}` : ''}`}</p>
						<h1 class="ficha-titulo">${esc(p.titulo)}</h1>
						${lugar ? `<p class="ficha-lugar">${ic('map-marker')}${zona && lugar.startsWith(p.zona) ? `<a href="${zona.url}">${esc(p.zona)}</a>${esc(lugar.slice(p.zona.length))}` : esc(lugar)}</p>` : ''}
						${cerrada ? '' : esVac ? `<div class="ficha-precio-fila"><p class="ficha-precio">${esc(price(p))}${precioAntes(p)}</p>${notaFinde(p, t)}<span class="ficha-precio-nota">${t.vacImpuestosCorto}</span></div>` : `<p class="ficha-precio">${esc(price(p))}${precioAntes(p)}</p>`}
					</header>
					${datosClave.length ? `<ul class="ficha-datos" data-n="${datosClave.length}">${datosClave.map(([v, k, i]) => `<li>${ic(i)}<strong>${esc(v)}</strong><span>${k}</span></li>`).join('')}</ul>` : ''}
					${esVac ? `</div>
				${lateral}
				<div class="col-lg-7">` : ''}
					<section class="ficha-bloque">
						<h2>${ic('file-text-o')}${t.descripcion}</h2>
						<div class="prop-description">${md(ctx, p.descripcion, 3)}</div>
					</section>
					${(p.amenidades || []).length ? `<section class="ficha-bloque">
						<h2>${ic('check-square-o')}${t.amenidades}</h2>
						<ul class="ficha-amenidades">${p.amenidades.map((a) => `<li>${ic(iconoTexto(a, 'check'))}${esc(a)}</li>`).join('')}</ul>
					</section>` : ''}
					<section class="ficha-bloque">
						<h2>${ic('list-ul')}${t.caracteristicas}</h2>
						${factsList(p)}
					</section>
					${esVac ? antesDeReservar(p, enlacePreguntas(ctx)) : ''}
					${video ? `<section class="ficha-bloque"><h2>${ic('play-circle')}${t.video}</h2><div class="ratio ratio-16x9"><iframe src="${esc(video)}" title="${t.videoDe} ${esc(p.titulo)}" loading="lazy" allowfullscreen></iframe></div></section>` : ''}
					${mapa ? `<section class="ficha-bloque"><h2>${ic('map-marker')}${t.ubicacion}</h2><div class="ratio ratio-16x9"><iframe src="${esc(mapa)}" title="${t.mapaDe} ${esc(p.titulo)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div></section>` : ''}
					${!cerrada && mortgageCalculator(ctx, p) ? `<section class="ficha-bloque">${mortgageCalculator(ctx, p)}</section>` : ''}
					${!cerrada ? rentaCalculator(ctx, p) : ''}
				</div>
${esVac ? '' : lateral}
			</div>
		</div>
	</div>
	${related.length ? `<div class="section ficha-similares" id="similares">
		<div class="container">
			<h2 class="heading mb-5">${ic('th-large')}${t.similares}</h2>
			<div class="row rejilla-tarjetas">${related.map((o) => `<div class="col-md-6 col-lg-4">${propertyCard(o)}</div>`).join('')}</div>
		</div>
	</div>` : ''}
	${barra}`;

	return layout(ctx, {
		path: propertyUrl(p),
		alternates: p._alternates,
		preloadImage: firstPhoto(p),
		preloadSizes: sizesGaleria((p.fotos || []).length, 0),
		title: seoTitle(p),
		description: seoDescription(p),
		noindex: esDePrueba(p),
		image: firstPhoto(p),
		imageAlt: photoAlt(p),
		ogType: 'article',
		jsonLd: [listingLd(ctx, p), breadcrumbLd(ctx, crumbs)],
		bodyAttrs: cerrada ? 'class="pagina-ficha pagina-ficha-cerrada"' : `class="pagina-ficha" ${viewContentAttrs(p)}`,
		waMensaje: waMsg,
		waReserva: esVac,
		preguntasNoche: esVac,
		extraJs: esVac ? VAC_JS : !cerrada && rentaVisible(p) ? RENTA_JS : ''
	}, body);
}

// Propiedades parecidas que sí se ofrecen: primero misma zona y operación, luego cualquiera de las dos.
// Las casas por noche solo se sugieren entre ellas: quien busca dónde quedarse no busca comprar, ni al revés.
function parecidas(ctx, p, n) {
	const puntos = (o) => (o.zona === p.zona ? 2 : 0) + (o.operacion === p.operacion ? 1 : 0) + (o.tipo === p.tipo ? 0.5 : 0);
	return ctx.properties
		.filter((o) => o.id !== p.id && porNoche(o) === porNoche(p) && (o.zona === p.zona || o.operacion === p.operacion))
		.map((o, i) => [o, puntos(o), i])
		.sort((a, b) => b[1] - a[1] || a[2] - b[2])
		.slice(0, n)
		.map(([o]) => o);
}

// Propiedad pausada o retirada: su enlace no da error, pero no muestra fotos, precio ni datos,
// y Google no la indexa. Ofrece propiedades parecidas y contacto.
export function propertyGonePage(ctx, p) {
	const t = tr(ctx);
	const r = rt(ctx);
	const related = parecidas(ctx, p, 6);
	const waMsg = fmt(t.msgWaCerrada, { titulo: p.titulo, url: absUrl(ctx, propertyUrl(p)) });
	const wa = whatsappLink(ctx.site.contacto.whatsapp, waMsg);
	const body = `
	${pageHero(ctx, t.noDisponibleTitulo, ctx.site.hero.imagenes[0] || '/images/hero_bg_1.webp', [{ name: t.inicio, url: r.inicio }, { name: t.propiedades, url: r.propiedades }, { name: p.titulo, url: propertyUrl(p) }])}
	<div class="section ficha-no-disponible">
		<div class="container">
			<section class="ficha-aviso ficha-aviso-retirada" aria-labelledby="ficha-aviso-titulo">
				<span class="ficha-aviso-icono" aria-hidden="true">${ic('info-circle')}</span>
				<div class="ficha-aviso-texto">
					<h2 id="ficha-aviso-titulo">${esc(p.titulo)}</h2>
					<p>${t.noDisponibleTexto}</p>
					<div class="ficha-aviso-acciones">
						<a href="${r.propiedades}" class="btn btn-primary">${ic('search')}${t.verPropiedades}</a>
						${wa ? `<a href="${esc(wa)}" class="btn btn-outline-primary" target="_blank" rel="noopener" data-track="Contact">${ic('whatsapp')}WhatsApp</a>` : ''}
					</div>
				</div>
			</section>
		</div>
	</div>
	${related.length ? `<div class="section ficha-similares" id="similares">
		<div class="container">
			<h2 class="heading mb-5">${ic('th-large')}${t.similares}</h2>
			<div class="row rejilla-tarjetas">${related.map((o) => `<div class="col-md-6 col-lg-4">${propertyCard(o)}</div>`).join('')}</div>
		</div>
	</div>` : ''}`;
	return layout(ctx, {
		path: propertyUrl(p),
		title: `${t.noDisponibleTitulo} | ${ctx.site.general.nombreCorto}`,
		description: t.noDisponibleTexto,
		noindex: true,
		waMensaje: waMsg
	}, body);
}

// ---------------------------------------------------------------- VIP

export function vipIndexPage(ctx, entrada = null) {
	const t = tr(ctx);
	const r = rt(ctx);
	const vips = ctx.properties.filter((p) => p.vip);
	const L = (ctx.site.listados && ctx.site.listados.vip) || {};
	const crumbs = [{ name: t.inicio, url: r.inicio }, { name: t.propiedadesVip, url: r.vip }];
	const body = `
	${pageHero(ctx, L.h1 || t.propiedadesVip, vips[0] ? firstPhoto(vips[0]) : '/images/hero_bg_2.webp', crumbs)}
	<div class="section">
		<div class="container">
			<div class="row justify-content-center text-center mb-5">
				<div class="col-lg-7">
					<p class="text-black-50">${esc(L.intro || t.vipIntro)}</p>
				</div>
			</div>
			<div class="row">
				${vips.length ? vips.map((p) => `<div class="col-md-6 mb-5">
					<a class="vip-card" href="${propertyUrl(p)}">
						${imgFoto(firstPhoto(p), { alt: photoAlt(p), sizes: '(max-width: 767px) 100vw, 50vw', aspecto: [16, 10] })}
						<span class="vip-card-body">
							<span class="prop-badge prop-badge-vip">VIP</span>
							<span class="vip-card-title">${esc((p.vipLanding && p.vipLanding.titular) || p.titulo)}</span>
							<span class="vip-card-meta">${ic('map-marker')}${esc(lugarDe(p))}${precioVisible(p) ? ` · ${esc(price(p))}` : ''}</span>
						</span>
					</a>
				</div>`).join('\n') : `<p class="text-center text-black-50">${t.vipPronto} <a href="${r.contacto}">${t.contactanos}</a> ${t.paraConocerlas}</p>`}
			</div>
		</div>
	</div>`;
	return layout(ctx, {
		path: r.vip,
		alternates: entrada ? entrada.alternates || null : ctx.enActivo ? { es: '/vip/', en: '/en/luxury/' } : null,
		title: L.titulo || `${t.vipTitulo} | ${ctx.site.general.nombreCorto}`,
		description: L.descripcion || t.vipDesc,
		// «Muy pronto»: sin propiedades VIP no se indexa ni va al sitemap (igual que un listado vacío).
		noindex: !vips.length,
		jsonLd: [breadcrumbLd(ctx, crumbs)]
	}, body);
}

// Galería VIP sin huecos con cualquier número de fotos (css/vip.css): la primera, grande; las demás llenan el alto de
// la grande y las filas de abajo, y la última fila se reparte entera. Computadora: 4 columnas (la grande, 2×2);
// celular: 2 columnas (la grande a lo ancho). Clases: vg-d2 / vg-d4 = 2 o 4 columnas, vg-dr2 = 2 filas, vg-m2 = 2 columnas en celular.
export function celdaGaleriaVip(i, n) {
	if (i === 0) return ' is-wide';
	const m = n - 1; // miniaturas
	const c = [];
	if (m === 1) c.push('vg-d2', 'vg-dr2');
	else if (m === 2) c.push('vg-d2');
	else if (m === 3 && i === 3) c.push('vg-d2');
	else if (m > 4 && i > 4) {
		const resto = (m - 4) % 4; // fotos en la última fila de abajo
		const enUltima = resto && i > m - resto;
		if (enUltima && resto === 1) c.push('vg-d4');
		else if (enUltima && resto === 2) c.push('vg-d2');
		else if (enUltima && resto === 3 && i === m) c.push('vg-d2');
	}
	if (m % 2 && i === m) c.push('vg-m2');
	return c.length ? ` ${c.join(' ')}` : '';
}

export function vipLandingPage(ctx, p) {
	const s = ctx.site;
	const t = tr(ctx);
	const r = rt(ctx);
	const v = p.vipLanding || {};
	const agent = ctx.agentsById[p.agentId];
	const fotos = (p.fotos && p.fotos.length) ? p.fotos : [{ url: firstPhoto(p) }];
	const portada = v.portada || firstPhoto(p);
	const video = videoEmbedUrl(v.video || p.video);
	const mapa = !porNoche(p) && (v.mapa || p.mapa) ? mapEmbedUrl(v.mapa || p.mapa) : '';
	const precio = price(p);
	const waNumber = (agent && agent.whatsapp) || s.contacto.whatsapp;
	const wa = whatsappLink(waNumber, fmt(t.msgWaVip, { titulo: p.titulo, url: absUrl(ctx, propertyUrl(p)) }));
	const cta = v.ctaTexto || t.agendarPrivada;
	const crumbs = [{ name: t.inicio, url: r.inicio }, { name: t.propiedadesVip, url: r.vip }, { name: p.titulo, url: propertyUrl(p) }];
	const facts = [
		['icon-bed', p.habitaciones, t.fHabitaciones],
		['icon-bath', p.banos, t.fBanos],
		['icon-car', p.parqueos, t.fParqueos],
		['icon-construccion', p.m2Construccion && area(p.m2Construccion, ctx.lang), t.fConstruccion],
		['icon-terreno', p.m2Terreno && areaTerreno(p.m2Terreno, ctx.lang), t.fTerreno],
		// La ciudad debajo de la zona solo si dice algo más (San Miguel Dueñas / San Miguel Dueñas no).
		['icon-map-marker', p.zona, (p.ciudad && p.ciudad !== p.zona && p.ciudad) || t.ubicacion]
	].filter(([, val]) => val);
	// «Lo que la hace única» no repite las amenidades: sale el punto que dice algo que la lista de abajo no dice.
	const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
	const ams = (p.amenidades || []).map(norm).filter((a) => a.length > 3);
	const puntos = (v.puntosClave || []).filter((x) => !ams.some((a) => norm(x).includes(a)));

	const body = `
	<header class="vip-header">
		<div class="container d-flex align-items-center justify-content-between">
			<a href="${r.inicio}" class="vip-logo"><img src="${esc(s.general.logo)}" alt="${esc(s.general.nombre)}" width="340" height="82"></a>
			<div class="d-flex gap-2">
				${ctx.altLang && p._alternates ? `<a href="${esc(ctx.altLang(propertyUrl(p), p))}" class="btn btn-sm btn-outline-light">${ic('globe')}${t.otroIdioma}</a>` : ''}
				<a href="${r.vip}" class="btn btn-sm btn-outline-light d-none d-md-inline-block">${ic('diamond')}${t.masVip}</a>
				${wa ? `<a href="${esc(wa)}" class="btn btn-sm btn-light d-none d-md-inline-flex" target="_blank" rel="noopener" data-track="Contact"><span class="icon-whatsapp me-1"></span> WhatsApp</a>` : ''}
			</div>
		</div>
	</header>

	<section class="vip-hero" style="${bgStyle(ctx, portada)}">
		<div class="vip-hero-inner container">
			<span class="vip-eyebrow">${ic('diamond')}${t.propiedadExclusiva} · ${esc(lugarDe(p))}</span>
			<h1>${esc(v.titular || p.titulo)}</h1>
			${v.subtitular ? `<p class="vip-sub">${esc(v.subtitular)}</p>` : ''}
			<p class="vip-price">${esc(precio)}</p>
			<div class="d-flex flex-wrap gap-3">
				<a href="#vip-contacto" class="btn btn-vip btn-lg">${ic('calendar')}${esc(cta)}</a>
				${wa ? `<a href="${esc(wa)}" class="btn btn-outline-light btn-lg" target="_blank" rel="noopener" data-track="Contact"><span class="icon-whatsapp me-1"></span> ${t.hablarAsesor}</a>` : ''}
			</div>
		</div>
	</section>

	${facts.length ? `<section class="vip-facts">
		<div class="container">
			<ul style="--n:${facts.length}">
				${facts.map(([icon, val, label]) => `<li><span class="${icon}"></span><strong>${esc(val)}</strong><small>${esc(label)}</small></li>`).join('')}
			</ul>
		</div>
	</section>` : ''}

	<section class="vip-section">
		<div class="container">
			<div class="row g-4 g-lg-5 align-items-start">
				<div class="col-lg-7" data-aos="fade-up">
					<h2 class="vip-h2">${t.laPropiedad}</h2>
					<div class="vip-text">${md(ctx, p.descripcion, 3)}</div>
				</div>
				${puntos.length ? `<div class="col-lg-5" data-aos="fade-up" data-aos-delay="150">
					<div class="vip-highlights">
						<h3>${ic('star')}${t.unica}</h3>
						<ul>${puntos.map((h) => `<li><span class="icon-check"></span>${esc(h)}</li>`).join('')}</ul>
					</div>
				</div>` : ''}
			</div>
		</div>
	</section>

	${fotos.length > 1 ? `<section class="vip-section vip-dark">
		<div class="container">
			<h2 class="vip-h2">${t.galeria}</h2>
			<div class="vip-gallery">
				${fotos.map((f, i) => `<button type="button" class="vip-gallery-item${celdaGaleriaVip(i, fotos.length)}" data-index="${i}" aria-label="${t.verFoto} ${i + 1}">${imgFoto(f.url, { alt: photoAlt(p, i), sizes: i ? '(max-width: 767px) 50vw, 33vw' : '(max-width: 767px) 100vw, 67vw' })}</button>`).join('\n')}
			</div>
		</div>
	</section>
	<dialog class="vip-lightbox" id="vip-lightbox" aria-label="${t.galeriaFotos}">
		<button type="button" class="vip-lb-close" aria-label="${t.cerrar}">${ic('close')}</button>
		<button type="button" class="vip-lb-prev" aria-label="${t.anterior}">${ic('chevron-left')}</button>
		<img alt="">
		<button type="button" class="vip-lb-next" aria-label="${t.siguiente}">${ic('chevron-right')}</button>
	</dialog>` : ''}

	${video ? `<section class="vip-section">
		<div class="container">
			<h2 class="vip-h2">${t.video}</h2>
			<div class="ratio ratio-16x9 vip-video"><iframe src="${esc(video)}" title="${t.videoDe} ${esc(p.titulo)}" loading="lazy" allowfullscreen></iframe></div>
		</div>
	</section>` : ''}

	${(p.amenidades || []).length ? `<section class="vip-section bg-light">
		<div class="container">
			<h2 class="vip-h2">${t.amenidades}</h2>
			<ul class="vip-amenities">${p.amenidades.map((a) => `<li><span class="icon-check"></span>${esc(a)}</li>`).join('')}</ul>
		</div>
	</section>` : ''}

	${mapa ? `<section class="vip-section">
		<div class="container">
			<h2 class="vip-h2">${esc(lugarDe(p))}</h2>
			<div class="ratio ratio-21x9 vip-map"><iframe src="${esc(mapa)}" title="${t.mapaDe} ${esc(p.titulo)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
		</div>
	</section>` : ''}

	<section class="vip-section vip-contact" id="vip-contacto">
		<div class="container">
			<div class="row g-4 g-lg-5 align-items-center">
				<div class="col-lg-5">
					<h2 class="vip-h2">${esc(cta)}</h2>
					<p class="mb-4">${t.vipContactoTexto}</p>
					${agent ? `<div class="vip-agent">
						<img src="${esc(agent.foto || '/images/person_1-min.webp')}" alt="${esc(agent.nombre)}" loading="lazy" width="64" height="64">
						<div><strong>${esc(agent.nombre)}</strong><small>${esc(agent.cargo || t.asesorInmobiliario)}</small></div>
					</div>` : ''}
				</div>
				<div class="col-lg-6 offset-lg-1">
					<div class="lead-card">${leadForm({ origen: 'vip', property: p, agentId: p.agentId, boton: cta, visita: true, lang: ctx.lang })}</div>
				</div>
			</div>
		</div>
	</section>

	<footer class="vip-footer">
		<div class="container d-flex flex-wrap justify-content-between gap-3">
			<span>&copy; ${new Date().getFullYear()} ${esc(s.general.nombre)}</span>
			<span><a href="${r.inicio}">${t.inicio}</a> · <a href="${r.propiedades}">${t.propiedades}</a> · <a href="${r.vip}">VIP</a></span>
		</div>
	</footer>

	<div class="vip-sticky-cta d-md-none">
		<a href="#vip-contacto" class="btn btn-vip">${ic('calendar')}${esc(cta)}</a>
		${wa ? `<a href="${esc(wa)}" class="btn btn-success" target="_blank" rel="noopener" data-track="Contact" aria-label="WhatsApp"><span class="icon-whatsapp"></span></a>` : ''}
	</div>`;

	return layout(ctx, {
		path: propertyUrl(p),
		alternates: p._alternates,
		preloadImage: portada,
		// Para Google, lo mismo que una ficha: el título de la casa y la descripción con precio y datos (el titular es
		// para la portada y no dice qué se vende ni dónde).
		title: seoTitle(p),
		description: seoDescription(p),
		noindex: esDePrueba(p),
		image: portada,
		ogType: 'article',
		bare: true,
		jsonLd: [listingLd(ctx, p), breadcrumbLd(ctx, crumbs)],
		bodyAttrs: `class="vip-page" ${viewContentAttrs(p)}`,
		waMensaje: fmt(t.msgWaVip, { titulo: p.titulo, url: absUrl(ctx, propertyUrl(p)) })
	}, body);
}

// ---------------------------------------------------------------- Páginas de contenido

// Página «Vende o renta tu propiedad»: el formulario corto se abre debajo del botón, sin salir de la página.
const VENDE = '/vende-tu-propiedad/';
function vendeForm(ctx) {
	return `<details class="vende text-center">
		<summary class="btn btn-primary btn-lg">${ic('home')}${tr(ctx).vendeBoton}</summary>
		<div class="lead-card text-start">${leadForm({ origen: 'vende', corto: true, lang: ctx.lang })}</div>
	</details>`;
}

export function contentPage(ctx, page) {
	const crumbs = [{ name: tr(ctx).inicio, url: rt(ctx).inicio }, { name: page.titulo, url: page.url }];
	const body = `
	${pageHero(ctx, page.titulo, page.imagen || ctx.site.hero.imagenes[0] || '/images/hero_bg_1.webp', crumbs)}
	<div class="section">
		<div class="container">
			<div class="row justify-content-center">
				<article class="col-lg-8 content-page">${md(ctx, page.contenido)}
					${((page._alternates && page._alternates.es) || page.url) === VENDE ? vendeForm(ctx) : ''}</article>
			</div>
		</div>
	</div>`;
	return layout(ctx, {
		path: page.url,
		alternates: page._alternates,
		title: (page.seo && page.seo.titulo) || `${page.titulo} | ${ctx.site.general.nombreCorto}`,
		description: (page.seo && page.seo.descripcion) || stripMarkdown(page.contenido),
		image: page.imagen,
		jsonLd: [breadcrumbLd(ctx, crumbs), faqLd(page)].filter(Boolean)
	}, body);
}

// Página de la calculadora de renta (/calculadora-de-renta/, /en/rental-calculator/).
const RENTA_JS = '<script src="__RENTA_BUNDLE__" defer></script>';
export function rentalCalculatorPage(ctx) {
	const t = tr(ctx);
	const url = rt(ctx).calculadora;
	const crumbs = [{ name: t.inicio, url: rt(ctx).inicio }, { name: t.rentaPagTitulo, url }];
	const body = `
	${pageHero(ctx, t.rentaPagTitulo, ctx.site.hero.imagenes[0] || '/images/hero_bg_1.webp', crumbs)}
	<div class="section renta-pagina">
		<div class="container">
			<div class="row justify-content-center g-4 g-lg-5">
				<div class="col-lg-7">
					<p class="renta-intro renta-intro-lg">${t.rentaPagLead}</p>
					${rentaWidget(ctx)}
				</div>
				<aside class="col-lg-5 col-xl-4">
					<div class="lead-card renta-lead">
						${leadForm({ origen: 'calculadora', titulo: t.rentaPagForm, lang: ctx.lang || 'es' })}
						<p class="renta-nota mb-0 mt-3">${t.rentaPagFormTexto}</p>
					</div>
				</aside>
			</div>
		</div>
	</div>`;
	return layout(ctx, {
		path: url,
		alternates: ctx.enActivo ? { es: RUTAS.es.calculadora, en: RUTAS.en.calculadora } : undefined,
		title: `${t.rentaPagMeta} | ${ctx.site.general.nombreCorto}`,
		description: t.rentaPagDesc,
		jsonLd: [breadcrumbLd(ctx, crumbs)],
		extraJs: RENTA_JS
	}, body);
}

// Con las preguntas aprobadas (page._preguntas, del build), sus datos salen de ellas; si no, de los «##» del texto.
function faqLd(page) {
	if (!/preguntas|faq/i.test(page.slug || page.url || '')) return null;
	const items = page._preguntas ? page._preguntas.map((q) => ({ pregunta: q.p, respuesta: q.r })) : String(page.contenido || '').split(/^##\s+/m).slice(1).map((bloque) => {
		const [pregunta, ...resto] = bloque.split('\n');
		return { pregunta: pregunta.trim(), respuesta: stripMarkdown(resto.join('\n')).trim() };
	}).filter((x) => x.pregunta.endsWith('?') && x.respuesta);
	if (items.length < 2) return null;
	return {
		'@context': 'https://schema.org',
		'@type': 'FAQPage',
		mainEntity: items.map((x) => ({ '@type': 'Question', name: x.pregunta, acceptedAnswer: { '@type': 'Answer', text: x.respuesta } }))
	};
}

// ---------------------------------------------------------------- Blog

function postDate(post, ctx) {
	const d = new Date(post.fecha ? `${post.fecha}T12:00:00` : post.createdAt || Date.now());
	return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(tr(ctx).dateLocale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Guatemala' });
}

export function blogIndexPage(ctx) {
	const t = tr(ctx);
	const L = (ctx.site.listados && ctx.site.listados.blog) || {};
	const crumbs = [{ name: t.inicio, url: rt(ctx).inicio }, { name: t.blog, url: rt(ctx).blog }];
	const body = `
	${pageHero(ctx, L.h1 || 'Blog', ctx.site.hero.imagenes[1] || ctx.site.hero.imagenes[0] || '/images/hero_bg_2.webp', crumbs)}
	<div class="section">
		<div class="container">
			<div class="row rejilla-tarjetas">
				${ctx.posts.length ? ctx.posts.map((post) => `<div class="col-md-6 col-lg-4">
					<article class="post-card">
						<a href="${esc(post.url)}" class="post-card-img">${imgFoto(post.imagen || '/images/hero_bg_1.webp', { alt: post.titulo, sizes: SIZES_TARJETA, anchos: [480, 800], aspecto: [16, 9] })}</a>
						<div class="post-card-body">
							<time class="small text-black-50" datetime="${esc(post.fecha || '')}">${ic('calendar')}${esc(postDate(post, ctx))}</time>
							<h2 class="h5 mt-2"><a href="${esc(post.url)}">${esc(post.titulo)}</a></h2>
							<p class="text-black-50 small">${esc(truncate(post.resumen || stripMarkdown(post.contenido), 150))}</p>
							<a href="${esc(post.url)}" class="small fw-semibold post-card-mas">${t.leerMas}<span class="visually-hidden">: ${esc(post.titulo)}</span>${ic('arrow-right', true)}</a>
						</div>
					</article>
				</div>`).join('\n') : `<p class="text-center text-black-50">${t.blogPronto}</p>`}
			</div>
		</div>
	</div>`;
	return layout(ctx, {
		path: rt(ctx).blog,
		title: L.titulo || `${t.blogTitulo} | ${ctx.site.general.nombreCorto}`,
		description: L.descripcion || t.blogDesc,
		jsonLd: [breadcrumbLd(ctx, crumbs)]
	}, body);
}

export function blogPostPage(ctx, post) {
	const t = tr(ctx);
	const crumbs = [{ name: t.inicio, url: rt(ctx).inicio }, { name: t.blog, url: rt(ctx).blog }, { name: post.titulo, url: post.url }];
	const description = (post.seo && post.seo.descripcion) || post.resumen || stripMarkdown(post.contenido);
	const articleLd = {
		'@context': 'https://schema.org',
		'@type': 'BlogPosting',
		headline: post.titulo,
		inLanguage: t.htmlLang,
		description: truncate(description, 300),
		image: absUrl(ctx, post.imagen || ctx.site.seo.imagen || '/logo-equipo-inmobiliario.png'),
		datePublished: post.fecha || post.createdAt || undefined,
		dateModified: post.updatedAt || post.fecha || undefined,
		author: { '@type': post.autor ? 'Person' : 'Organization', name: post.autor || ctx.site.general.nombre },
		publisher: { '@type': 'Organization', '@id': orgId(ctx), name: ctx.site.general.nombre, logo: { '@type': 'ImageObject', url: absUrl(ctx, ctx.site.general.logoGoogle || '/logo-equipo-inmobiliario.png') } },
		mainEntityOfPage: absUrl(ctx, post.url)
	};
	const others = ctx.posts.filter((o) => o.id !== post.id).slice(0, 3);
	const body = `
	${pageHero(ctx, post.titulo, post.imagen || ctx.site.hero.imagenes[0] || '/images/hero_bg_1.webp', crumbs)}
	<div class="section">
		<div class="container">
			<div class="row justify-content-center">
				<article class="col-lg-8 content-page">
					<p class="small text-black-50 mb-4">${ic('calendar')}${esc(postDate(post, ctx))}${post.autor ? ` · ${ic('user')}${esc(post.autor)}` : ''}</p>
					${md(ctx, post.contenido)}
					<div class="lead-card mt-5">${leadForm({ origen: 'blog', titulo: t.blogLead, lang: ctx.lang })}</div>
				</article>
			</div>
		</div>
	</div>
	${others.length ? `<div class="section bg-light">
		<div class="container">
			<h2 class="font-weight-bold text-primary heading mb-5">${ic('newspaper-o')}${t.masArticulos}</h2>
			<div class="row">${others.map((o) => `<div class="col-md-4 mb-4 blog-mas"><a class="d-block fw-semibold" href="${esc(o.url)}">${esc(o.titulo)}</a><span class="small text-black-50">${ic('calendar')}${esc(postDate(o, ctx))}</span></div>`).join('')}</div>
		</div>
	</div>` : ''}`;
	return layout(ctx, {
		path: post.url,
		alternates: post._alternates,
		title: (post.seo && post.seo.titulo) || `${post.titulo} | Blog ${ctx.site.general.nombreCorto}`,
		description,
		image: post.imagen,
		ogType: 'article',
		jsonLd: [articleLd, breadcrumbLd(ctx, crumbs)]
	}, body);
}

// Página del cliente con su solicitud de reserva y el chat (js/reserva-chat.js la llena con el token del enlace).
// Fuera de Google y del sitemap: solo llega quien tiene su enlace.
export function reservaPage(ctx) {
	const t = tr(ctx);
	const textos = Object.fromEntries(['es', 'en'].map((l) => [l, Object.fromEntries(Object.entries(TEXTOS[l]).filter(([k]) => /^vac(Chat|Noche1|NochesN|Huesped1|HuespedesN)/.test(k)))]));
	const dato = (icono, k) => `<span>${ic(icono)}<span data-out="${k}"></span></span>`;
	// La conversación ocupa la pantalla bajo la barra del sitio (un solo scroll: el del hilo). Las piezas y su estilo son
	// las del hilo del panel (admin/js/hilo.js, css/hilo.css); js/reserva-chat.js las llena. Las clases vac-chat-* quedan
	// como ganchos de js/reserva-chat.js y de las pruebas.
	const body = `
	<div class="vac-chat-pagina">
		<section class="vac-chat hilo-app" id="reserva-chat">
			<script type="application/json" class="vac-chat-textos">${JSON.stringify(textos).replace(/</g, '\\u003c')}</script>
			<p class="vac-chat-estado" role="status">${t.vacChatCargando}</p>
			<div class="vac-chat-cuerpo" hidden>
				<header class="hilo-cab hilo-cab-sola">
					<span class="hilo-cab-t"><h1 class="hilo-cab-nom" data-out="titulo">${t.vacChatTitulo}</h1><div class="hilo-cab-sub" data-out="sub"></div></span>
				</header>
				<div class="hilo-resumen" data-out="resumen" hidden>
					<span class="hilo-resumen-d">${dato('calendar', 'fechas')}${dato('moon-o', 'noches')}${dato('users', 'huespedes')}${dato('money', 'total')}</span>
					<span class="hilo-pildora vac-chat-sello" data-out="estado"><i></i><span></span></span>
				</div>
				<div data-out="pasos"></div>
				<div class="hilo-sigue" data-out="sigue" role="status" hidden></div>
				<div class="hilo vac-chat-mensajes" role="log" aria-live="polite"></div>
				<div class="hilo-pie-chat">
					<form class="hilo-escribir vac-chat-form">
						<input type="file" accept="image/*,.heic,.heif" hidden>
						<button type="button" class="hilo-ib vac-chat-adjuntar">${ic('camera')}</button>
						<textarea class="hilo-campo" rows="1" maxlength="1000" required></textarea>
						<button type="submit" class="hilo-ib hilo-ib-pri">${ic('paper-plane')}</button>
					</form>
					<p class="hilo-regla vac-chat-regla">${ic('info-circle')} <span data-out="nota"></span></p>
					<p class="hilo-regla hilo-alerta vac-chat-aviso" role="status"></p>
				</div>
			</div>
		</section>
	</div>`;
	// Mismo marco que la ficha (sin portada): la conversación es lo primero que se ve. Sin WhatsApp flotante: aquí se conversa en la página.
	return layout(ctx, { path: rt(ctx).reserva, title: `${t.vacChatTitulo} | ${ctx.site.general.nombreCorto}`, noindex: true, extraJs: VAC_JS, bodyAttrs: 'class="pagina-ficha pagina-chat"', sinFlotante: true, sinPreguntas: true }, body);
}

// Además del botón, las zonas, tipos y operaciones que se indexan (`porZona`): quien llega a un enlace viejo sigue buscando.
export function notFoundPage(ctx) {
	const t = tr(ctx);
	const body = `
	${pageHero(ctx, t.noEncontrada, ctx.site.hero.imagenes[0] || '/images/hero_bg_1.webp', [{ name: t.inicio, url: rt(ctx).inicio }, { name: 'Error 404', url: '/404.html' }])}
	<div class="section">
		<div class="container text-center">
			<span class="icon-compass pagina-404-icono" aria-hidden="true"></span>
				<p class="mb-4">${t.noExiste}</p>
			<a href="${rt(ctx).propiedades}" class="btn btn-primary btn-lg">${ic('search')}${t.verPropiedades}</a>
		</div>
	</div>
	${porZona(ctx)}`;
	return layout(ctx, { path: '/404.html', title: `${t.noEncontrada} | ${ctx.site.general.nombreCorto}`, noindex: true }, body);
}

// ——— Propietarios y colaboradores (/propietarios/ y /en/owners/) ———
// Antes era el portal sin contraseña (enlace por WhatsApp o por correo); ahora todo está en el panel. La página queda
// para los enlaces que ya están en los WhatsApp de los dueños: dice a dónde ir. No se indexa ni va en el sitemap.
export function portalPage(ctx) {
	const t = tr(ctx);
	const path = ctx.lang === 'en' ? '/en/owners/' : '/propietarios/';
	const wa = whatsappLink(ctx.site.contacto.whatsapp, t.duenosMsgWa);
	const body = `
	${pageHero(ctx, t.duenosTitulo, ctx.site.hero.imagenes[0] || '/images/hero_bg_1.webp', [{ name: t.inicio, url: rt(ctx).inicio }, { name: t.duenosTitulo, url: path }])}
	<div class="section">
		<div class="container text-center">
			<span class="icon-key pagina-404-icono" aria-hidden="true"></span>
			<h2 class="h4 mb-3">${t.duenosLead}</h2>
			<p class="mb-4">${t.duenosTexto}</p>
			<a href="/admin/" class="btn btn-primary btn-lg">${ic('sign-in')}${t.duenosEntrar}</a>
			<p class="mt-4 mb-3">${t.duenosPrimeraVez}</p>
			${wa ? `<a href="${esc(wa)}" class="btn btn-success" target="_blank" rel="noopener">${ic('whatsapp')}${t.duenosPedir}</a>` : ''}
		</div>
	</div>`;
	return layout(ctx, {
		path,
		title: `${t.duenosTitulo} | ${ctx.site.general.nombreCorto}`,
		description: t.duenosLead,
		noindex: true,
		alternates: ctx.enActivo ? { es: '/propietarios/', en: '/en/owners/' } : null,
		// Los enlaces viejos llevan el id del resumen después de «#t=»: sin Analytics ni nada que lo mande a terceros.
		noReferrer: true,
		sinRastreo: true,
		// El WhatsApp ya está en la página («Pedir mi acceso»): sin el flotante, que tapaba el texto (ni el «?», que va con él).
		sinFlotante: true,
		sinPreguntas: true
	}, body);
}
