import { env } from "../../config/env.js";
import { buildSystemPrompt, buildDetectSystemPrompt, parseJsonResponse, extractTranslationField } from "../../utils/prompt.js";
function getProviderConfig() {
  if (env.aiProvider === "roboflow") {
    return env.roboflow;
  }

  return env.openAiCompatible;
}

function buildChatUrl(baseUrl) {
  const normalized = (baseUrl || "https://router.huggingface.co/v1").replace(/\/+$/, "");
  return normalized.endsWith("/chat/completions") ? normalized : `${normalized}/chat/completions`;
}

async function chatCompletion({ model, systemPrompt, userText, stream = false }) {
  const cfg = getProviderConfig();

  if (!cfg.apiKey) {
    const err = new Error("Missing API key for the configured OpenAI-compatible provider.");
    err.code = "provider_not_configured";
    throw err;
  }

  const response = await fetch(buildChatUrl(cfg.baseUrl), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model || cfg.model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userText },
      ],
      max_tokens: cfg.maxTokens,
      temperature: 0.3,
      stream,
    }),
  });

  if (!response.ok) {
    const err = new Error(`openai_compatible_http_${response.status}`);
    err.status = response.status;
    try {
      err.detail = await response.text();
    } catch {
      // ignore
    }
    throw err;
  }

  return { response, modelUsed: model || cfg.model };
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
      return {
        translation: parsed.translation,
        detectedLanguage: parsed.detectedLanguage || null,
        modelUsed,
      };
    }
     throw new Error("unexpected_shape");
  } catch {
    const extracted = extractTranslationField(raw);
    return {
      translation: extracted !== null ? extracted.trim() : raw.trim(),
      detectedLanguage: null,
      modelUsed,
    };
  }
}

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
        // ignore malformed keep-alive chunks
      }
    }
  }
}

export const openAiCompatibleProvider = {
  id: "openai-compatible",
  defaultModel: env.openAiCompatible.model,
  translate,
  detect,
  translateStream,
};

export const roboflowProvider = {
  id: "roboflow",
  defaultModel: env.roboflow.model,
  translate,
  detect,
  translateStream,
};
