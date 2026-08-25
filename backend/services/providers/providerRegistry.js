import { huggingFaceProvider } from "./huggingFaceProvider.js";
import { roboflowProvider } from "./openAiCompatibleProvider.js";
import { env } from "../../config/env.js";

// Every provider must implement: { id, defaultModel, translate(), detect(), translateStream() }
// To add a new provider (e.g. OpenAI, Replicate, Anthropic):
//   1. Create services/providers/yourProvider.js implementing the same shape.
//   2. Register it below.
//   3. Set AI_PROVIDER=yourProviderId in .env (or pass ?provider= per request).
// No other file in the app needs to change.
const PROVIDERS = {
  huggingface: huggingFaceProvider,
  roboflow: roboflowProvider,
};

export function getProvider(providerId) {
  const id = providerId || env.aiProvider;
  const provider = PROVIDERS[id];
  if (!provider) {
    const err = new Error(`unknown_provider: ${id}`);
    err.code = "unknown_provider";
    throw err;
  }
  return provider;
}

export function listProviders() {
  return Object.values(PROVIDERS).map((p) => ({ id: p.id, defaultModel: p.defaultModel }));
}
