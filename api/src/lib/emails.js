// Every email Evendoor sends. Each one returns { to, subject, html, text }.
import { config } from "../config.js";
import { layout } from "./mailLayout.js";

const when = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });
const first = (name) => String(name || "").trim().split(/\s+/)[0];

// "Chrome on Windows". Only what the person needs to recognise their own device.
export function deviceName(userAgent = "") {
  const has = (r) => r.test(userAgent);
  const browser = has(/Edg/) ? "Edge" : has(/OPR|Opera/) ? "Opera" : has(/SamsungBrowser/) ? "Samsung Internet" : has(/Firefox|FxiOS/) ? "Firefox" : has(/Chrome|CriOS/) ? "Chrome" : has(/Safari/) ? "Safari" : null;
  const system = has(/iPhone|iPad/) ? "iPhone or iPad" : has(/Android/) ? "Android" : has(/Windows/) ? "Windows" : has(/Mac OS/) ? "Mac" : has(/Linux/) ? "Linux" : null;
  return browser && system ? `${browser} on ${system}` : browser || system || "Not known";
}

const make = (to, subject, content) => ({ to, subject, ...layout({ site: config.webUrl, ...content }) });
const contact = () => config.mail.user || "us";

export const welcome = (p) =>
  make(p.email, "Welcome to Evendoor", {
    preview: "Your photos and papers now have a safe copy.",
    title: "Welcome to Evendoor",
    picture: "top-welcome.jpg",
    blocks: [
      `${first(p.name) ? `${first(p.name)}, your` : "Your"} account is ready. From now on, everything you save in Evendoor also has a private copy, so losing your phone doesn't mean losing your proof.`,
      {
        steps: [
          ["Photograph your home before you unpack", "Go room by room. Evendoor tells you where damage usually hides."],
          ["Send the PDF to your landlord the same day", "It gets a date, and anyone can check that it was not changed."],
          ["Keep your papers with it", "Add the rent agreement and the deposit receipt. You will want them when you move out."],
        ],
      },
    ],
    button: { label: "Open my homes", url: `${config.webUrl}/app` },
    after: ["Only your account can open your photos and papers. You can download or delete everything at any time from the menu under your name."],
    why: "You get this once, because you just signed in to Evendoor for the first time.",
  });

export const signedIn = (p, { userAgent, at = new Date() } = {}) =>
  make(p.email, "New sign-in to Evendoor", {
    preview: `${deviceName(userAgent)}, ${when.format(at)}`,
    title: "You signed in",
    picture: "top-signin.jpg",
    blocks: [{ facts: [["Account", p.email], ["When", `${when.format(at)} (India)`], ["Device", deviceName(userAgent)], ["Signed in with", "Google"]] }, "If this was you, there is nothing to do."],
    after: [`If it wasn't you, change your Google password first. Then write to ${contact()}, and we will sign your account out on every device.`],
    why: "You get this each time your account signs in, so you notice if somebody else does.",
  });

export const dataLink = (p, url) =>
  make(p.email, "Your Evendoor data is ready", {
    preview: "A private link that works for 48 hours.",
    title: "Your data is ready",
    picture: "top-data.jpg",
    blocks: [`${first(p.name) ? `Hello ${first(p.name)}, you` : "You"} asked for the data you saved in Evendoor. You get your photos, papers and notes in one ZIP file.`],
    button: { label: "Download my data", url },
    after: ["The link works for 48 hours. Please don't forward it: anyone who has it can open your files.", "If you didn't ask for this, reply to this email and tell us. We will stop the link."],
    why: "You get this because someone wrote to us from this email address and asked for the data.",
  });

const day = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

// Goes out with the PDF attached.
export const report = (to, r) =>
  make(to, `${r.late ? "Condition report" : "Move-in report"}: ${r.home}`, {
    preview: r.problems.length ? `${r.problems.length} ${r.problems.length === 1 ? "problem" : "problems"} and ${r.photos} ${r.photos === 1 ? "photo" : "photos"}. The PDF is attached.` : "The PDF is attached.",
    title: "Your report is ready",
    picture: "top-report.jpg",
    blocks: [
      "The PDF is attached to this email. This is what is in it:",
      { facts: [["Home", r.home], ["Moved in", day.format(new Date(r.moveIn))], ["Photos", String(r.photos)], ["Checks done", `${r.done} of ${r.of}`]] },
      ...(r.problems.length ? [`${r.problems.length} ${r.problems.length === 1 ? "problem" : "problems"} you marked:`, { list: r.problems.slice(0, 30) }] : ["You marked no problems."]),
      ...(r.problems.length > 30 ? [`The other ${r.problems.length - 30} are in the PDF.`] : []),
      "Send this exact file to your landlord today, as a document. Please don't open and save it again in another app: that changes the file, and then its date can't be checked.",
    ],
    button: { label: "Open my homes", url: `${config.webUrl}/app` },
    after: [`Anyone can check that the PDF was not changed at ${config.webUrl}/verify`],
    why: "You get this because you asked Evendoor to email the report to this address.",
  });

// What the landlord pointed at, in words. Rooms and checks are named by the website, so only the room is known here.
const roomsOf = (a) => [...new Set(a.items.map((i) => a.snapshot.rooms.find((r) => r.id === i.split("/")[0])?.name).filter(Boolean))];
const answerFacts = (a) => ({ facts: [["Home", a.snapshot.name], ["Answer", a.answer === "agree" ? "Agreed" : "Disagreed"], ["Name written", a.name], ["When", `${when.format(new Date(a.answered_at))} (India)`]] });

