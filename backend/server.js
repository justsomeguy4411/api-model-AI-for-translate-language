import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env, assertConfigured } from "./config/env.js";
import translationRoutes from "./routes/translation.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

assertConfigured();

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.frontendOrigins,
    methods: ["GET", "POST"],
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", provider: env.aiProvider });
});

app.use("/api", translationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(`AI Translator backend listening on http://localhost:${env.port}`);
  // eslint-disable-next-line no-console
  console.log(`Active provider: ${env.aiProvider} (models: ${env.huggingface.models.join(", ")})`);
});
