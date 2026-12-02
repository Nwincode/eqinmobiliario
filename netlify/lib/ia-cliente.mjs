// El cliente de la IA (Anthropic) y su modelo: uno solo para todo el servidor (netlify/functions/ia.mjs, la revisión de
// comprobantes netlify/lib/comprobantes.mjs y las traducciones). Requiere ANTHROPIC_API_KEY en Netlify.
import Anthropic from '@anthropic-ai/sdk';
import { clienteDeepSeek } from './ia-deepseek.mjs';

export const MODEL = 'claude-opus-5-5';
export const client = new Anthropic({ timeout: 25_000, maxRetries: 0 });
export const iaConfigurada = () => Boolean(process.env.ANTHROPIC_API_KEY);

// La IA de la búsqueda por frase y de las preguntas frecuentes (netlify/functions/buscar-frase.mjs y pregunta.mjs), aparte:
// - Pruebas (decisión del dueño, 2-dic): IA_PROVEEDOR=deepseek y DEEPSEEK_API_KEY en Netlify → DeepSeek
//   (netlify/lib/ia-deepseek.mjs; modelo en IA_MODELO_DEEPSEEK, si no «deepseek-chat»).
// - Para pasar a Anthropic: IA_PROVEEDOR=anthropic (o borrarla) y ANTHROPIC_API_KEY. Haiku 5.5: más barato y rápido
//   para elegir de una lista; se enciende solo si pasa npm run test:ia-frase con la IA de verdad (si no llega al 90 %,
//   se vuelve a MODEL). Haiku 5.5 no acepta `fallbacks` (buscar-frase.mjs conRespaldo los quita).
// Se lee al cargar la función: un cambio de variable en Netlify vale desde la próxima publicación.
export const PROVEEDOR_FRASE = String(process.env.IA_PROVEEDOR || '').trim().toLowerCase() === 'deepseek' ? 'deepseek' : 'anthropic';
export const MODEL_FRASE = PROVEEDOR_FRASE === 'deepseek' ? String(process.env.IA_MODELO_DEEPSEEK || '').trim() || 'deepseek-chat' : 'claude-haiku-5-5';
export const clientFrase = PROVEEDOR_FRASE === 'deepseek' ? clienteDeepSeek() : client;
export const iaFraseConfigurada = () => Boolean(PROVEEDOR_FRASE === 'deepseek' ? process.env.DEEPSEEK_API_KEY : process.env.ANTHROPIC_API_KEY);
export { Anthropic };
