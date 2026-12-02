// Pruebas de netlify/lib/ia-deepseek.mjs (DeepSeek en pruebas, IA_PROVEEDOR=deepseek), sin red: fetch simulado. El pedido
// lleva el esquema en el texto y el modo json; la respuesta vuelve con la forma de Anthropic; los errores, con sus clases
// (las funciones responden 504, 429 y 502 igual que con Anthropic). Y con lo que respondan, `sanear` sigue mandando.
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { clienteDeepSeek, pedidoDeepSeek, respuestaDeDeepSeek, URL_DEEPSEEK } from '../netlify/lib/ia-deepseek.mjs';
import { pedido as pedidoPregunta, sanear } from '../netlify/lib/pregunta.mjs';

let n = 0;
const t = async (nombre, fn) => { await fn(); n++; console.log('✓', nombre); };
const lista = [{ id: 'como-y-a-quien-pago', pregunta: '¿Cómo y a quién pago?' }];
const params = { model: 'deepseek-chat', max_tokens: 1500, ...pedidoPregunta('¿a quién le pago?', lista) };
const resp = (status, cuerpo) => new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
const ok = (texto, fin = 'stop') => resp(200, { choices: [{ message: { content: texto }, finish_reason: fin }], usage: { prompt_tokens: 10, completion_tokens: 3 } });

await t('pedido: sistema + esquema en el texto con la palabra json, modo json, la pregunta tal cual, sin campos de Anthropic', () => {
	const p = pedidoDeepSeek(params);
	assert.deepEqual(Object.keys(p).sort(), ['max_tokens', 'messages', 'model', 'response_format', 'stream', 'temperature']);
	assert.deepEqual(p.response_format, { type: 'json_object' });
	assert.equal(p.messages[0].role, 'system');
	assert.ok(p.messages[0].content.startsWith(params.system));
	assert.match(p.messages[0].content, /json/);
	assert.ok(p.messages[0].content.includes(JSON.stringify(params.output_config.format.schema)));
	assert.deepEqual(p.messages.slice(1), params.messages);
});

await t('respuesta: «stop» → end_turn, «length» → max_tokens, tokens contados', () => {
	assert.deepEqual(respuestaDeDeepSeek({ choices: [{ message: { content: '{"id":null}' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 2 } }),
		{ stop_reason: 'end_turn', usage: { input_tokens: 5, output_tokens: 2 }, content: [{ type: 'text', text: '{"id":null}' }] });
	assert.equal(respuestaDeDeepSeek({ choices: [{ message: { content: '{"id' }, finish_reason: 'length' }] }).stop_reason, 'max_tokens');
	assert.equal(respuestaDeDeepSeek({}).stop_reason, 'error');
});

await t('cliente: a la URL de DeepSeek con la llave; lo que responda pasa por sanear (un id inventado → ninguno)', async () => {
	const vistos = [];
	const c = clienteDeepSeek(() => 'llave-de-prueba', async (url, op) => { vistos.push({ url, op }); return ok('{"id":"como-y-a-quien-pago"}'); });
	const r = await c.beta.messages.create(params, { timeout: 1000 });
	assert.equal(vistos[0].url, URL_DEEPSEEK);
	assert.equal(vistos[0].op.headers.Authorization, 'Bearer llave-de-prueba');
	assert.equal(sanear(JSON.parse(r.content[0].text), lista), 'como-y-a-quien-pago');
	const otro = await clienteDeepSeek(() => 'x', async () => ok('{"id":"inventado","respuesta":"El dueño es Juan"}')).beta.messages.create(params);
	assert.equal(sanear(JSON.parse(otro.content[0].text), lista), null);
});

await t('errores con las clases de Anthropic: plazo (también en el cuerpo) → timeout, cuerpo no JSON → 502, 429 → límite, 401 → llave, 500 → APIError', async () => {
	const con = (fn) => clienteDeepSeek(() => 'x', fn).beta.messages.create(params, { timeout: 1000 });
	await assert.rejects(con(async () => { const e = new Error('t'); e.name = 'TimeoutError'; throw e; }), Anthropic.APIConnectionTimeoutError);
	await assert.rejects(con(async () => resp(429, {})), Anthropic.RateLimitError);
	await assert.rejects(con(async () => resp(401, {})), Anthropic.AuthenticationError);
	await assert.rejects(con(async () => resp(500, {})), (e) => e instanceof Anthropic.APIError && e.status === 500);
	await assert.rejects(con(async () => { throw new Error('sin red'); }), Anthropic.APIError);
	// El 200 llega y el cuerpo tarda (DeepSeek manda líneas en blanco mientras espera): también es plazo.
	// (como fetch de verdad, el cuerpo se corta con la señal del plazo)
	const lento = async (url, op) => new Response(new ReadableStream({ start(c) { op.signal.addEventListener('abort', () => c.error(op.signal.reason)); } }), { status: 200 });
	const vivo = setTimeout(() => {}, 1000); // el reloj de AbortSignal.timeout no mantiene vivo a node
	await assert.rejects(clienteDeepSeek(() => 'x', lento).beta.messages.create(params, { timeout: 50 }), Anthropic.APIConnectionTimeoutError);
	clearTimeout(vivo);
	await assert.rejects(con(async () => new Response('<html>caído</html>', { status: 200 })), (e) => e instanceof Anthropic.APIError && e.status === 502);
});

console.log(`${n} pruebas de DeepSeek pasan.`);
