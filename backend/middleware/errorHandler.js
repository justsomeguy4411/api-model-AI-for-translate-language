import { env } from "../config/env.js";

const FRIENDLY_MESSAGES = {
  provider_not_configured: "The translation service isn't configured yet. Please contact the site owner.",
  unknown_provider: "The requested translation provider isn't available.",
  streaming_not_supported: "Streaming isn't supported by the current provider.",
};

export function notFoundHandler(req, res) {
  res.status(404).json({ error: "Not found." });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (env.nodeEnv !== "production") {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  if (err?.code && FRIENDLY_MESSAGES[err.code]) {
    return res.status(503).json({ error: FRIENDLY_MESSAGES[err.code] });
  }

  if (env.nodeEnv !== "production" && err?.detail) {
    return res.status(err.status || 502).json({
      error: `Translation failed: ${err.detail}`,
    });
  }

  if (err?.status === 429 || /rate.?limit/i.test(err?.message || "")) {
    return res.status(429).json({ error: "The translation service is rate-limited right now. Please try again shortly." });
  }

  if (typeof err?.status === "number" && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: "The translation request could not be processed." });
  }

  // Timeouts, network failures, unexpected provider errors, etc.
  res.status(502).json({ error: "The translation service is temporarily unavailable. Please try again." });
}
