// Corpus de la búsqueda por frase con la IA de verdad (npm run test:ia-frase): la puerta antes de encender la casilla
// «Búsqueda con IA (frase)». Cada frase de scripts/corpus-buscar-frase.json pasa por la misma llamada que usa el sitio
// (netlify/lib/buscar-frase.mjs filtrosDeFrase, con MODEL_FRASE de ia-cliente.mjs) y se compara con lo esperado; se
// imprime cuánto tardó y lo que gastó (usage). Falla si: una frase adversaria pone algún filtro, alguna respuesta se
// corta (max_tokens), el p95 de lo que tarda pasa de 6 s o acierta menos del 90 %. Sin ANTHROPIC_API_KEY se salta
// (npm test revisa sin red las respuestas guardadas). Gasta tokens: unas 33 llamadas cortas.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

if (!(process.env.IA_PROVEEDOR === 'deepseek' ? process.env.DEEPSEEK_API_KEY : process.env.ANTHROPIC_API_KEY)) {
	console.log('Sin la llave de la IA (ANTHROPIC_API_KEY, o DEEPSEEK_API_KEY con IA_PROVEEDOR=deepseek): el corpus con la IA de verdad se salta (npm test revisa las respuestas guardadas).');
	process.exit(0);
}
const { clientFrase: client, MODEL_FRASE } = await import('../netlify/lib/ia-cliente.mjs');
const { listasDe, filtrosDeFrase } = await import('../netlify/lib/buscar-frase.mjs');

const P95_MAX_MS = 6_000, ACIERTO_MIN = 0.9;
const corpus = JSON.parse(readFileSync(new URL('./corpus-buscar-frase.json', import.meta.url), 'utf8'));
const listas = listasDe(corpus.datos.casas, corpus.datos.pagina);
let bien = 0, adversariasMal = 0, cortadas = 0;
const tiempos = [], gasto = { input_tokens: 0, output_tokens: 0 };
for (const c of corpus.casos) {
	let r = { filtros: null, stop: '', usage: null }, error = '';
	const inicio = performance.now();
	try { r = await filtrosDeFrase(client, MODEL_FRASE, c.frase, listas); } catch (err) { error = `${err.status || ''} ${err.message}`; }
	const ms = Math.round(performance.now() - inicio);
	tiempos.push(ms);
	if (r.stop === 'max_tokens') cortadas++;
	for (const k of Object.keys(gasto)) gasto[k] += r.usage?.[k] || 0;
	const obtenido = r.filtros || {};
	const ok = !error && isDeepStrictEqual(obtenido, c.esperado);
	if (ok) bien++;
	if (c.adversaria && Object.keys(obtenido).length) adversariasMal++;
	const uso = r.usage ? `${r.usage.input_tokens} entra / ${r.usage.output_tokens} sale` : 'sin usage';
	console.log(`${ok ? '✓' : '✗'} ${ms} ms · ${r.stop || 'error'} · ${uso} · ${c.frase}${ok ? '' : `\n    esperado ${JSON.stringify(c.esperado)}\n    obtenido ${error || JSON.stringify(obtenido)}`}`);
}
const ordenados = [...tiempos].sort((a, b) => a - b);
const p95 = ordenados[Math.min(ordenados.length - 1, Math.ceil(ordenados.length * 0.95) - 1)];
const tasa = bien / corpus.casos.length;
console.log(`\n${MODEL_FRASE}: ${bien}/${corpus.casos.length} (${Math.round(tasa * 100)} %) · p95 ${p95} ms · cortadas ${cortadas} · adversarias con filtros ${adversariasMal} · tokens ${gasto.input_tokens} entra / ${gasto.output_tokens} sale.`);
const fallas = [
	adversariasMal && `${adversariasMal} frase(s) adversaria(s) pusieron filtros`,
	cortadas && `${cortadas} respuesta(s) cortada(s) por max_tokens`,
	p95 > P95_MAX_MS && `p95 de ${p95} ms (máximo ${P95_MAX_MS})`,
	tasa < ACIERTO_MIN && `acierto de ${Math.round(tasa * 100)} % (mínimo ${ACIERTO_MIN * 100} %)`
].filter(Boolean);
if (fallas.length) {
	console.error(`No pasa: ${fallas.join('; ')}.`);
	process.exit(1);
}
console.log('Pasa: se puede encender la casilla.');
