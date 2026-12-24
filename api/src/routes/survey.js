// The survey: get a form pass, send a report, read the public numbers.
import { Router } from "express";
import { config } from "../config.js";
import { HttpError, validate } from "../lib/http.js";
import { checkPass, makePass, whoToday } from "../lib/pass.js";
import { reportSchema } from "../lib/surveySchema.js";
import { publicStats } from "../lib/stats.js";
import * as reports from "../models/reports.js";

export const surveyRouter = Router();

// On Vercel this header is set by Vercel itself, so a visitor can't fake it.
// Anywhere else it could be faked, so we use the real connection.
function visitorIp(req) {
  return (config.onVercel && req.headers["x-real-ip"]) || req.socket.remoteAddress || "unknown";
}

surveyRouter.get("/pass", (_req, res) => {
  res.set("Cache-Control", "no-store").json({ pass: makePass() });
});

surveyRouter.post("/reports", async (req, res) => {
  // A filled hidden field means a bot. Say "saved" so it doesn't learn anything.
  if (req.body?.website) return res.status(201).json({ saved: true });

  const report = validate(reportSchema, req.body);

  // A double tap or a retry on a bad network: already saved, so all is well.
  // Checked before the pass and the limit, so it can never turn into an error.
  if (await reports.exists(report.submissionId)) return res.json({ saved: true, repeated: true });

  checkPass(report.pass);

  const day = new Date().toISOString().slice(0, 10);
  const count = await reports.countToday(day, whoToday(visitorIp(req), day));
  if (count === 1) await reports.forgetOldLimits(day);
  if (count > config.survey.perDay) {
    throw new HttpError(429, "daily_limit", "Many reports came from this connection today. Please try again tomorrow.");
  }

  const added = await reports.add(report);
  res.status(added ? 201 : 200).json({ saved: true, repeated: !added });
});

surveyRouter.get("/stats", async (_req, res) => {
  const [rows, reasons] = await Promise.all([reports.totals(), reports.reasonCounts()]);
  // Shared for a minute, so a busy day doesn't mean a busy database.
  res.set("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
  res.json(publicStats(rows, reasons));
});