export const landlordAnswered = (p, a) =>
  make(p.email, `${a.name} ${a.answer === "agree" ? "agreed to" : "disagreed with"} your report: ${a.snapshot.name}`, {
    preview: a.answer === "agree" ? "You both accept how the home looked." : a.reason || "Open Evendoor to see what they marked.",
    title: a.answer === "agree" ? "Your landlord agreed" : "Your landlord disagreed",
    picture: a.answer === "agree" ? "top-agreed.jpg" : "top-disagreed.jpg",
    blocks: [
      answerFacts(a),
      ...(a.reason ? ["They wrote:", { quote: a.reason }] : []),
      ...(roomsOf(a).length ? [`They marked something in: ${roomsOf(a).join(", ")}.`] : []),
      ...(a.photos.length ? [`They added ${a.photos.length} ${a.photos.length === 1 ? "photo" : "photos"} of their own. You can see them in Evendoor.`] : []),
      a.answer === "agree"
        ? "Keep this email. The answer belongs to this exact PDF, so nobody can say later that the photos were different."
        : "Look at it together while everything is fresh. If they are right, correct the report, make the PDF again and send a new link. If not, your photos and their date stay as they are.",
    ],
    button: { label: "Open the report", url: `${config.webUrl}/app#/h/${a.home_id}` },
    why: "You get this because you asked your landlord to look at your report.",
  });

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const rupees = (n) => money.format(n);

// The landlord sent or changed the cuts. `s` is the settlement as models/settlements.js shapes it.
export const cutsArrived = (p, a, s) => {
  if (s.turn === "done") return depositSettled(p, a, s);
  const waiting = s.cuts.filter((c) => !c.reply?.accept);
  return make(p.email, `${a.name} wants to cut ${rupees(s.sums.open)}: ${a.snapshot.name}`, {
    preview: `${waiting.length} ${waiting.length === 1 ? "cut" : "cuts"} to look at. Nothing is agreed until you answer.`,
    title: "Your landlord listed the cuts",
    picture: "top-disagreed.jpg",
    blocks: [
      { facts: [["Home", a.snapshot.name], ["Deposit", rupees(s.deposit)], ["They want to cut", rupees(s.sums.open)], ["Name written", a.name]] },
      { list: waiting.map((c) => ({ text: `${rupees(c.amount)}: ${c.why}`, note: c.bills.length ? "With a bill" : "No bill shown" })) },
      "Open each one, look at the photos and accept or question it. Nothing is agreed until you answer.",
    ],
    button: { label: "Look at the cuts", url: `${config.webUrl}/app#/h/${a.home_id}` },
    why: "You get this because you asked your landlord to settle the deposit.",
  });
};

export const depositSettled = (p, a, s) =>
  make(p.email, `Settled: ${rupees(s.sums.refund)} comes back to you`, {
    preview: `${a.snapshot.name}. Both of you accepted the same numbers.`,
    title: "The deposit is settled",
    picture: "top-agreed.jpg",
    blocks: [
      { facts: [["Home", a.snapshot.name], ["Deposit", rupees(s.deposit)], ["Cuts you both accept", rupees(s.sums.accepted)], ["Comes back to you", rupees(s.sums.refund)]] },
      "Open Evendoor and make the settlement PDF. Send it to your landlord with the account the money should go to.",
    ],
    button: { label: "Open the settlement", url: `${config.webUrl}/app#/h/${a.home_id}` },
    why: "You get this because you asked your landlord to settle the deposit.",
  });

export const landlordSilent = (p, a) =>
  make(p.email, `No answer yet: ${a.snapshot.name}`, {
    preview: "One tap sends your landlord a reminder.",
    title: "Your landlord has not answered",
    picture: "top-waiting.jpg",
    blocks: [
      `You sent the report of ${a.snapshot.name} to your landlord ${config.approvals.remindAfterDays} days ago. ${a.opened_at ? "The link was opened, but there is no answer yet." : "Nobody has opened the link yet."}`,
      "Open the home in Evendoor and tap “Send a reminder”. It writes a short, polite WhatsApp message for you.",
      "If they stay silent, your report still counts: it has a date, and nobody can change it.",
    ],
    button: { label: "Send a reminder", url: `${config.webUrl}/app#/h/${a.home_id}` },
    why: "You get this once for each link, because your landlord has not answered.",
  });

export const landlordCopy = (to, a) =>
  make(to, `Your copy: ${a.snapshot.name}`, {
    preview: "Your answer and the report as a PDF.",
    title: "Your copy of the report",
    picture: "top-copy.jpg",
    blocks: [a.paper_id ? "This is the answer you gave. The report is attached as a PDF." : "This is the answer you gave.", answerFacts(a), ...(a.reason ? ["You wrote:", { quote: a.reason }] : [])],
    after: ["You don't have an account with us, and we won't write to you about anything else.", `Anyone can check that the PDF was not changed at ${config.webUrl}/verify`],
    why: "You get this because you asked for a copy after answering a tenant's report.",
  });

export const confirmAddress = (to, code) =>
  make(to, `${code} is your Evendoor code`, {
    preview: "It works for 15 minutes.",
    title: "Confirm your email",
    picture: "top-code.jpg",
    blocks: ["Type this code in Evendoor. After that, we can email your report to this address.", { code }],
    after: ["It works for 15 minutes and only once.", "If you didn't ask for it, you can ignore this email. Nothing will be sent to you."],
    why: "Someone typed this email address in Evendoor.",
  });

export const accountDeleted = (p) =>
  make(p.email, "Your Evendoor account is deleted", {
    preview: "Your homes, photos and papers are gone from our storage.",
    title: "Your account is deleted",
    picture: "top-deleted.jpg",
    blocks: ["Your homes, photos, papers and notes are deleted from our storage. We can't bring them back.", "The dates of your PDFs stay on record without your name, so a report you already sent can still be checked."],
    after: [`If you didn't ask for this, write to ${contact()}.`],
    why: "This is the last email about this account.",
  });
