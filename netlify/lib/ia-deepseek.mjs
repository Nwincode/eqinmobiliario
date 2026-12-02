// DeepSeek para las pruebas (decisión del dueño, 2-dic: tiene tokens de prueba): solo la búsqueda por frase y las
// preguntas frecuentes, que no llevan datos de clientes. Se elige con IA_PROVEEDOR=deepseek y DEEPSEEK_API_KEY en Netlify
// (netlify/lib/ia-cliente.mjs). Imita lo poco que esas dos usan del cliente de Anthropic: `beta.messages.create` con
// system, messages, max_tokens y output_config.format (json_schema), y devuelve { stop_reason, usage, content }. DeepSeek
// no obliga a seguir un esquema (solo «json_object»): el esquema va en el texto y lo que responde lo revisan igual
// `sanear` de buscar-frase.mjs y pregunta.mjs, que descartan todo lo que no sea de las listas. Los errores salen con las
// clases de Anthropic para que las funciones respondan igual (504, 429, 502).
import Anthropic from '@anthropic-ai/sdk';

export const URL_DEEPSEEK = 'https://api.deepseek.com/chat/completions';

// El pedido de Anthropic → el de DeepSeek (formato de OpenAI). DeepSeek pide la palabra «json» en el texto para su modo JSON.
export function pedidoDeepSeek({ model, max_tokens, system, messages, output_config }) {
	const schema = output_config?.format?.schema;
	const reglas = schema ? `\n\nResponde solo con un objeto json, sin texto alrededor, que cumpla este esquema JSON:\n${JSON.stringify(schema)}` : '';
	return {
		model, max_tokens, temperature: 0, stream: false,
		...(schema ? { response_format: { type: 'json_object' } } : {}),
		messages: [{ role: 'system', content: `${system || ''}${reglas}` }, ...messages.map((m) => ({ role: m.role, content: String(m.content) }))]
	};
}

// La respuesta de DeepSeek → la forma de Anthropic. «stop» es terminar bien; «length» es cortada.
export function respuestaDeDeepSeek(r) {
	const c = r?.choices?.[0];
	const fin = c?.finish_reason;
	return {
		stop_reason: fin === 'stop' ? 'end_turn' : fin === 'length' ? 'max_tokens' : String(fin || 'error'),
		usage: r?.usage ? { input_tokens: r.usage.prompt_tokens || 0, output_tokens: r.usage.completion_tokens || 0 } : null,
		content: [{ type: 'text', text: String(c?.message?.content || '') }]
	};
}

export function clienteDeepSeek(llave = () => process.env.DEEPSEEK_API_KEY, pedir = fetch) {
	const create = async (params, { timeout = 25_000 } = {}) => {
		// El plazo vale para todo: DeepSeek puede mandar el 200 y tardar en el cuerpo. Un cuerpo que no es JSON es un error
		// de la API (502), no del servidor.
		const plazo = AbortSignal.timeout(timeout);
		const fallo = (err) => {
			if (err instanceof Anthropic.APIError) return err;
			if (err?.name === 'TimeoutError' || err?.name === 'AbortError' || plazo.aborted) return new Anthropic.APIConnectionTimeoutError();
			if (err instanceof SyntaxError) return new Anthropic.APIError(502, undefined, 'DeepSeek: respuesta que no es JSON', undefined);
			return new Anthropic.APIConnectionError({ message: 'DeepSeek no respondió.', cause: err });
		};
		try {
			const r = await pedir(URL_DEEPSEEK, {
				method: 'POST', signal: plazo,
				headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${llave()}` },
				body: JSON.stringify(pedidoDeepSeek(params))
			});
			if (r.status === 429) throw new Anthropic.RateLimitError(429, undefined, 'DeepSeek: límite', undefined);
			if (r.status === 401) throw new Anthropic.AuthenticationError(401, undefined, 'DeepSeek: llave', undefined);
			if (!r.ok) throw new Anthropic.APIError(r.status, undefined, `DeepSeek: ${r.status}`, undefined);
			return respuestaDeDeepSeek(await r.json());
		} catch (err) { throw fallo(err); }
	};
	return { beta: { messages: { create } } };
}
