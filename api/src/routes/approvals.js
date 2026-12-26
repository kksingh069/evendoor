// The landlord's side. No account: the private link is the key.
// The link's code comes in a header, so it never lands in an address or a log.
//
//   GET  /v1/approvals                → the report they are asked about, and the answer if there is one
//   GET  /v1/approvals/photos/:photo
//   GET  /v1/approvals/paper/:part    → the PDF
//   PUT  /v1/approvals/photos/:photo?sha=…  the landlord's own photo, or a bill for routes/settle.js
//   POST /v1/approvals/answer         { answer, name, reason, items, photos }   once
//   POST /v1/approvals/copy           { email, pass }                   the answer and the PDF by email
//
// The tenant's side (make a link, turn it off) is in homeApprovals, mounted by routes/homes.js.
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import express, { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { sha256 } from "../lib/crypto.js";
import * as emails from "../lib/emails.js";
import { HttpError, readCookie, validate } from "../lib/http.js";
import { sendLater, sendMail } from "../lib/mail.js";
import { photoStore } from "../lib/store.js";
import { landlordPhotoPath, paperPath, photoPath, sameOrigin } from "../middleware/auth.js";
import * as approvals from "../models/approvals.js";
import { takeUpload } from "../models/homes.js";
import * as users from "../models/users.js";
import { address, checkPass, limit } from "./reportMail.js";

const limits = config.approvals;
const missing = () => new HttpError(404, "not_found", "This was not found.");

// ---- the tenant ----
export const homeApprovals = Router({ mergeParams: true });

homeApprovals.post("/", async (req, res) => {
  const { paper } = validate(z.object({ paper: z.uuid() }), req.body);
  const homeId = req.params.id;
  const report = await approvals.report(req.user.id, homeId, paper);
  if (!report) throw new HttpError(409, "not_ready", "The PDF is not saved in your account yet. Please try again in a moment.");
  const now = await approvals.openFor(paper);
  if (now && (now.answer || now.works)) return res.json({ id: now.id }); // the link they already have
  await limit("approval", String(req.user.id), limits.linksPerDay, "Many links were made today. Please try again tomorrow.");
  await approvals.closeUnanswered(homeId, "report");
  const { name, kind, moveIn, tenant, owner, rooms } = report.data;
  const photos = (await approvals.photosOf(homeId, ["in"])).map(approvals.photoForLink);
  const id = randomUUID();
  await approvals.create(id, homeId, report, { name, kind, moveIn, tenant, owner, rooms, photos }, limits.days);
  // Two taps at once: both get the link that was really made.
  res.status(201).json({ id: (await approvals.openFor(paper))?.id ?? id });
});

homeApprovals.delete("/:approval", async (req, res) => {
  if (!z.uuid().safeParse(req.params.approval).success) throw missing();
  await approvals.close(req.user.id, req.params.id, req.params.approval);
  res.status(204).end();
});

// One photo the landlord sent. Also used by routes/myData.js.
export async function sendLandlordPhoto(req, res) {
  const { id, approval, photo } = req.params;
  if (![id, approval, photo].every((x) => z.uuid().safeParse(x).success) || !(await approvals.answeredPhoto(req.user.id, id, approval, photo))) throw missing();
  await send(landlordPhotoPath(id, approval, photo), "image/jpeg", res);
}
homeApprovals.get("/:approval/photos/:photo", sendLandlordPhoto);

// ---- the landlord ----
// The private link is the key. `kind` is "report" or "settle"; without it, both may come in.
export const needsLink = (kind) => async (req, res, next) => {
  const id = approvals.idFrom(/^Bearer (\S+)$/.exec(req.headers.authorization || "")?.[1]);
  const a = id && (await approvals.find(id));
  if (!a || (kind && a.kind !== kind)) throw new HttpError(404, "no_link", "This link is not complete. Please open it again from the message you got.");
  if (a.closed_at) throw new HttpError(410, "link_off", "This link was turned off. Please ask your tenant for the newest one.");
  if (!a.answer && !a.works) throw new HttpError(410, "link_old", "This link is too old. Please ask your tenant for a new one.");
  req.approval = a;
  res.set("Cache-Control", "no-store");
  next();
};

export const approvalsRouter = Router();
approvalsRouter.use(sameOrigin);

// The tenant trying their own link must not look like the landlord.
export async function isOwn(req) {
  const token = readCookie(req, config.session.cookie);
  return Boolean(token) && (await users.bySession(token))?.id === req.approval.user_id;
}

const view = (a, own) => ({
  ...a.snapshot, own,
  pdf: a.paper_id ? { name: a.paper_name, parts: a.paper_parts } : null,
  sealed: a.sealed_at, sent: a.created_at, expires: a.expires_at,
  answer: a.answer, answeredBy: a.name, reason: a.reason, items: a.items, landlordPhotos: a.photos, answered: a.answered_at, email: approvals.hint(a.email),
});

approvalsRouter.get("/", needsLink("report"), async (req, res) => {
  const own = await isOwn(req);
  if (!own) await approvals.opened(req.approval.id);
  res.json(view(req.approval, own));
});

async function send(path, type, res) {
  const stream = await photoStore.open(path);
  if (!stream) throw missing();
  res.set({ "Content-Type": type, "Cache-Control": "private, no-store" });
  Readable.fromWeb(stream).pipe(res);
}
// Only photos that were in the report when it was sent, never ones added later.
approvalsRouter.get("/photos/:photo", needsLink(), async (req, res) => {
  const { id, home_id, snapshot, photos } = req.approval;
  const { photo } = req.params;
  if (photos.some((p) => p.id === photo)) return send(landlordPhotoPath(home_id, id, photo), "image/jpeg", res);
  if (!snapshot.photos.some((p) => p.id === photo)) throw missing();
  await send(photoPath(home_id, photo), "image/jpeg", res);
});

export const ownLink = () => new HttpError(403, "own_link", "This is your own report. Only your landlord can answer it.");

approvalsRouter.put("/photos/:photo", needsLink(), express.raw({ type: "image/jpeg", limit: config.storage.photoBytes }), async (req, res) => {
  const a = req.approval;
  const { photo } = req.params;
  const { sha } = validate(z.object({ sha: z.string().regex(/^[0-9a-f]{64}$/) }), req.query);
  if (!z.uuid().safeParse(photo).success) throw missing();
  if (a.answer) throw new HttpError(409, "answered", "This report was already answered.");
  if (await isOwn(req)) throw ownLink();
  const data = req.body;
  if (!Buffer.isBuffer(data) || data.length < 4 || data.readUInt16BE(0) !== 0xffd8) throw new HttpError(400, "not_a_photo", "This is not a JPEG photo.");
  if (sha256(data) !== sha) throw new HttpError(400, "changed", "The photo changed on the way. Please send it again.");
  const here = await approvals.photosFrom(a.id);
  if (here.some((p) => p.id === photo)) return res.json({ saved: true });
  if (here.length >= (a.kind === "settle" ? config.settle : limits).uploads) throw new HttpError(409, "too_many_photos", "Too many photos were sent with this link. Please answer without more photos.");
  if (!(await takeUpload(new Date().toISOString().slice(0, 7), data.length, config.storage))) throw new HttpError(507, "storage_full", "We can't take more photos right now. Please answer without them.");
  await photoStore.save(landlordPhotoPath(a.home_id, a.id, photo), data);
  await approvals.addPhoto(a.id, photo, sha, data.length);
  res.status(201).json({ saved: true });
});
approvalsRouter.get("/paper/:part", needsLink(), async (req, res) => {
  const part = Number(req.params.part);
  const { paper_id, paper_parts, home_id } = req.approval;
  if (!paper_id || !Number.isInteger(part) || part < 0 || part >= paper_parts) throw missing();
  await send(paperPath(home_id, paper_id, part), "application/octet-stream", res);
});

const answerSchema = z
  .object({
    answer: z.enum(["agree", "disagree"]),
    name: z.string().trim().min(2, "Please write your name.").max(60),
    reason: z.string().trim().max(1000).default(""),
    items: z.array(z.string().max(70)).max(200).default([]),
    photos: z.array(z.uuid()).max(limits.photos, `You can add ${limits.photos} photos.`).default([]),
  })
  .refine((a) => a.answer === "agree" || a.reason || a.items.length || a.photos.length, { message: "Please choose what is wrong, or write it.", path: ["reason"] });

approvalsRouter.post("/answer", needsLink("report"), async (req, res) => {
  const a = req.approval;
  const said = validate(answerSchema, req.body);
  if (await isOwn(req)) throw ownLink();
  const known = new Set(a.snapshot.rooms.flatMap((r) => Object.keys(r.checks).map((c) => `${r.id}/${c}`)));
  const items = said.answer === "disagree" ? [...new Set(said.items)].filter((i) => known.has(i)) : [];
  const reason = said.answer === "disagree" ? said.reason : "";
  const sent = said.answer === "disagree" && said.photos.length ? await approvals.photosFrom(a.id) : [];
  const photos = sent.filter((p) => said.photos.includes(p.id)).map((p) => ({ id: p.id, sha: p.sha256 }));
  const at = await approvals.answer(a.id, { ...said, reason, items, photos, device: emails.deviceName(req.headers["user-agent"]) });
  const saved = await approvals.find(a.id);
  if (!at) {
    // The first answer was saved but its reply got lost: the same answer again is fine.
    if (saved.answer === said.answer && saved.name === said.name) return res.json(view(saved, false));
    throw new HttpError(409, "answered", "This report was already answered.");
  }
  sendLater(emails.landlordAnswered({ email: a.owner_email, name: a.owner_name }, saved));
  res.json(view(saved, false));
});

approvalsRouter.post("/copy", needsLink("report"), async (req, res) => {
  const a = req.approval;
  const { email, pass } = validate(z.object({ email: address, pass: z.string().max(200) }), req.body);
  checkPass(email, pass);
  if (!a.answer) throw new HttpError(409, "no_answer", "Please answer first.");
  if (await isOwn(req)) throw new HttpError(403, "own_link", "This is your own report. Only your landlord can use this.");
  await limit("approval-copy", a.id, limits.copiesPerDay, "This was already emailed a few times today.");
  let attachments;
  if (a.paper_id) {
    const parts = [];
    for (let i = 0; i < a.paper_parts; i++) {
      const stream = await photoStore.open(paperPath(a.home_id, a.paper_id, i));
      if (!stream) throw missing();
      parts.push(Buffer.from(await new Response(stream).arrayBuffer()));
    }
    attachments = [{ filename: a.paper_name, content: Buffer.concat(parts), contentType: "application/pdf" }];
  }
  try {
    await sendMail({ ...emails.landlordCopy(email, a), attachments });
  } catch (err) {
    console.error("Email failed:", err.message);
    throw new HttpError(502, "mail_failed", "The email could not be sent. Please try again in a few minutes.");
  }
  await approvals.setEmail(a.id, email);
  res.json({ sent: true, email: approvals.hint(email) });
});
