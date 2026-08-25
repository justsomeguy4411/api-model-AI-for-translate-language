import { Router } from "express";
import { translateText, detectLanguage, streamTranslation } from "../services/aiTranslator.js";
import { validateTranslateRequest, validateDetectRequest } from "../middleware/validation.js";
import { translateRateLimiter } from "../middleware/rateLimiter.js";
import { listProviders } from "../services/providers/providerRegistry.js";
import { SUPPORTED_LANGUAGES } from "../utils/languages.js";
import { MODES } from "../utils/prompt.js";
import { env } from "../config/env.js";

const router = Router();

router.get("/languages", (req, res) => {
  res.json({ languages: SUPPORTED_LANGUAGES, modes: Object.entries(MODES).map(([id, m]) => ({ id, ...m })) });
});

router.get("/providers", (req, res) => {
  res.json({ activeProvider: env.aiProvider, providers: listProviders() });
});

router.post("/translate", translateRateLimiter, validateTranslateRequest, async (req, res, next) => {
  try {
    const { text, sourceLanguage, targetLanguage, autoDetect, mode, context, provider, model } = req.validated;
    const result = await translateText({
      text,
      sourceLanguage,
      targetLanguage,
      autoDetect,
      mode,
      context,
      provider,
      model,
    });
    res.json({
      translation: result.translation,
      detectedLanguage: result.detectedLanguage,
      sourceLanguage: autoDetect ? result.detectedLanguage : sourceLanguage,
      targetLanguage,
      modelUsed: result.modelUsed,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/detect", translateRateLimiter, validateDetectRequest, async (req, res, next) => {
  try {
    const { text, provider, model } = req.validated;
    const result = await detectLanguage({ text, provider, model });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Server-Sent Events streaming translation. Source language must be known
// (run /detect first if the user picked "auto").
router.post("/translate/stream", translateRateLimiter, validateTranslateRequest, async (req, res, next) => {
  const { text, sourceLanguage, targetLanguage, autoDetect, mode, context, provider, model } = req.validated;

  if (autoDetect) {
    return res.status(400).json({ error: "Streaming requires a known source language. Call /api/detect first." });
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  try {
    const chunks = streamTranslation({ text, sourceLanguage, targetLanguage, mode, context, provider, model });
    for await (const delta of chunks) {
      res.write(`data: ${JSON.stringify({ delta })}\n\n`);
    }
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: "Translation failed. Please try again." })}\n\n`);
    res.end();
    // Log server-side without crashing the response that's already sent.
    // eslint-disable-next-line no-console
    if (env.nodeEnv !== "production") console.error(err);
  }
});

export default router;
