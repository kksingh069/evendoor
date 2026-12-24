// The rules for one survey answer. Messages are written for the person filling it in.
import { z } from "zod";

export const REASONS = ["painting", "cleaning", "damage", "bills", "rent", "notice", "other", "none_given"];

const rupees = (what, min, max) =>
  z
    .number({ error: `Please enter ${what}.` })
    .int(`Please enter ${what} without paise.`)
    .min(min, `Please check ${what}. It looks too low.`)
    .max(max, `Please check ${what}. It looks too high.`);

const pick = (values, message) => z.enum(values, { error: message });

export const reportSchema = z
  .object({
    submissionId: z.uuid("Please reload the page and try again."),
    pass: z.string().max(200),
    website: z.string().max(200).optional(), // hidden field; people never see it, bots fill it
    city: pick(["delhi-ncr", "bengaluru"], "Please choose a city."),
    area: z
      .string()
      .trim()
      .max(40, "Please keep the area under 40 letters.")
      .regex(/^[\p{L}\p{M}\d .,'()-]*$/u, "Please use only letters and numbers for the area.")
      .refine((s) => !/\d{6,}/.test(s), "Please enter only the area name, not a phone number or PIN code.")
      .transform((s) => s || null)
      .nullish()
      .transform((s) => s ?? null),
    homeType: pick(["room", "1bhk", "2bhk", "3bhk"], "Please choose the type of home."),
    movedOutYear: z
      .number({ error: "Please choose the year you moved out." })
      .int()
      .min(2015, "Please choose a year from 2015 onwards.")
      .refine((y) => y <= new Date().getFullYear(), "That year has not happened yet."),
    rent: rupees("the monthly rent", 1000, 1_000_000),
    deposit: rupees("the deposit", 500, 10_000_000),
    waiting: z.boolean().default(false), // moved out, landlord hasn't settled yet
    returned: z.number().int().min(0, "The amount returned can't be below zero.").default(0),
    reasons: z.array(z.enum(REASONS)).max(REASONS.length).default([]),
    refundTime: z.enum(["week", "month", "quarter", "longer"]).nullish(),
    hadPhotos: z.boolean({ error: "Please tell us if you had move-in photos." }),
    wouldSend: pick(["yes", "no", "unsure"], "Please choose yes, no or not sure."),
  })
  .superRefine((r, ctx) => {
    const problem = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
    if (r.deposit > r.rent * 24) problem("deposit", "The deposit is more than two years of rent. Please check both amounts.");
    if (r.returned > r.deposit) problem("returned", "The amount returned is more than the deposit. Please check it.");
    if (!r.waiting && r.returned > 0 && !r.refundTime) problem("refundTime", "Please tell us how long the refund took.");
    if (!r.waiting && r.returned < r.deposit && r.reasons.length === 0) {
      problem("reasons", "Please choose at least one reason, or “No reason given”.");
    }
  })
  // Drop answers that don't belong together, and work the outcome out ourselves.
  .transform((r) => {
    const returned = r.waiting ? 0 : r.returned;
    const outcome = r.waiting ? "waiting" : returned === r.deposit ? "full" : returned > 0 ? "partial" : "none";
    const cut = outcome === "partial" || outcome === "none";
    return {
      ...r,
      returned,
      outcome,
      reasons: cut ? [...new Set(r.reasons)] : [],
      refundTime: returned > 0 ? r.refundTime : null,
    };
  });
