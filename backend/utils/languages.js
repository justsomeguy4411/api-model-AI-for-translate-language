// Languages the app is tuned for. The model can generally handle others too,
// but we validate against this list so the UI and API stay in sync and typos
// don't silently produce garbage translations.
export const SUPPORTED_LANGUAGES = [
  "English",
  "Khmer",
  "Japanese",
  "Chinese (Simplified)",
  "Chinese (Traditional)",
  "Korean",
  "Thai",
  "Vietnamese",
  "French",
  "Spanish",
  "German",
  "Indonesian",
  "Russian",
  "Portuguese",
  "Arabic",
  "Hindi",
];

export function isSupportedLanguage(name) {
  return SUPPORTED_LANGUAGES.includes(name);
}
