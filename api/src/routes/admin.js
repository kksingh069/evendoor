// The admin area. Only the emails in ADMIN_EMAILS get in; for everyone else these
// routes look as if they don't exist. Every change is written to admin_log.
//
//   GET    /v1/admin/overview
//   GET    /v1/admin/people?q=&stage=&due=1&page=1
//   GET    /v1/admin/people/:id
//   POST   /v1/admin/people/:id/notes          { body }
//   DELETE /v1/admin/people/:id/notes/:note
//   PUT    /v1/admin/people/:id/follow-up      { on: "2026-12-30" or null }
//   POST   /v1/admin/people/:id/sign-out       → signs them out on every device
//   POST   /v1/admin/people/:id/data-link      → emails them a private link to their own data, for 48 hours
//   DELETE /v1/admin/people/:id/data-link      → stops the link
//   DELETE /v1/admin/people/:id                { email }  must match, so a slip deletes nobody
//   GET    /v1/admin/answers?page=1            → survey answers
//   PUT    /v1/admin/answers/:id               { hidden }
//   GET    /v1/admin/log
import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { HttpError, validate } from "../lib/http.js";
import { mailReady, sendMail } from "../lib/mail.js";
import { photoStore } from "../lib/store.js";
import { requireAdmin, sameOrigin } from "../middleware/auth.js";
import { filesOf } from "./homes.js";
import * as admin from "../models/admin.js";
import * as links from "../models/dataLinks.js";
import * as users from "../models/users.js";

export const adminRouter = Router();
const PAGE = 50;
const missing = () => new HttpError(404, "not_found", "This was not found. It may have been deleted.");
const page = z.coerce.number().int().min(1).max(10000).default(1);
const listSchema = z.object({ q: z.string().trim().max(100).default(""), stage: z.enum(["joined", "home", "photos", "report"]).optional(), due: z.literal("1").optional(), page });
const noteSchema = z.object({ body: z.string().trim().min(1, "Please write a note first.").max(1000, "A note can have up to 1,000 letters.") });
const number = (_req, _res, next, id) => next(/^\d{1,15}$/.test(id) ? undefined : missing());

