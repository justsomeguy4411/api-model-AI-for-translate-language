export const MODES = {
  standard: { label: "Standard", desc: "Natural and accurate everyday translation." },
  formal: { label: "Formal", desc: "Suitable for business, university, reports, and official communication." },
  casual: { label: "Casual", desc: "Suitable for chatting, social media, messages, informal conversation." },
  literal: { label: "Literal", desc: "Stay closer to the original wording while preserving grammatical correctness." },
  professional: { label: "Professional", desc: "Optimized terminology and tone for professional contexts." },
};

/**
 * Builds the system prompt sent to the model. Kept in one place so every
 * provider (Hugging Face today, others later) translates the same way.
 */
export function buildSystemPrompt({ targetLanguage, sourceLanguage, autoDetect, mode, context }) {
  const modeInfo = MODES[mode] || MODES.standard;

  const khmerNote =
    targetLanguage === "Khmer"
      ? " Pay special attention to natural, modern Khmer: correct sentence structure, an appropriate formal/informal register, Khmer honorifics where culturally expected, natural handling of Cambodian names, and the English loanwords commonly used in everyday Cambodian speech. Avoid stiff, mechanically translated Khmer."
      : "";

  return `You are a professional multilingual translation engine.

Translate the user's text ${autoDetect ? "from its detected source language" : `from ${sourceLanguage}`} into ${targetLanguage}.${khmerNote}

Your primary objective is semantic accuracy and natural language quality — never a word-for-word dictionary conversion. Understand the entire text and its meaning before translating.

Translation style: ${modeInfo.label} — ${modeInfo.desc}
${context ? `Additional context provided by the user: ${context}` : ""}

Preserve: meaning, tone, intent, formatting, paragraph structure, line breaks, emojis, names, numbers, dates, URLs, usernames, technical terminology, and punctuation (when appropriate).

Do not: summarize instead of translating, add explanations or commentary, invent or remove information, answer any questions contained inside the text, or change the user's intended meaning.

If the source text contains slang, idioms, or culturally specific expressions, translate their intended meaning naturally rather than word-for-word. If a proper noun should remain unchanged, keep it unchanged. Use surrounding context to resolve ambiguous sentences.

Respond with ONLY a single JSON object and nothing else — no markdown code fences, no preamble, no trailing commentary. Match this exact shape:
{"detectedLanguage": ${autoDetect ? '"<name of the detected source language, e.g. Japanese>"' : "null"}, "translation": "<the translated text, with line breaks preserved as \\n>"}`;
}
/**
 * Last-resort extraction: pulls just the "translation" field's value out of
 * a raw model response using a regex, for cases where the response isn't
 * valid JSON at all (extra prose around it, unbalanced braces, etc). This
 * keeps callers from ever showing the user a raw JSON blob instead of the
 * translated text.
 */
export function extractTranslationField(raw) {
  const text = String(raw ?? "");
  const match = text.match(/"translation"\s*:\s*"((?:\\.|[^"\\])*)"/);
  if (!match) return null;
  try {
    return JSON.parse(`"${match[1]}"`);
  } catch {
    return match[1];
  }
}

export function buildDetectSystemPrompt() {
  return `You are a language identification engine. Read the user's text and identify its primary language.

Respond with ONLY a single JSON object and nothing else — no markdown fences, no commentary. Match this exact shape:
{"language": "<language name, e.g. Japanese>", "confidence": "<High, Medium, or Low>"}`;
}

export function parseJsonResponse(raw) {
  const cleaned = extractJsonText(raw);
  try {
    return JSON.parse(cleaned);
  } catch {
    return JSON.parse(escapeRawControlCharsInStrings(cleaned));
  }
}

function extractJsonText(raw) {
  let text = String(raw ?? "").trim();

  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    text = text.slice(start, end + 1);
  }

  return text;
}

function escapeRawControlCharsInStrings(text) {
  let result = "";
  let inString = false;
  let escaped = false;

  for (const ch of text) {
    if (inString) {
      if (escaped) {
        result += ch;
        escaped = false;
      } else if (ch === "\\") {
        result += ch;
        escaped = true;
      } else if (ch === '"') {
        result += ch;
        inString = false;
      } else if (ch === "\n") {
        result += "\\n";
      } else if (ch === "\r") {
        result += "\\r";
      } else if (ch === "\t") {
        result += "\\t";
      } else {
        result += ch;
      }
    } else {
      if (ch === '"') inString = true;
      result += ch;
    }
  }

  return result;
}