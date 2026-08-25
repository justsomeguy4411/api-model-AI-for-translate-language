export const LANGUAGES = [
  { code: "auto", name: "Detect language", native: "", tts: "" },
  { code: "English", name: "English", native: "English", tts: "en-US" },
  { code: "Khmer", name: "Khmer", native: "ខ្មែរ", tts: "km-KH" },
  { code: "Japanese", name: "Japanese", native: "日本語", tts: "ja-JP" },
  { code: "Chinese (Simplified)", name: "Chinese (Simplified)", native: "简体中文", tts: "zh-CN" },
  { code: "Chinese (Traditional)", name: "Chinese (Traditional)", native: "繁體中文", tts: "zh-TW" },
  { code: "Korean", name: "Korean", native: "한국어", tts: "ko-KR" },
  { code: "Thai", name: "Thai", native: "ไทย", tts: "th-TH" },
  { code: "Vietnamese", name: "Vietnamese", native: "Tiếng Việt", tts: "vi-VN" },
  { code: "French", name: "French", native: "Français", tts: "fr-FR" },
  { code: "Spanish", name: "Spanish", native: "Español", tts: "es-ES" },
  { code: "German", name: "German", native: "Deutsch", tts: "de-DE" },
  { code: "Indonesian", name: "Indonesian", native: "Bahasa Indonesia", tts: "id-ID" },
  { code: "Russian", name: "Russian", native: "Русский", tts: "ru-RU" },
  { code: "Portuguese", name: "Portuguese", native: "Português", tts: "pt-PT" },
  { code: "Arabic", name: "Arabic", native: "العربية", tts: "ar-SA" },
  { code: "Hindi", name: "Hindi", native: "हिन्दी", tts: "hi-IN" },
];

export const TARGET_LANGUAGES = LANGUAGES.filter((l) => l.code !== "auto");

export function langMeta(code) {
  return LANGUAGES.find((l) => l.code === code) || { code, name: code, native: "", tts: "" };
}
