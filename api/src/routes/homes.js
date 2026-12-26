// The safe copy of move-in reports. The phone is where the work happens; this only
// receives what the phone sends, and gives it back on another device.
//
//   GET    /v1/homes                    → every home, with its photo list
//   PUT    /v1/homes/:id                → save one home (rooms, checks, notes)
//   DELETE /v1/homes/:id
//   POST   /v1/homes/:id/approvals      { paper } → a link for the landlord (routes/approvals.js)
//   DELETE /v1/homes/:id/approvals/:approval → turn the link off
//   GET    /v1/homes/:id/approvals/:approval/photos/:photo → a photo the landlord sent
//   PUT    /v1/homes/:id/photos/:photo  → one JPEG; details are in the query
//   GET    /v1/homes/:id/photos/:photo
//   DELETE /v1/homes/:id/photos/:photo
//   PUT    /v1/homes/:id/papers/:paper        → one part of a PDF or picture; details in the query
//   GET    /v1/homes/:id/papers/:paper/:part
//   DELETE /v1/homes/:id/papers/:paper
import { Readable } from "node:stream";
import express, { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { sha256 } from "../lib/crypto.js";
import { homeSchema, paperSchema, photoSchema } from "../lib/homeSchema.js";
import { HttpError, validate } from "../lib/http.js";
import { photoStore } from "../lib/store.js";
import { homeApprovals } from "./approvals.js";
import { homeSettlement } from "./settle.js";
import { landlordPhotoPath, paperPath, photoPath, requireUser, sameOrigin } from "../middleware/auth.js";
import * as approvals from "../models/approvals.js";
import * as homes from "../models/homes.js";
import * as settlements from "../models/settlements.js";

export const homesRouter = Router();
const limits = config.storage;
const missing = () => new HttpError(404, "not_found", "This was not found in your account.");

homesRouter.use(sameOrigin, requireUser);
homesRouter.param("id", (_req, _res, next, id) => next(z.uuid().safeParse(id).success ? undefined : missing()));
homesRouter.param("photo", (_req, _res, next, id) => next(z.uuid().safeParse(id).success ? undefined : missing()));

homesRouter.param("paper", (_req, _res, next, id) => next(z.uuid().safeParse(id).success ? undefined : missing()));

const partsOf = (p) => Array.from({ length: p.parts }, (_, i) => paperPath(p.home_id, p.id, i));

// Every stored file of one home, or of the whole account.
export async function filesOf(userId, homeId = null) {
  const [photos, papers] = [await homes.photoIds(userId, homeId), await homes.paperParts(userId, homeId)];
  const theirs = await approvals.photosAbout(userId, homeId);
  return [...photos.map((p) => photoPath(p.home_id, p.id)), ...papers.flatMap(partsOf), ...theirs.map((p) => landlordPhotoPath(p.home_id, p.approval_id, p.id))];
}

async function takeSpace(bytes) {
  if (!(await homes.takeUpload(new Date().toISOString().slice(0, 7), bytes, limits))) {
    throw new HttpError(507, "storage_full", "Our free storage is full for now. Everything is safe on this phone. Please send yourself the PDF.");
  }
}

homesRouter.use("/:id/approvals", express.json({ limit: "2kb" }), homeApprovals);
homesRouter.use("/:id/settlement", homeSettlement);

// Everything of one person, with the landlord's answers. Also used by routes/myData.js.
export async function everything(userId) {
  const [mine, answers, money] = [await homes.list(userId), await approvals.list(userId), await settlements.list(userId)];
  const of = (rows, h) => rows.filter((r) => r.home === h.id).map(({ home: _home, ...r }) => r);
  return mine.map((h) => ({ ...h, approvals: of(answers, h), settlement: of(money, h)[0] ?? null }));
}
homesRouter.get("/", async (req, res) => {
  res.set("Cache-Control", "no-store").json({ homes: await everything(req.user.id) });
});

homesRouter.put("/:id", express.json({ limit: "100kb" }), async (req, res) => {
  const data = validate(homeSchema, req.body);
  const owner = await homes.ownerOf(req.params.id);
  if (owner !== null && owner !== req.user.id) throw missing();
  if (owner === null && (await homes.count(req.user.id)) >= limits.homesPerUser) {
    throw new HttpError(409, "too_many_homes", `An account can keep ${limits.homesPerUser} homes. Delete an old one first.`);
  }
  // false: our copy is newer, so nothing was changed. The phone will get it next time.
  res.json({ saved: await homes.save(req.user.id, req.params.id, data) });
});

homesRouter.delete("/:id", async (req, res) => {
  const files = await filesOf(req.user.id, req.params.id);
  await homes.remove(req.user.id, req.params.id);
  await photoStore.remove(files);
  res.status(204).end();
});

homesRouter.put("/:id/photos/:photo", express.raw({ type: "image/jpeg", limit: limits.photoBytes }), async (req, res) => {
  const { id, photo } = req.params;
  if ((await homes.ownerOf(id)) !== req.user.id) throw missing();
  // Sent before, but the answer got lost? Say yes again, without storing it twice.
  if (await homes.photo(req.user.id, id, photo)) return res.json({ saved: true, repeated: true });

  const info = validate(photoSchema, req.query);
  const data = req.body;
  if (!Buffer.isBuffer(data) || data.length < 4 || data.readUInt16BE(0) !== 0xffd8) throw new HttpError(400, "not_a_photo", "This is not a JPEG photo.");
  if (sha256(data) !== info.sha) throw new HttpError(400, "changed", "The photo changed on the way. Please send it again.");
  const sameStage = (await homes.photoIds(req.user.id, id)).filter((p) => p.stage === info.stage);
  if (sameStage.length >= limits.photosPerHome) throw new HttpError(409, "too_many_photos", `A home can keep ${limits.photosPerHome} photos from each day.`);
  await takeSpace(data.length);
  await photoStore.save(photoPath(id, photo), data);
  res.status(201).json({ saved: true, received: await homes.addPhoto(id, photo, info, data.length) });
});

const uuids = (...ids) => ids.every((x) => z.uuid().safeParse(x).success);

// Also used by routes/myData.js. `req.user` decides whose photo may be opened.
export async function sendPhoto(req, res) {
  const { id, photo } = req.params;
  if (!uuids(id, photo) || !(await homes.photo(req.user.id, id, photo))) throw missing();
  const stream = await photoStore.open(photoPath(id, photo));
  if (!stream) throw missing();
  res.set({ "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" });
  Readable.fromWeb(stream).pipe(res);
}
homesRouter.get("/:id/photos/:photo", sendPhoto);

homesRouter.delete("/:id/photos/:photo", async (req, res) => {
  const { id, photo } = req.params;
  if (!(await homes.photo(req.user.id, id, photo))) return res.status(204).end();
  await homes.removePhoto(id, photo);
  await photoStore.remove([photoPath(id, photo)]);
  res.status(204).end();
});

// ---- papers ----
homesRouter.put("/:id/papers/:paper", express.raw({ type: "application/octet-stream", limit: limits.partBytes }), async (req, res) => {
  const { id, paper } = req.params;
  if ((await homes.ownerOf(id)) !== req.user.id) throw missing();
  const info = validate(paperSchema, req.query);
  const data = req.body;
  if (!Buffer.isBuffer(data) || !data.length || info.part >= info.parts) throw new HttpError(400, "bad_part", "This part of the file is not right. Please send it again.");
  const pdf = info.type === "application/pdf";
  if (info.part === 0 && !(pdf ? data.subarray(0, 1024).includes("%PDF") : data.readUInt16BE(0) === 0xffd8)) throw new HttpError(400, "not_a_paper", "Papers can be PDF files or photos.");

  let known = await homes.paper(req.user.id, id, paper);
  if (known?.parts_here.includes(info.part)) return res.json({ saved: true, repeated: true });
  if (!known) {
    if ((await homes.paperParts(req.user.id, id)).length >= limits.papersPerHome) throw new HttpError(409, "too_many_papers", `A home can keep ${limits.papersPerHome} papers. Delete one first.`);
    await homes.addPaper(id, paper, info);
    known = await homes.paper(req.user.id, id, paper);
    if (!known) throw missing(); // the id belongs to someone else's paper
  }
  await takeSpace(data.length);
  await photoStore.save(paperPath(id, paper, info.part), data, info.type);
  const { here, received_at } = await homes.partArrived(paper, info.part);
  res.status(201).json({ saved: true, complete: here === known.parts, received: received_at });
});

export async function sendPaperPart(req, res) {
  const { id, paper } = req.params;
  if (!uuids(id, paper)) throw missing();
  const part = Number(req.params.part);
  const found = await homes.paper(req.user.id, id, paper);
  if (!found?.parts_here.includes(part)) throw missing();
  const stream = await photoStore.open(paperPath(id, paper, part));
  if (!stream) throw missing();
  // Always a download, never shown as a page of ours.
  res.set({ "Content-Type": "application/octet-stream", "Content-Disposition": "attachment", "Cache-Control": "private, no-store" });
  Readable.fromWeb(stream).pipe(res);
}
homesRouter.get("/:id/papers/:paper/:part", sendPaperPart);

homesRouter.delete("/:id/papers/:paper", async (req, res) => {
  const { id, paper } = req.params;
  const found = await homes.paper(req.user.id, id, paper);
  if (found) {
    await homes.removePaper(id, paper);
    await photoStore.remove(partsOf({ ...found, home_id: id }));
  }
  res.status(204).end();
});
