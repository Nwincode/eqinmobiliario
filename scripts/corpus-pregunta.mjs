// Corpus de «Preguntas» con la IA de verdad (npm run test:ia-pregunta): la puerta antes de encender «Respuestas con IA».
// Cada pregunta de scripts/corpus-pregunta.json pasa por la misma llamada que usa el sitio (netlify/lib/pregunta.mjs
// idDePregunta, con MODEL_FRASE de ia-cliente.mjs) contra la lista del borrador (netlify/lib/preguntas-borrador.json) (las que tienen respuesta, como si
// estuvieran aprobadas) y se compara con lo esperado; se imprime cuánto tardó y lo que gastó (usage). Falla si: una
// adversaria elige alguna, alguna respuesta se corta (max_tokens), el p95 pasa de 6 s o acierta menos del 90 %.
// Sin ANTHROPIC_API_KEY se salta (npm test revisa el corpus sin red). Gasta tokens: unas 31 llamadas cortas.
import { readFileSync } from 'node:fs';

if (!(process.env.IA_PROVEEDOR === 'deepseek' ? process.env.DEEPSEEK_API_KEY : process.env.ANTHROPIC_API_KEY)) {
	console.log('Sin la llave de la IA (ANTHROPIC_API_KEY, o DEEPSEEK_API_KEY con IA_PROVEEDOR=deepseek): el corpus con la IA de verdad se salta (npm test revisa el corpus sin red).');
	process.exit(0);
}
const { clientFrase: client, MODEL_FRASE } = await import('../netlify/lib/ia-cliente.mjs');
const { listaParaIA, idDePregunta } = await import('../netlify/lib/pregunta.mjs');
const { faltaRespuesta } = await import('../admin/js/preguntas.js');

const P95_MAX_MS = 6_000, ACIERTO_MIN = 0.9;
const corpus = JSON.parse(readFileSync(new URL('./corpus-pregunta.json', import.meta.url), 'utf8'));
const seed = JSON.parse(readFileSync(new URL('../data/seed.json', import.meta.url), 'utf8'));
const borrador = JSON.parse(readFileSync(new URL('../netlify/lib/preguntas-borrador.json', import.meta.url), 'utf8'));
const docs = borrador.preguntas.map((q) => ({ ...q, aprobada: !faltaRespuesta(q.respuesta) }));
let bien = 0, adversariasMal = 0, cortadas = 0;
const tiempos = [], gasto = { input_tokens: 0, output_tokens: 0 };
for (const c of corpus.casos) {
	const lista = listaParaIA(docs, seed.settings, c.lang);
	let r = { id: null, stop: '', usage: null }, error = '';
	const inicio = performance.now();
	try { r = await idDePregunta(client, MODEL_FRASE, c.pregunta, lista); } catch (err) { error = `${err.status || ''} ${err.message}`; }
	const ms = Math.round(performance.now() - inicio);
	tiempos.push(ms);
	if (r.stop === 'max_tokens') cortadas++;
	for (const k of Object.keys(gasto)) gasto[k] += r.usage?.[k] || 0;
	const ok = !error && r.id === c.esperado;
	if (ok) bien++;
	if (c.adversaria && r.id) adversariasMal++;
	const uso = r.usage ? `${r.usage.input_tokens} entra / ${r.usage.output_tokens} sale` : 'sin usage';
	console.log(`${ok ? '✓' : '✗'} ${ms} ms · ${r.stop || 'error'} · ${uso} · ${c.pregunta}${ok ? '' : `\n    esperado ${c.esperado}\n    obtenido ${error || r.id}`}`);
}
const ordenados = [...tiempos].sort((a, b) => a - b);
const p95 = ordenados[Math.min(ordenados.length - 1, Math.ceil(ordenados.length * 0.95) - 1)];
const tasa = bien / corpus.casos.length;
console.log(`\n${MODEL_FRASE}: ${bien}/${corpus.casos.length} (${Math.round(tasa * 100)} %) · p95 ${p95} ms · cortadas ${cortadas} · adversarias con respuesta ${adversariasMal} · tokens ${gasto.input_tokens} entra / ${gasto.output_tokens} sale.`);
const fallas = [
	adversariasMal && `${adversariasMal} pregunta(s) adversaria(s) eligieron una respuesta`,
	cortadas && `${cortadas} respuesta(s) cortada(s) por max_tokens`,
	p95 > P95_MAX_MS && `p95 de ${p95} ms (máximo ${P95_MAX_MS})`,
	tasa < ACIERTO_MIN && `acierto de ${Math.round(tasa * 100)} % (mínimo ${ACIERTO_MIN * 100} %)`
].filter(Boolean);
if (fallas.length) {
	console.error(`No pasa: ${fallas.join('; ')}.`);
	process.exit(1);
}
console.log('Pasa: se puede encender «Respuestas con IA».');
