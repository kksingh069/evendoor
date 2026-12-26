// The rules for one move-in report.
import { z } from "zod";

const short = (max) => z.string().trim().max(max);
const optional = (max) => short(max).nullish().transform((s) => s || null);
const time = z.iso.datetime();

// What changed since the move-in photos. The keys are "room/check".
const moveOut = z.object({
  day: z.iso.date(),
  startedAt: time,
  changedAt: time,
  checks: z.record(
    short(61),
    z.object({
      state: z.enum(["same", "changed"]).nullable(),
      kinds: z.array(short(20)).max(10).default([]),
      note: short(300).default(""),
    }),
  ),
});

export const homeSchema = z.object({
  name: short(80).min(1, "Please give this home a name."),
  homeType: z.enum(["room", "1bhk", "2bhk", "3bhk"]),
  kind: z.enum(["movein", "later"]),
  moveIn: z.iso.date(),
  tenant: optional(60),
  owner: optional(60),
  email: optional(120), // where the finished PDF is sent
  rooms: z
    .array(
      z.object({
        id: short(40).min(1),
        type: short(20).min(1),
        name: short(40).min(1),
        checks: z.record(
          short(20),
          z.object({
            state: z.enum(["ok", "problem"]).nullable(),
            kinds: z.array(short(20)).max(10).default([]),
            note: short(300).default(""),
          }),
        ),
      }),
    )
    .max(20, "A home can have up to 20 rooms here."),
  moveOut: moveOut.nullish(),
  createdAt: time,
  changedAt: time,
  contentAt: time.optional(), // the last change that belongs in the move-in PDF
});

export const paperSchema = z.object({
  kind: z.enum(["report", "moveout", "settlement", "letter", "agreement", "receipt", "bill", "other"]),
  name: short(120).min(1),
  type: z.enum(["application/pdf", "image/jpeg"]),
  sha: z.string().regex(/^[0-9a-f]{64}$/),
  made: time,
  bytes: z.coerce.number().int().min(1),
  parts: z.coerce.number().int().min(1).max(5, "This file is too big. Papers can be up to 15 MB."),
  part: z.coerce.number().int().min(0).max(4),
});

export const photoSchema = z.object({
  room: short(40).min(1),
  check: short(20).min(1),
  source: z.enum(["camera", "gallery"]),
  stage: z.enum(["in", "out"]).default("in"),
  before: z.uuid().optional(), // the move-in photo this one repeats
  sha: z.string().regex(/^[0-9a-f]{64}$/),
  taken: time,
});
