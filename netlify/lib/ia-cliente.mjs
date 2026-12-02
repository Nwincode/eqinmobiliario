// El cliente de la IA (Anthropic) y su modelo: uno solo para todo el servidor (netlify/functions/ia.mjs y la revisión de
// comprobantes, netlify/lib/comprobantes.mjs). Requiere ANTHROPIC_API_KEY en Netlify.
import Anthropic from '@anthropic-ai/sdk';

export const MODEL = 'claude-opus-5-5';
// El de la búsqueda por frase del sitio (netlify/lib/buscar-frase.mjs), aparte: Haiku 5.5 (decisión del dueño, 2-dic: más
// barato y rápido para elegir filtros de una lista). Se enciende solo si pasa npm run test:ia-frase con la IA de verdad;
// si no llega al 90 %, se vuelve a MODEL. Haiku 5.5 no acepta `fallbacks` (buscar-frase.mjs conRespaldo los quita).
export const MODEL_FRASE = 'claude-haiku-5-5';
export const client = new Anthropic({ timeout: 25_000, maxRetries: 0 });
export const iaConfigurada = () => Boolean(process.env.ANTHROPIC_API_KEY);
export { Anthropic };
