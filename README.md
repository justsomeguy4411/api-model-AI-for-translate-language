# AI Translator

A production-shaped AI translator: **Vite + React frontend**, **Node/Express backend**, and a **swappable AI model layer** built on Hugging Face's Inference Providers router. The API key never touches the browser.

```
React/Vite Frontend  →  Express Backend (/api/translate)  →  Hugging Face router  →  chosen model  →  back to Frontend
```

## Project structure

```
translator/
├── backend/
│   ├── config/env.js               # loads & validates environment variables
│   ├── routes/translation.js       # /api/translate, /api/detect, /api/translate/stream, /api/languages, /api/providers
│   ├── services/aiTranslator.js    # provider-agnostic service used by routes
│   ├── services/providers/
│   │   ├── providerRegistry.js     # maps provider id -> implementation (add new providers here)
│   │   └── huggingFaceProvider.js  # calls Hugging Face's chat-completions router
│   ├── middleware/                 # validation, rate limiting, error handling
│   ├── utils/prompt.js             # the system prompt shared by every provider
│   └── server.js
└── frontend/
    └── src/
        ├── components/             # Translator, LanguageSelector, TranslationBox, History, Settings
        ├── hooks/useTranslator.js  # all translator state + logic
        ├── services/translationApi.js
        └── data/                   # languages.js, modes.js
```

## 1. Get a Hugging Face token

1. Create a free account at huggingface.co if you don't have one.
2. Go to **Settings → Access Tokens** and create a token with at least **read** access (`https://huggingface.co/settings/tokens`).
3. Some gated models require you to accept their license on the model page first — if a model returns a 403, check that.

## 2. Run the backend

```bash
cd backend
cp .env.example .env
# paste your token into HF_TOKEN in .env
npm install
npm run dev
```

The API comes up at `http://localhost:8787`. Check `GET /api/health`.

## 3. Run the frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

## Swapping models (the whole point of this setup)

Everything AI-related is isolated behind `services/providers/`. To try a different model **you don't need to touch any route, component, or business logic** — three options, from quickest to most flexible:

**A. Change the default for everyone** — edit `HF_MODEL` in `backend/.env` and restart the server.

**B. Change it per-session from the UI** — open **Settings** in the app and type a model id (e.g. `CohereForAI/aya-expanse-32b`) into "Model override." It's sent as `model` in the request body and used for just that session, no redeploy needed.

**C. Add a whole new provider** (OpenAI, Replicate, Anthropic, a local model, etc.) — create `backend/services/providers/yourProvider.js` exporting `{ id, defaultModel, translate(), detect(), translateStream() }` with the same shapes as `huggingFaceProvider.js`, register it in `providerRegistry.js`, then set `AI_PROVIDER=yourProviderId`. Routes and the frontend never change.

### Models worth trying for translation

Any chat-capable ("instruct") model exposed by Hugging Face's [Inference Providers](https://huggingface.co/docs/inference-providers) works, since the app talks to the OpenAI-compatible router at `https://router.huggingface.co/v1/chat/completions`. A few starting points:

| Model | Notes |
|---|---|
| `meta-llama/Llama-3.1-8B-Instruct` | Fast, solid general multilingual quality. Default. |
| `Qwen/Qwen2.5-72B-Instruct` | Strong multilingual output, larger/slower. |
| `mistralai/Mistral-Nemo-Instruct-2407` | Good quality/speed balance. |
| `CohereForAI/aya-expanse-32b` | Built specifically for multilingual translation quality. |
| `CohereForAI/aya-101` | Widest language coverage (101 languages), including Khmer — worth trying if Llama/Qwen output feels rough for Khmer. |

Availability on the router changes over time and some models are gated — always check the model's page on huggingface.co before relying on it in production.

**Pure MT models** (e.g. `facebook/nllb-200-distilled-600M`, `Helsinki-NLP/opus-mt-*`) are *not* wired in here on purpose: they translate literally and can't follow the tone/mode/context instructions this app is built around. If you specifically want a lightweight literal-translation fallback, that would be a good candidate for a second provider (option C above).

## API

### `POST /api/translate`
```json
{
  "text": "That's sick.",
  "sourceLanguage": "English",
  "targetLanguage": "Khmer",
  "mode": "casual",
  "context": "Gaming",
  "provider": "huggingface",
  "model": "CohereForAI/aya-expanse-32b"
}
```
`sourceLanguage` can be omitted or `"auto"` to auto-detect. `provider` and `model` are optional overrides.

Response:
```json
{
  "translation": "ស្អាតមែន!",
  "detectedLanguage": null,
  "sourceLanguage": "English",
  "targetLanguage": "Khmer",
  "modelUsed": "CohereForAI/aya-expanse-32b"
}
```

### `POST /api/detect`
`{ "text": "..." }` → `{ "language": "Japanese", "confidence": "High" }`

### `POST /api/translate/stream`
Same body as `/translate`, but `sourceLanguage` must already be resolved (not `"auto"`). Responds with Server-Sent Events (`data: {"delta": "..."}` chunks, ending with `data: [DONE]`).

### `GET /api/languages`
Returns the supported language list and translation modes, so the frontend and backend never drift out of sync.

### `GET /api/providers`
Returns the active provider and its default model, used by the Settings panel.

## Security notes

- The Hugging Face token lives only in `backend/.env` and is never sent to the browser.
- `helmet` sets baseline security headers; `cors` restricts which origins may call the API (`FRONTEND_ORIGIN`).
- Input is validated and length-capped (`MAX_INPUT_CHARS`, default 5,000) before it reaches the model.
- `express-rate-limit` caps requests per IP (`RATE_LIMIT_*` in `.env`).
- Error responses are generic ("Translation failed. Please try again.") — raw provider errors are logged server-side only, never returned to the client.

## What's implemented vs. left as an extension point

Implemented: text translation, auto-detect, 5 translation modes, optional free-text/preset context, streaming, translation history (localStorage, favorite/delete/reopen), copy, clear, swap, text-to-speech (browser `speechSynthesis`), character limits, friendly error states, rate limiting, provider/model abstraction.

Reasonable next steps if you extend this: conversation mode (multi-speaker), a database-backed history for signed-in users, response caching for repeated translations, and a second provider (e.g. a literal-MT fallback or OpenAI) to prove out the abstraction further.

## A note on testing

This project was generated in a sandboxed environment without network or npm access, so the two `npm install` steps above haven't been run or verified end-to-end yet. The code follows standard, current APIs for Express, Vite, and Hugging Face's router, but budget a first run to shake out any version-specific surprises — most likely spots would be the exact SSE event shape from the router (`services/providers/huggingFaceProvider.js`) and Vite's default dev-server behavior.
