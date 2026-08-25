import { env } from "../config/env.js";
import { isSupportedLanguage } from "../utils/languages.js";
import { MODES } from "../utils/prompt.js";

export function validateTranslateRequest(req, res, next) {
  const { text, sourceLanguage, targetLanguage, mode, context } = req.body || {};

  if (typeof text !== "string" || text.trim().length === 0) {
    return res.status(400).json({ error: "Please enter some text to translate." });
  }

  if (text.length > env.maxInputChars) {
    return res.status(400).json({
      error: `Your text is too long. Please keep it under ${env.maxInputChars.toLocaleString()} characters.`,
    });
  }

  if (typeof targetLanguage !== "string" || !isSupportedLanguage(targetLanguage)) {
    return res.status(400).json({ error: "Please choose a supported target language." });
  }

  const autoDetect = !sourceLanguage || sourceLanguage === "auto";
  if (!autoDetect && !isSupportedLanguage(sourceLanguage)) {
    return res.status(400).json({ error: "Please choose a supported source language." });
  }

  if (sourceLanguage && sourceLanguage !== "auto" && sourceLanguage === targetLanguage) {
    return res.status(400).json({ error: "Source and target languages can't be the same." });
  }

  if (mode && !MODES[mode]) {
    return res.status(400).json({ error: "Unknown translation mode." });
  }

  if (context && (typeof context !== "string" || context.length > 200)) {
    return res.status(400).json({ error: "Context must be 200 characters or fewer." });
  }

  req.validated = {
    text,
    sourceLanguage: autoDetect ? null : sourceLanguage,
    targetLanguage,
    autoDetect,
    mode: mode || "standard",
    context: context || "",
    provider: typeof req.body.provider === "string" ? req.body.provider : undefined,
    model: typeof req.body.model === "string" ? req.body.model : undefined,
  };

  next();
}

export function validateDetectRequest(req, res, next) {
  const { text } = req.body || {};
  if (typeof text !== "string" || text.trim().length === 0) {
    return res.status(400).json({ error: "Please enter some text to detect." });
  }
  if (text.length > env.maxInputChars) {
    return res.status(400).json({
      error: `Your text is too long. Please keep it under ${env.maxInputChars.toLocaleString()} characters.`,
    });
  }
  req.validated = {
    text,
    provider: typeof req.body.provider === "string" ? req.body.provider : undefined,
    model: typeof req.body.model === "string" ? req.body.model : undefined,
  };
  next();
}
