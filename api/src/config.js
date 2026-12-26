// All settings, in one place.
const onVercel = Boolean(process.env.VERCEL);
const isProduction = onVercel || process.env.NODE_ENV === "production";

// In production a missing secret must stop the survey, not weaken it.
const formSecret = process.env.FORM_SECRET || (isProduction ? "" : "local-only-secret");

const webOrigins = (process.env.WEB_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

export const config = {
  onVercel,
  isProduction,
  webUrl: webOrigins[0], // sign-in sends people back here
  formSecret,
  webOrigins,
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    // Through the website's /api forwarding, so the cookie belongs to the website.
    callbackUrl: `${webOrigins[0]}/api/auth/google/callback`,
    endpoints: {
      authorize: "https://accounts.google.com/o/oauth2/v2/auth",
      token: "https://oauth2.googleapis.com/token",
      userinfo: "https://openidconnect.googleapis.com/v1/userinfo",
    },
  },
  // Who may open the admin area. Empty means nobody.
  adminEmails: (process.env.ADMIN_EMAILS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean),
  // Email goes out from this Gmail address. The app password is made in the Google Account
  // (Security → App passwords); Google shows it with spaces, which don't matter.
  mail: {
    user: (process.env.GMAIL_USER || "").trim(),
    password: (process.env.GMAIL_APP_PASSWORD || "").replace(/\s/g, ""),
  },
  dataLinkHours: 48, // how long a "get your data back" link works
  session: { cookie: "ed_session", days: 60 },
  // The free photo storage allows 1 GB and 2,000 uploads a month, and locks for 30 days
  // when that is passed. So we stop a little earlier ourselves.
  storage: {
    totalBytes: 900 * 1024 * 1024,
    uploadsPerMonth: 1800,
    photoBytes: 1.5 * 1024 * 1024,
    photosPerHome: 100, // at move-in, and again at move-out
    homesPerUser: 5,
    partBytes: 3 * 1024 * 1024,
    papersPerHome: 12,
  },
  // Emailing the finished PDF. Gmail allows about 500 emails a day for everything together.
  reportMail: { codeMinutes: 15, codeTries: 5, codesPerAddress: 5, codesPerConnection: 10, reportsPerAddress: 10, allPerDay: 250, passDays: 180 },
  approvals: { days: 90, linksPerDay: 20, copiesPerDay: 3, photos: 6, uploads: 20, remindAfterDays: 3, remindersPerRun: 40 }, // the landlord has 90 days to answer
  settle: { mostRupees: 10_000_000, cuts: 15, billsPerCut: 3, uploads: 45 },
  sealsPerDay: 20, // per connection
  survey: {
    perDay: 5, // reports per connection per day (flatmates and offices share one)
    minSeconds: 6, // nobody reads and answers the form faster than this
    passHours: 24, // how long an open form stays valid
    goal: 50, // Phase 1 is done at this many real answers
    minGroup: 10, // no numbers for any group smaller than this
    minReason: 3, // a reason given by fewer people than this is left out
  },
};
