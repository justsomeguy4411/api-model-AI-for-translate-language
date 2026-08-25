import "dotenv/config";

function required(name, fallback = undefined) {
  const v = process.env[name] ?? fallback;
  return v;
}

export const env = {
  port: Number(required("PORT", 8787)),
  nodeEnv: required("NODE_ENV", "development"),
  frontendOrigins: required("FRONTEND_ORIGIN", "http://localhost:5173,http://localhost:5175")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),

  aiProvider: required("AI_PROVIDER", "huggingface"),

  huggingface: {
    token: required("HF_TOKEN", ""),
    models: required("HF_MODELS", "meta-llama/Llama-3.1-8B-Instruct,CohereForAI/aya-101,mistralai/Mistral-Nemo-Instruct-2407")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
    maxTokens: Number(required("HF_MAX_TOKENS", 2000)),
  },

  roboflow: {
    apiKey: required("ROBOFLOW_API_KEY", ""),
    baseUrl: required("ROBOFLOW_BASE_URL", "https://infer.roboflow.com"),
    model: required("ROBOFLOW_MODEL", "gemma-3-4b-it"),
    maxTokens: Number(required("ROBOFLOW_MAX_TOKENS", 2000)),
  },

  openAiCompatible: {
    apiKey: required("OPENAI_COMPATIBLE_API_KEY", ""),
    baseUrl: required("OPENAI_COMPATIBLE_BASE_URL", "https://router.huggingface.co/v1"),
    model: required("OPENAI_COMPATIBLE_MODEL", "meta-llama/Llama-3.1-8B-Instruct"),
    maxTokens: Number(required("OPENAI_COMPATIBLE_MAX_TOKENS", 2000)),
  },

  maxInputChars: Number(required("MAX_INPUT_CHARS", 5000)),
  rateLimit: {
    windowMinutes: Number(required("RATE_LIMIT_WINDOW_MINUTES", 15)),
    maxRequests: Number(required("RATE_LIMIT_MAX_REQUESTS", 60)),
  },
};

export function assertConfigured() {
  if (env.aiProvider === "huggingface" && !env.huggingface.token) {
    // eslint-disable-next-line no-console
    console.warn(
      "[config] HF_TOKEN is not set. Requests to Hugging Face will fail until you add one to backend/.env"
    );
  }
}