adminRouter.use(sameOrigin, requireAdmin, (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
adminRouter.param("id", number);
adminRouter.param("note", number);

// Total sits on each row; take it out once.
const paged = (rows, now) => ({ total: rows[0]?.total ?? 0, page: now, pages: Math.max(1, Math.ceil((rows[0]?.total ?? 0) / PAGE)), rows: rows.map((r) => ({ ...r, total: undefined })) });

async function find(id) {
  const person = await admin.person(id);
  if (!person) throw missing();
  return person;
}
const dataLetter = (p, url) => ({
  to: p.email,
  subject: "Your Evendoor data",
  lines: [
    `Hello${p.name ? ` ${p.name.split(" ")[0]}` : ""},`,
    "You asked for the data you saved in Evendoor. The link below lets you download your photos, papers and notes in one file.",
    "It works for 48 hours. Please don't forward it, because anyone with the link can open your files.",
    "If you didn't ask for this, please reply and tell us.",
  ],
  button: { label: "Download my data", url },
});
const note = (req, action, about) => admin.log(req.user.email, action, about);

adminRouter.get("/overview", async (_req, res) => {
  const [numbers, stages, due] = await Promise.all([admin.overview(new Date().toISOString().slice(0, 7)), admin.stages(), admin.people({ due: true, limit: 10 })]);
  res.json({
    ...numbers,
    limits: { bytes: config.storage.totalBytes, uploads: config.storage.uploadsPerMonth, answers: config.survey.goal },
    stages: Object.fromEntries(["joined", "home", "photos", "report"].map((s) => [s, stages.find((r) => r.stage === s)?.people ?? 0])),
    due: due.map((p) => ({ id: p.id, name: p.name, email: p.email, follow_up_on: p.follow_up_on })),
  });
});

adminRouter.get("/people", async (req, res) => {
  const f = validate(listSchema, req.query);
  res.json(paged(await admin.people({ q: f.q, stage: f.stage ?? null, due: Boolean(f.due), limit: PAGE, offset: (f.page - 1) * PAGE }), f.page));
});
adminRouter.get("/people/:id", async (req, res) => {
  const person = await find(req.params.id);
  res.json({ ...person, link: await links.of(req.params.id), you: person.id === String(req.user.id) });
});

adminRouter.post("/people/:id/notes", async (req, res) => {
  const { body } = validate(noteSchema, req.body);
  await find(req.params.id);
  const [saved] = await admin.addNote(req.params.id, body);
  await note(req, "Added a note", `Person ${req.params.id}`);
  res.status(201).json(saved);
});
adminRouter.delete("/people/:id/notes/:note", async (req, res) => {
  const gone = await admin.removeNote(req.params.id, req.params.note);
  if (gone.length) await note(req, "Deleted a note", `Person ${req.params.id}`);
  res.status(204).end();
});

adminRouter.put("/people/:id/follow-up", async (req, res) => {
  const { on } = validate(z.object({ on: z.iso.date("Please choose a date.").nullable() }), req.body);
  await find(req.params.id);
  await admin.followUp(req.params.id, on);
  await note(req, on ? "Set a follow-up" : "Cleared a follow-up", `Person ${req.params.id}`);
  res.json({ follow_up_on: on });
});

adminRouter.post("/people/:id/sign-out", async (req, res) => {
  await find(req.params.id);
  await admin.signOutEverywhere(req.params.id);
  await note(req, "Signed out everywhere", `Person ${req.params.id}`);
  res.status(204).end();
});

// The link goes straight to the person's own email, so the admin never sees it. Only when
// email is not set up, or Gmail refuses, does the admin get the link to pass on by hand.
adminRouter.post("/people/:id/data-link", async (req, res) => {
  const person = await find(req.params.id);
  const { token, expires_at } = await links.create(req.params.id, config.dataLinkHours);
  // After #, so browsers never send it to any server as part of the address.
  const url = `${config.webUrl}/my-data#${token}`;
  const sent = mailReady() && (await sendMail(dataLetter(person, url)).then(() => true, (err) => (console.error("Email failed:", err.message), false)));
  await note(req, sent ? "Emailed a data link" : "Made a data link", `Person ${req.params.id}`);
  res.status(201).json({ sent, expires_at, ...(!sent && { url }) });
});
adminRouter.delete("/people/:id/data-link", async (req, res) => {
  await links.remove(req.params.id);
  await note(req, "Stopped a data link", `Person ${req.params.id}`);
  res.status(204).end();
});

adminRouter.delete("/people/:id", async (req, res) => {
  const person = await find(req.params.id);
  if (person.id === String(req.user.id)) throw new HttpError(409, "own_account", "This is your own account. Delete it from My homes instead.");
  const typed = String(req.body?.email ?? "").trim().toLowerCase();
  if (typed !== person.email.toLowerCase()) throw new HttpError(400, "wrong_email", "The email does not match. Nothing was deleted.");
  await photoStore.remove(await filesOf(req.params.id));
  await users.remove(req.params.id);
  await note(req, "Deleted an account", `Person ${req.params.id}`);
  res.status(204).end();
});

adminRouter.get("/answers", async (req, res) => {
  const f = validate(z.object({ page }), req.query);
  res.json(paged(await admin.answers({ limit: PAGE, offset: (f.page - 1) * PAGE }), f.page));
});
adminRouter.put("/answers/:id", async (req, res) => {
  const { hidden } = validate(z.object({ hidden: z.boolean() }), req.body);
  if (!(await admin.hideAnswer(req.params.id, hidden)).length) throw missing();
  await note(req, hidden ? "Hid a survey answer" : "Showed a survey answer", `Answer ${req.params.id}`);
  res.json({ hidden });
});

adminRouter.get("/log", async (_req, res) => res.json({ rows: await admin.history() }));
