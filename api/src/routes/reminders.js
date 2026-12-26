// Once a day Vercel calls this (see vercel.json). If a landlord has not answered for a few
// days, the tenant gets one email.
//
//   GET /v1/reminders/run → { sent }
//
// It needs no password: each reminder is claimed in the database before it is sent, so
// calling this again, by anyone, sends nothing more.
import { Router } from "express";
import { config } from "../config.js";
import { landlordSilent } from "../lib/emails.js";
import { mailReady, sendMail } from "../lib/mail.js";
import * as approvals from "../models/approvals.js";

export const remindersRouter = Router();

remindersRouter.get("/run", async (_req, res) => {
  let sent = 0;
  if (mailReady()) {
    for (const a of await approvals.claimReminders(config.approvals.remindAfterDays, config.approvals.remindersPerRun)) {
      try {
        await sendMail(landlordSilent({ email: a.owner_email }, a));
        sent++;
      } catch (err) {
        console.error("Email failed:", err.message);
        await approvals.unclaimReminder(a.id); // tomorrow's run tries again
      }
    }
  }
  res.set("Cache-Control", "no-store").json({ sent });
});
