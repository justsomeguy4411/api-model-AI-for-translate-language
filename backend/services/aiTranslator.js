import { getProvider } from "./providers/providerRegistry.js";

/**
 *            React/Vite Frontend
 *                    |
 *              routes/translation.js
 *                    |
 *              aiTranslator.js   <-- you are here (provider-agnostic)
 *                    |
 *            providers/providerRegistry.js
 *                    |
 *        huggingFaceProvider.js (or any other provider)
 *
 * This module is intentionally thin: it just resolves the requested
 * provider and forwards the call, so the rest of the app never needs to
 * know which AI backend is actually doing the work.
 */

export async function translateText({
  text,
  sourceLanguage,
  targetLanguage,
  mode = "standard",
  context = "",
  autoDetect = false,
  provider,
  model,
}) {
  const svc = getProvider(provider);
  return svc.translate({
    text,
    sourceLanguage,
    targetLanguage,
    mode,
    context,
    autoDetect,
    model,
  });
}

export async function detectLanguage({ text, provider, model }) {
  const svc = getProvider(provider);
  return svc.detect({ text, model });
}

export function streamTranslation({ text, sourceLanguage, targetLanguage, mode, context, provider, model }) {
  const svc = getProvider(provider);
  if (!svc.translateStream) {
    const err = new Error("streaming_not_supported");
    err.code = "streaming_not_supported";
    throw err;
  }
  return svc.translateStream({ text, sourceLanguage, targetLanguage, mode, context, model });
}
