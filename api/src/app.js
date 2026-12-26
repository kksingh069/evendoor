// Builds the Express app. No `listen()` here, so tests and Vercel can use it directly.
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config.js";
import { healthRouter } from "./routes/health.js";
import { adminRouter } from "./routes/admin.js";
import { approvalsRouter } from "./routes/approvals.js";
import { authRouter } from "./routes/auth.js";
import { homesRouter } from "./routes/homes.js";
import { myDataRouter } from "./routes/myData.js";
import { remindersRouter } from "./routes/reminders.js";
import { reportMailRouter } from "./routes/reportMail.js";
import { sealsRouter } from "./routes/seals.js";
import { settleRouter } from "./routes/settle.js";
import { surveyRouter } from "./routes/survey.js";
import { notFound, errorHandler } from "./middleware/errors.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  // The browser calls this API directly, so the daily limit sees the visitor
  // and not our own website. Only our website may do so.
  app.use(cors({ origin: config.webOrigins }));
  app.use("/v1/homes", homesRouter); // these two read their own, bigger bodies
  app.use("/v1/settle", settleRouter);
  app.post("/v1/report-mail", express.json({ limit: "200kb" })); // a long list of problems
  app.use(express.json({ limit: "10kb" }));

  app.get("/", (_req, res) => {
    res.json({ service: "evendoor-api", message: "Evendoor API is running.", try: ["/health", "/v1/stats"] });
  });
  app.use("/health", healthRouter);
  app.use("/auth", authRouter);
  app.use("/v1/admin", adminRouter);
  app.use("/v1/my-data", myDataRouter);
  app.use("/v1/approvals", approvalsRouter);
  app.use("/v1/reminders", remindersRouter);
  app.use("/v1/report-mail", reportMailRouter);
  app.use("/v1/seals", sealsRouter);
  app.use("/v1", surveyRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

// Vercel runs this default export.
export default createApp();
