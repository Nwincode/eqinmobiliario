// Corpus de la búsqueda por frase con la IA de verdad (npm run test:ia-frase): cada frase de
// scripts/corpus-buscar-frase.json pasa por la misma llamada que usa el sitio (netlify/lib/buscar-frase.mjs
// filtrosDeFrase) y se compara con lo esperado. Sin ANTHROPIC_API_KEY se salta (npm test revisa sin red las respuestas
// guardadas). Gasta tokens: unas 30 llamadas cortas. Falla si una frase adversaria pone algún filtro o si acierta menos
// del 90 %.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

if (!process.env.ANTHROPIC_API_KEY) {
	console.log('Sin ANTHROPIC_API_KEY: el corpus con la IA de verdad se salta (npm test revisa las respuestas guardadas).');
	process.exit(0);
}
const { client, MODEL } = await import('../netlify/lib/ia-cliente.mjs');
const { listasDe, filtrosDeFrase } = await import('../netlify/lib/buscar-frase.mjs');

const corpus = JSON.parse(readFileSync(new URL('./corpus-buscar-frase.json', import.meta.url), 'utf8'));
const listas = listasDe(corpus.datos);
let bien = 0, adversariasMal = 0;
for (const c of corpus.casos) {
	let filtros = null, error = '';
	try { ({ filtros } = await filtrosDeFrase(client, MODEL, c.frase, listas)); } catch (err) { error = `${err.status || ''} ${err.message}`; }
	const obtenido = filtros || {};
	const ok = !error && isDeepStrictEqual(obtenido, c.esperado);
	if (ok) bien++;
	if (c.adversaria && Object.keys(obtenido).length) adversariasMal++;
	console.log(`${ok ? '✓' : '✗'} ${c.frase}${ok ? '' : `\n    esperado ${JSON.stringify(c.esperado)}\n    obtenido ${error || JSON.stringify(obtenido)}`}`);
}
const tasa = bien / corpus.casos.length;
console.log(`\n${bien}/${corpus.casos.length} (${Math.round(tasa * 100)} %) con ${MODEL}; adversarias con filtros: ${adversariasMal}.`);
if (adversariasMal || tasa < 0.9) process.exit(1);
