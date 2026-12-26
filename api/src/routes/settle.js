// Settling the deposit.
//
// The landlord, with the code from their link (photos and the PDF come from /v1/approvals):
//   GET  /v1/settle        → the move-out report, the deposit and the cuts
//   POST /v1/settle/cuts   { round, name, cuts: [{ id, item, why, amount, bills, note }] }
//
// The tenant, signed in:
//   POST /v1/homes/:id/settlement             { paper, deposit } → { id }
//   POST /v1/homes/:id/settlement/:sid/reply  { round, replies: { cutId: { accept, offer, note } } }
import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import * as emails from "../lib/emails.js";
import { HttpError, validate } from "../lib/http.js";
import { sendLater } from "../lib/mail.js";
import { landlordCuts, tenantReplies, turnAfter } from "../lib/settle.js";
import { sameOrigin } from "../middleware/auth.js";
import * as approvals from "../models/approvals.js";
import * as settlements from "../models/settlements.js";
import { isOwn, needsLink, ownLink } from "./approvals.js";
import { limit } from "./reportMail.js";

const limits = config.settle;
const rupees = z.number().int("Please use whole rupees.").min(1).max(limits.mostRupees, "This amount is too big.");
const round = z.number().int().min(1).max(100);
const words = (max) => z.string().trim().max(max).default("");
const moved = () => new HttpError(409, "moved_on", "Something changed meanwhile. Please look at the newest version.");
const missing = () => new HttpError(404, "not_found", "This was not found.");

// ---- the landlord ----
export const settleRouter = Router();
settleRouter.use(express.json({ limit: "60kb" }), sameOrigin, needsLink("settle"));

const view = (a, s, own) => ({
  ...a.snapshot, own, ...settlements.shape(s), answeredBy: a.name, sent: a.created_at, sealed: a.sealed_at, expires: a.expires_at,
  pdf: a.paper_id ? { name: a.paper_name, parts: a.paper_parts } : null,
});

settleRouter.get("/", async (req, res) => {
  const own = await isOwn(req);
  if (!own) await approvals.opened(req.approval.id);
  res.json(view(req.approval, await settlements.find(req.approval.id), own));
});

const cutsSchema = z.object({
  round,
  name: z.string().trim().min(2, "Please write your name.").max(60),
  cuts: z.array(z.object({
    id: z.uuid(),
    item: z.string().max(70).nullable().default(null),
    why: z.string().trim().min(3, "Please write a reason for each cut.").max(200),
    amount: rupees,
    bills: z.array(z.uuid()).max(limits.billsPerCut).default([]),
    note: words(300),
  })).max(limits.cuts, `You can list up to ${limits.cuts} cuts.`),
});

settleRouter.post("/cuts", async (req, res) => {
  const a = req.approval;
  const said = validate(cutsSchema, req.body);
  if (await isOwn(req)) throw ownLink();
  const s = await settlements.find(a.id);
  if (s.turn !== "landlord" || s.round !== said.round) throw moved();
  const inThisHome = (item) => a.snapshot.rooms.some((r) => item?.startsWith(`${r.id}/`) && /^[a-z]+$/.test(item.slice(r.id.length + 1)));
  const here = await approvals.photosFrom(a.id);
  const cuts = landlordCuts(s, said.cuts.map((c) => ({
    ...c,
    item: inThisHome(c.item) ? c.item : null,
    bills: c.bills.filter((b) => here.some((p) => p.id === b)),
  })));
  const used = new Set(cuts.flatMap((c) => c.bills));
  const bills = here.filter((p) => used.has(p.id)).map((p) => ({ id: p.id, sha: p.sha256 }));
  if (!(await settlements.step(s, { by: "landlord", turn: turnAfter(cuts, "tenant"), cuts, name: said.name, bills }))) throw moved();
  const [link, now] = [await approvals.find(a.id), await settlements.find(a.id)];
  sendLater(emails.cutsArrived({ email: a.owner_email }, link, settlements.shape(now)));
  res.json(view(link, now, false));
});

// ---- the tenant ----
export const homeSettlement = Router({ mergeParams: true });
homeSettlement.use(express.json({ limit: "60kb" }));

homeSettlement.post("/", async (req, res) => {
  const { paper, deposit } = validate(z.object({ paper: z.uuid(), deposit: rupees }), req.body);
  const homeId = req.params.id;
  const report = await settlements.report(req.user.id, homeId, paper);
  if (!report?.data.moveOut) throw new HttpError(409, "not_ready", "The move-out PDF is not saved in your account yet. Please try again in a moment.");
  if (await settlements.isSettled(homeId)) throw new HttpError(409, "settled", "This deposit is already settled.");
  const now = await approvals.openFor(paper);
  if (now?.works) return res.json({ id: now.id }); // the link they already have
  await limit("approval", String(req.user.id), config.approvals.linksPerDay, "Many links were made today. Please try again tomorrow.");
  await approvals.closeUnanswered(homeId, "settle");
  const { name, kind, moveIn, tenant, owner, rooms, moveOut } = report.data;
  const photos = (await approvals.photosOf(homeId, ["in", "out"])).map(approvals.photoForLink);
  const id = randomUUID();
  await settlements.create(id, homeId, report, { name, kind, moveIn, tenant, owner, rooms, moveOut, photos }, deposit, config.approvals.days);
  // Two taps at once: both get the link that was really made.
  res.status(201).json({ id: (await approvals.openFor(paper))?.id ?? id });
});

const replySchema = z.object({
  round,
  replies: z.record(z.uuid(), z.object({ accept: z.boolean(), offer: rupees.nullable().default(null), note: words(300) })),
});

homeSettlement.post("/:sid/reply", async (req, res) => {
  const { id, sid } = req.params;
  const said = validate(replySchema, req.body);
  const a = z.uuid().safeParse(sid).success && (await approvals.find(sid));
  if (!a || a.kind !== "settle" || a.home_id !== id || a.user_id !== req.user.id || a.closed_at) throw missing();
  const s = await settlements.find(sid);
  if (s.turn !== "tenant" || s.round !== said.round) throw moved();
  const cuts = tenantReplies(s.cuts, said.replies);
  if (!(await settlements.step(s, { by: "tenant", turn: turnAfter(cuts, "landlord"), cuts }))) throw moved();
  const now = settlements.shape(await settlements.find(sid));
  if (now.turn === "done") sendLater(emails.depositSettled({ email: a.owner_email }, a, now));
  res.json(now);
});
