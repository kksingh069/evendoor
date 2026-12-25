// The safe copy of move-in reports. The phone is where the work happens; this only
// receives what the phone sends, and gives it back on another device.
//
//   GET    /v1/homes                    → every home, with its photo list
//   PUT    /v1/homes/:id                → save one home (rooms, checks, notes)
//   DELETE /v1/homes/:id
//   PUT    /v1/homes/:id/photos/:photo  → one JPEG; details are in the query
//   GET    /v1/homes/:id/photos/:photo
//   DELETE /v1/homes/:id/photos/:photo
import { Readable } from "node:stream";
import express, { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { sha256 } from "../lib/crypto.js";
import { homeSchema, photoSchema } from "../lib/homeSchema.js";
import { HttpError, validate } from "../lib/http.js";
import { photoStore } from "../lib/store.js";
import { photoPath, requireUser, sameOrigin } from "../middleware/auth.js";
import * as homes from "../models/homes.js";

export const homesRouter = Router();
const limits = config.storage;
const missing = () => new HttpError(404, "not_found", "This was not found in your account.");

homesRouter.use(sameOrigin, requireUser);
homesRouter.param("id", (_req, _res, next, id) => next(z.uuid().safeParse(id).success ? undefined : missing()));
homesRouter.param("photo", (_req, _res, next, id) => next(z.uuid().safeParse(id).success ? undefined : missing()));

homesRouter.get("/", async (req, res) => {
  res.set("Cache-Control", "no-store").json({ homes: await homes.list(req.user.id) });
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
  const photos = await homes.photoIds(req.user.id, req.params.id);
  await homes.remove(req.user.id, req.params.id);
  await photoStore.remove(photos.map((p) => photoPath(req.params.id, p.id)));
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
  if ((await homes.photoIds(req.user.id, id)).length >= limits.photosPerHome) throw new HttpError(409, "too_many_photos", `A home can keep ${limits.photosPerHome} photos.`);
  if (!(await homes.takeUpload(new Date().toISOString().slice(0, 7), data.length, limits))) {
    throw new HttpError(507, "storage_full", "Our free storage is full for now. Your photos are safe on this phone. Please keep the PDF.");
  }
  await photoStore.save(photoPath(id, photo), data);
  res.status(201).json({ saved: true, received: await homes.addPhoto(id, photo, info, data.length) });
});

homesRouter.get("/:id/photos/:photo", async (req, res) => {
  const { id, photo } = req.params;
  if (!(await homes.photo(req.user.id, id, photo))) throw missing();
  const stream = await photoStore.open(photoPath(id, photo));
  if (!stream) throw missing();
  res.set({ "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" });
  Readable.fromWeb(stream).pipe(res);
});

homesRouter.delete("/:id/photos/:photo", async (req, res) => {
  const { id, photo } = req.params;
  if (!(await homes.photo(req.user.id, id, photo))) return res.status(204).end();
  await homes.removePhoto(id, photo);
  await photoStore.remove([photoPath(id, photo)]);
  res.status(204).end();
});
