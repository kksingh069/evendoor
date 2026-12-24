// All settings, in one place.
const onVercel = Boolean(process.env.VERCEL);
const isProduction = onVercel || process.env.NODE_ENV === "production";

// In production a missing secret must stop the survey, not weaken it.
const formSecret = process.env.FORM_SECRET || (isProduction ? "" : "local-only-secret");

export const config = {
  onVercel,
  formSecret,
  webOrigins: (process.env.WEB_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean),
  survey: {
    perDay: 5, // reports per connection per day (flatmates and offices share one)
    minSeconds: 6, // nobody reads and answers the form faster than this
    passHours: 24, // how long an open form stays valid
    goal: 50, // Phase 1 is done at this many real answers
    minGroup: 10, // no numbers for any group smaller than this
    minReason: 3, // a reason given by fewer people than this is left out
  },
};
