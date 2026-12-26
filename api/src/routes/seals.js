// Seals: proof that a PDF existed on a date and has not changed since.
//
// The phone works out the PDF's fingerprint (SHA-256) and sends only that. We keep the
// first time we saw it. Changing one letter in the PDF gives a different fingerprint.
//
//   POST /v1/seals        { sha256 } → { sealedAt }
//   GET  /v1/seals/:sha256           → { sealedAt, landlord } or 404. `landlord` is their answer, if there is one
import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { sql } from "../db.js";
import { HttpError, validate, visitorIp } from "../lib/http.js";
import { whoToday } from "../lib/pass.js";
import { forFile } from "../models/approvals.js";
import { countToday, forgetOldLimits } from "../models/reports.js";

export const sealsRouter = Router();
const print = z.string().regex(/^[0-9a-f]{64}$/, "This is not a fingerprint.");
const find = async (sha) => (await sql`SELECT sealed_at FROM seals WHERE sha256 = ${sha}`)[0]?.sealed_at;

sealsRouter.post("/", async (req, res) => {
  const { sha256 } = validate(z.object({ sha256: print }), req.body);
  // Sealing again must never move the date.
  const before = await find(sha256);
  if (before) return res.json({ sealedAt: before });

  const day = new Date().toISOString().slice(0, 10);
  const n = await countToday(day, whoToday(visitorIp(req), day, "seal"));
  if (n === 1) await forgetOldLimits(day);
  if (n > config.sealsPerDay) throw new HttpError(429, "daily_limit", "Many files were dated from this connection today. Please try again tomorrow.");
  await sql`INSERT INTO seals (sha256) VALUES (${sha256}) ON CONFLICT DO NOTHING`;
  res.status(201).json({ sealedAt: await find(sha256) });
});

sealsRouter.get("/:sha", async (req, res) => {
  const sealedAt = print.safeParse(req.params.sha).success && (await find(req.params.sha));
  if (!sealedAt) throw new HttpError(404, "not_sealed", "We have never seen this exact file.");
  res.json({ sealedAt, landlord: await forFile(req.params.sha) });
});
