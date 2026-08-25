import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

export const translateRateLimiter = rateLimit({
  windowMs: env.rateLimit.windowMinutes * 60 * 1000,
  max: env.rateLimit.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many translation requests. Please slow down and try again shortly." },
});
