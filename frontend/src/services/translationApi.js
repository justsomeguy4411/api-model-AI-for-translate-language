const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8787/api";

let backendReady = false;

/**
 * Ensures the backend is responsive before attempting requests.
 * Retries up to 10 times with 500ms delays.
 */
async function ensureBackendReady() {
  if (backendReady) return;

  const maxRetries = 10;
  const delayMs = 500;

  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetch(`${API_BASE_URL}/health`, { timeout: 3000 });
      if (response.ok) {
        backendReady = true;
        return;
      }
    } catch {
      if (i < maxRetries - 1) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw new Error("Backend server is not responding. Please ensure it is running on port 8787.");
}

async function parseErrorMessage(response) {
  try {
    const data = await response.json();
    if (data?.error) return data.error;
  } catch {
    /* body wasn't JSON */
  }
  return "The translation service is temporarily unavailable. Please try again.";
}

/**
 * POST /api/translate
 * settings: { provider?, model? } lets the caller override the backend's
 * default AI provider/model per request, without any redeploy.
 */
export async function translate({ text, sourceLanguage, targetLanguage, mode, context, settings = {} }) {
  await ensureBackendReady();

  const response = await fetch(`${API_BASE_URL}/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      sourceLanguage,
      targetLanguage,
      mode,
      context,
      provider: settings.provider || undefined,
      model: settings.model || undefined,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function detectLanguage({ text, settings = {} }) {
  await ensureBackendReady();

  const response = await fetch(`${API_BASE_URL}/detect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, provider: settings.provider || undefined, model: settings.model || undefined }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function fetchLanguagesAndModes() {
  await ensureBackendReady();

  const response = await fetch(`${API_BASE_URL}/languages`);
  if (!response.ok) throw new Error("Could not load language list.");
  return response.json();
}

export async function fetchProviderInfo() {
  await ensureBackendReady();

  const response = await fetch(`${API_BASE_URL}/providers`);
  if (!response.ok) throw new Error("Could not load provider info.");
  return response.json();
}

/**
 * Streams a translation via Server-Sent Events, calling onChunk(text) as
 * tokens arrive. Requires a known (non-"auto") source language.
 */
export async function translateStream({ text, sourceLanguage, targetLanguage, mode, context, settings = {}, onChunk, signal }) {
  await ensureBackendReady();
  const response = await fetch(`${API_BASE_URL}/translate/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      sourceLanguage,
      targetLanguage,
      mode,
      context,
      provider: settings.provider || undefined,
      model: settings.model || undefined,
    }),
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(await parseErrorMessage(response));
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const json = JSON.parse(payload);
        if (json.error) throw new Error(json.error);
        if (json.delta) onChunk(json.delta);
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
}
