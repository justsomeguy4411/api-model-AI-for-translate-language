import { env } from "../../config/env.js";
import { buildSystemPrompt, buildDetectSystemPrompt, parseJsonResponse, extractTranslationField } from "../../utils/prompt.js";
const ROUTER_URL = "https://router.huggingface.co/v1/chat/completions";

/**
 * Tries to call Hugging Face's router with a list of models in sequence.
 * If a model returns 403 or 404 (unavailable/gated), tries the next model.
 * Returns { response, modelUsed } on success, throws on all models exhausted.
 */
async function chatCompletion({ model, systemPrompt, userText, stream = false }) {
  if (!env.huggingface.token) {
    const err = new Error("Missing HF_TOKEN in backend/.env. Add your Hugging Face token and restart the backend.");
    err.code = "provider_not_configured";
    throw err;
  }

  // Use specified model or try all configured models in order
  const modelsToTry = model ? [model] : env.huggingface.models;
  let lastError;

  for (const tryModel of modelsToTry) {
    try {
      const response = await fetch(ROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.huggingface.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: tryModel,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userText },
          ],
          max_tokens: env.huggingface.maxTokens,
          temperature: 0.3,
          stream,
        }),
      });

      if (!response.ok) {
        const err = new Error(`huggingface_http_${response.status}`);
        err.status = response.status;
        try {
          err.detail = await response.text();
        } catch {
          /* ignore */
        }
        // Retry on model availability errors (403/404) or not-found (400 with specific message)
        if (
          response.status === 403 ||
          response.status === 404 ||
          (response.status === 400 && err.detail?.includes("does not exist"))
        ) {
          lastError = err;
          continue; // Try next model
        }
        throw err;
      }

      return { response, modelUsed: tryModel };
    } catch (err) {
      // If this is a retryable error and we have more models, continue
      if (
        (err.status === 403 || err.status === 404 || (err.status === 400 && err.detail?.includes("does not exist"))) &&
        modelsToTry.indexOf(tryModel) < modelsToTry.length - 1
      ) {
        lastError = err;
        continue;
      }
      throw err;
    }
  }

  // All models exhausted
  throw lastError || new Error("No models available.");
}

async function translate({ text, sourceLanguage, targetLanguage, autoDetect, mode, context, model }) {
  const systemPrompt = buildSystemPrompt({
    targetLanguage,
    sourceLanguage,
    autoDetect,
    mode,
    context,
  });

  const completion = await chatCompletion({ model, systemPrompt, userText: text });
  const response = completion.response;
  const modelUsed = completion.modelUsed;
  const data = await response.json();
  const raw = data?.choices?.[0]?.message?.content ?? "";
  try {
    const parsed = parseJsonResponse(raw);
    if (typeof parsed.translation === "string") {
      let translationText = parsed.translation;

      // If the model returned a nested JSON string (some models wrap the
      // translation in another JSON object), try to parse it and extract the
      // inner `translation` field so callers always receive plain text.
      try {
        const maybeInner = JSON.parse(translationText);
        if (maybeInner && typeof maybeInner === "object" && typeof maybeInner.translation === "string") {
          translationText = maybeInner.translation;
        }
      } catch {
        // ignore parse errors — keep original text
      }

      return {
        translation: translationText.trim(),
        detectedLanguage: parsed.detectedLanguage || null,
        modelUsed,
      };
    }
    throw new Error("unexpected_shape");
  // new
} catch {
    let fallback = raw.trim();
    try {
      const maybe = JSON.parse(fallback);
      if (maybe && typeof maybe === "object" && typeof maybe.translation === "string") {
        fallback = maybe.translation.trim();
      } else {
        throw new Error("not_translation_shape");
      }
    } catch {
      const extracted = extractTranslationField(fallback);
      if (extracted !== null) fallback = extracted.trim();
    }
    return {
      translation: fallback,
      detectedLanguage: null,
      modelUsed,
    };
  }
      // ignore
    }
    return {
      translation: fallback,
      detectedLanguage: null,
      modelUsed,
    };

async function detect({ text, model }) {
  const completion = await chatCompletion({
    model,
    systemPrompt: buildDetectSystemPrompt(),
    userText: text,
  });
  const data = await completion.response.json();
  const raw = data?.choices?.[0]?.message?.content ?? "";

  try {
    const parsed = parseJsonResponse(raw);
    return {
      language: parsed.language || null,
      confidence: parsed.confidence || null,
    };
  } catch {
    return { language: null, confidence: null };
  }
}

/**
 * Streams the raw translated text as it's generated (Server-Sent Events).
 * Used only by the /api/translate/stream endpoint. Streaming mode asks the
 * model for plain text (not JSON) since partial JSON can't be shown
 * progressively — the caller is expected to already know the source
 * language (run /api/detect first if needed).
 */
async function* translateStream({ text, sourceLanguage, targetLanguage, mode, context, model }) {
  const systemPrompt =
    buildSystemPrompt({ targetLanguage, sourceLanguage, autoDetect: false, mode, context }) +
    "\n\nFor this response, output ONLY the translated text as plain text — no JSON, no quotes, no extra commentary.";

  const completion = await chatCompletion({ model, systemPrompt, userText: text, stream: true });
  const response = completion.response;

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const json = JSON.parse(payload);
        const delta = json?.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch {
        /* ignore malformed keep-alive chunks */
      }
    }
  }
}

export const huggingFaceProvider = {
  id: "huggingface",
  defaultModel: env.huggingface.models?.[0] || "meta-llama/Llama-3.1-8B-Instruct",
  translate,
  detect,
  translateStream,
};
