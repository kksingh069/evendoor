// Emails the finished PDF to the person who made it.
//
//   POST /v1/report-mail/code       { email }                   → sends a 6-digit code
//   POST /v1/report-mail/confirm    { email, code }             → { pass }
//   POST /v1/report-mail/my-pass    (signed in)                 → { email, pass }
//   POST /v1/report-mail            { id, email, pass, report, file } → { sent }
//   PUT  /v1/report-mail/:id/:part  one part of the PDF; the email goes out with the last one
//
// Without the code, anyone could use this to write to strangers from our Gmail address.
// The pass is a signature, so there is no list of confirmed addresses to lose.
import { randomInt } from "node:crypto";
import express, { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { safeEqual, sha256 } from "../lib/crypto.js";
import * as emails from "../lib/emails.js";
import { HttpError, validate, visitorIp } from "../lib/http.js";
import { mailReady, sendMail } from "../lib/mail.js";
import { sign, whoToday } from "../lib/pass.js";
import { photoStore } from "../lib/store.js";
import { requireUser, sameOrigin } from "../middleware/auth.js";
import * as mails from "../models/reportMails.js";
import { takeUpload } from "../models/homes.js";
import { countToday, forgetOldLimits } from "../models/reports.js";

export const reportMailRouter = Router();
const limits = config.reportMail;

export const address = z.string().trim().toLowerCase().max(120).pipe(z.email("Please check this email address."));
const text = (max) => z.string().trim().max(max);
const newMail = z.object({
  id: z.uuid(),
  email: address,
  pass: text(200),
  report: z.object({
    home: text(80).min(1),
    late: z.boolean(),
    moveIn: z.iso.date(),
    photos: z.number().int().min(0).max(1000),
    done: z.number().int().min(0),
    of: z.number().int().min(0),
    problems: z.array(z.object({ text: text(120).min(1), note: text(700) })).max(200),
  }),
  file: z.object({
    name: text(120).min(1),
    sha: z.string().regex(/^[0-9a-f]{64}$/),
    parts: z.number().int().min(1).max(5, "This PDF is too big to email. Please save it and send it yourself."),
  }),
});

const passFor = (email, until) => `${until}.${sign(`mail-pass:${until}:${email}`)}`;
const givePass = (email) => passFor(email, Date.now() + limits.passDays * 86_400_000);
export function checkPass(email, pass) {
  const until = Number(pass.split(".")[0]);
  if (!(until > Date.now()) || !safeEqual(pass, passFor(email, until))) throw new HttpError(403, "confirm_email", "Please confirm this email address again.");
}

const partPath = (id, part) => `mail/${id}/${part}`;

export async function limit(what, who, most, message) {
  const day = new Date().toISOString().slice(0, 10);
  const n = await countToday(day, whoToday(who, day, what));
  if (n === 1) await forgetOldLimits(day);
  if (n > most) throw new HttpError(429, "daily_limit", message);
}
const everyone = () => limit("mail-all", "all", limits.allPerDay, "We can't send more emails today. Please save the PDF and send it yourself.");

function needMail(_req, _res, next) {
  if (!mailReady()) throw new HttpError(503, "mail_off", "Email is not switched on yet. Please save the PDF and send it yourself.");
  next();
}

async function post(message) {
  try {
    await sendMail(message);
  } catch (err) {
    console.error("Email failed:", err.message);
    throw new HttpError(502, "mail_failed", "The email could not be sent. Please try again in a few minutes.");
  }
}

reportMailRouter.post("/code", needMail, async (req, res) => {
  const { email } = validate(z.object({ email: address }), req.body);
  await limit("mail-code-ip", visitorIp(req), limits.codesPerConnection, "Many codes were asked for from this connection today. Please try again tomorrow.");
  await limit("mail-code", email, limits.codesPerAddress, "Many codes went to this address today. Please try again tomorrow.");
  await everyone();
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await mails.saveCode(sign(`mail:${email}`), sign(`mail-code:${email}:${code}`), limits.codeMinutes);
  await post(emails.confirmAddress(email, code));
  res.json({ sent: true });
});

reportMailRouter.post("/confirm", async (req, res) => {
  const { email, code } = validate(z.object({ email: address, code: z.string().trim().regex(/^\d{6}$/, "The code has 6 numbers.") }), req.body);
  const who = sign(`mail:${email}`);
  const right = await mails.tryCode(who, limits.codeTries);
  if (!right) throw new HttpError(400, "code_over", "This code no longer works. Please ask for a new one.");
  if (!safeEqual(right, sign(`mail-code:${email}:${code}`))) throw new HttpError(400, "wrong_code", "That is not the code we sent. Please check it.");
  await mails.dropCode(who);
  res.json({ pass: givePass(email) });
});

// Google has already confirmed the address of a signed-in person.
reportMailRouter.post("/my-pass", sameOrigin, requireUser, (req, res) => {
  const email = req.user.email.toLowerCase();
  res.json({ email, pass: givePass(email) });
});

reportMailRouter.post("/", needMail, async (req, res) => {
  const { id, pass, ...data } = validate(newMail, req.body);
  checkPass(data.email, pass);
  const known = await mails.find(id);
  if (known) return res.json({ sent: Boolean(known.sent_at) });
  await limit("mail-report", data.email, limits.reportsPerAddress, "Many reports went to this address today. Please save the PDF instead.");
  await everyone();
  const old = await mails.clearOld();
  await photoStore.remove(old.flatMap((m) => m.arrived.map((part) => partPath(m.id, part))));
  await mails.start(id, data);
  res.status(201).json({ sent: false });
});

const missing = () => new HttpError(404, "not_found", "This email was not started. Please try again.");

reportMailRouter.put("/:id/:part", needMail, express.raw({ type: "application/octet-stream", limit: config.storage.partBytes }), async (req, res) => {
  const { id } = req.params;
  const part = Number(req.params.part);
  const mail = z.uuid().safeParse(id).success ? await mails.find(id) : null;
  if (!mail) throw missing();
  if (mail.sent_at) return res.json({ sent: true });
  const { email, report, file } = mail.data;
  if (!Buffer.isBuffer(req.body) || !req.body.length || !Number.isInteger(part) || part < 0 || part >= file.parts) throw new HttpError(400, "bad_part", "This part of the file is not right. Please send it again.");

  // One part is the usual case, and is never stored anywhere.
  let pdf = req.body;
  if (file.parts > 1) {
    if (!(await takeUpload(new Date().toISOString().slice(0, 7), req.body.length, config.storage))) throw new HttpError(507, "storage_full", "We can't email big files right now. Please save the PDF and send it yourself.");
    await photoStore.save(partPath(id, part), req.body, "application/octet-stream");
    if ((await mails.partArrived(id, part)).length < file.parts) return res.json({ sent: false });
    const parts = [];
    for (let i = 0; i < file.parts; i++) parts.push(Buffer.from(await new Response(await photoStore.open(partPath(id, i))).arrayBuffer()));
    pdf = Buffer.concat(parts);
  }
  if (sha256(pdf) !== file.sha || !pdf.subarray(0, 1024).includes("%PDF")) throw new HttpError(400, "changed", "The PDF changed on the way. Please try again.");

  if (!(await mails.claim(id))) return res.json({ sent: true });
  try {
    await post({ ...emails.report(email, report), attachments: [{ filename: file.name, content: pdf, contentType: "application/pdf" }] });
  } catch (err) {
    await mails.unclaim(id);
    throw err;
  }
  await mails.forgetWords(id);
  if (file.parts > 1) await photoStore.remove(Array.from({ length: file.parts }, (_, i) => partPath(id, i)));
  res.json({ sent: true });
});
