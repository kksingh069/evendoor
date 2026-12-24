// Builds the Express app. No `listen()` here, so tests and Vercel can use it directly.
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config.js";
import { healthRouter } from "./routes/health.js";
import { surveyRouter } from "./routes/survey.js";
import { notFound, errorHandler } from "./middleware/errors.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  // The browser calls this API directly, so the daily limit sees the visitor
  // and not our own website. Only our website may do so.
  app.use(cors({ origin: config.webOrigins }));
  app.use(express.json({ limit: "10kb" }));

  app.get("/", (_req, res) => {
    res.json({ service: "evendoor-api", message: "Evendoor API is running.", try: ["/health", "/v1/stats"] });
  });
  app.use("/health", healthRouter);
  app.use("/v1", surveyRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

// Vercel runs this default export.
export default createApp();
