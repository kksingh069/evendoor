// The words for settling the deposit, in English and Hindi, on top of the landlord's words.
import { rupees } from "../money.js";
import { WORDS, itemIn } from "./landlordWords.js";

const en = {
  ...WORDS.en,
  intro: (d, who, day) => `${d.owner ? `Hello ${d.owner}. ` : ""}${who} gives back the keys on ${day}. The deposit is ${rupees(d.deposit)}. Please look at what changed, then list what you want to cut, or return it all.`,
  changed: (n) => (n ? `${n} ${n === 1 ? "thing" : "things"} changed` : "Nothing was marked as changed"),
  was: "Already there on the first day", before: "First day", after: "Last day", rest: (some) => (some ? "The other rooms" : "The rooms"),
  cutAnything: "Do you want to cut anything?", all: "No, return it all", some: "Yes, list the cuts",
  cut: (n) => `Cut ${n}`, drop: "Remove this cut", place: "What is it for?", choose: "Please choose", else: "Something else, like rent",
  why: "Reason", whyHelp: "For example: cracked tile, 2 pieces replaced", amount: "Amount in rupees",
  bills: "Photo of the bill or quote", billsHelp: "A cut without a bill is easy to question.", more: "Add another cut",
  deposit: "Deposit", cuts: "Cuts", back: "Comes back to the tenant", backIf: "Comes back if every cut stays", noBill: "No bill shown", withBill: "Bill",
  sendCuts: "Send the list", sendAll: (n) => `Return all ${rupees(n)}`, promise: (who) => `Saved with your name and the time. ${who} will answer each cut. Nothing is agreed before that.`,
  promiseAll: "Saved with your name and the time. You can't change it later.",
  needPlace: (n) => `Please choose what cut ${n} is for.`, needWhy: (n) => `Please write a reason for cut ${n}.`, needAmount: (n) => `Please write the amount of cut ${n}.`, tooMuch: "The cuts are more than the deposit.",
  waiting: (who) => `${who} is looking at your list`, waitingHelp: "Open this same link again later to see the answer.",
  questioned: (who) => `${who} answered`, questionedHelp: "Please look at the cuts with a question. You can lower the amount, explain it, or remove it.",
  accepted: "Accepted", question: "Question", offers: (n) => `Offers ${rupees(n)}`, take: (n) => `Take ${rupees(n)}`, newAmount: "New amount", explain: "Explain it (optional)", keep: "Keep this cut", removed: "This cut will be removed.",
  sendAnswer: "Send my answer", noChange: "Please lower the amount, explain it, add a bill, or remove the cut.", higher: "A cut can be lowered, but not raised.",
  settled: "Settled", settledTitle: (n) => `${rupees(n)} goes back to the tenant`, settledHelp: "Both sides accepted these numbers. Please pay it back soon, and keep the proof of payment.",
};

const hi = {
  ...WORDS.hi,
  error: (err) => ({
    over_deposit: "कटौती डिपॉज़िट से ज़्यादा है।", higher: "रकम कम की जा सकती है, बढ़ाई नहीं जा सकती।", new_cut: "पहली सूची के बाद नई कटौती नहीं जोड़ी जा सकती।",
    no_change: "कृपया रकम कम करें, वजह बताएँ, बिल जोड़ें या कटौती हटाएँ।", moved_on: "इस बीच कुछ बदल गया है। कृपया पेज फिर से खोलें।",
  })[err.code] ?? WORDS.hi.error(err),
  intro: (d, who, day) => `${d.owner ? `नमस्ते ${d.owner}। ` : ""}${who} ${day} को चाबियाँ लौटा रहे हैं। डिपॉज़िट ${rupees(d.deposit)} है। कृपया देखें कि क्या बदला है, फिर बताएँ कि क्या काटना है, या पूरा लौटा दें।`,
  changed: (n) => (n ? `${n} ${n === 1 ? "चीज़ बदली है" : "चीज़ें बदली हैं"}` : "कोई बदलाव नहीं बताया गया"),
  was: "पहले दिन से मौजूद", before: "पहला दिन", after: "आख़िरी दिन", rest: (some) => (some ? "बाकी कमरे" : "कमरे"),
  cutAnything: "क्या आप कुछ काटना चाहते हैं?", all: "नहीं, पूरा लौटाएँ", some: "हाँ, सूची बनाएँ",
  cut: (n) => `कटौती ${n}`, drop: "यह कटौती हटाएँ", place: "यह किस चीज़ के लिए है?", choose: "कृपया चुनें", else: "कुछ और, जैसे किराया",
  why: "वजह", whyHelp: "जैसे: टूटी टाइल, 2 टाइलें बदली गईं", amount: "रकम (रुपये)",
  bills: "बिल या कोटेशन की फ़ोटो", billsHelp: "बिना बिल की कटौती पर सवाल उठ सकता है।", more: "एक और कटौती जोड़ें",
  deposit: "डिपॉज़िट", cuts: "कटौती", back: "किराएदार को वापस", backIf: "हर कटौती रहने पर वापस", noBill: "बिल नहीं दिखाया", withBill: "बिल",
  sendCuts: "सूची भेजें", sendAll: (n) => `पूरे ${rupees(n)} लौटाएँ`, promise: (who) => `यह आपके नाम और समय के साथ सेव होगा। ${who} हर कटौती का जवाब देंगे। उससे पहले कुछ भी तय नहीं है।`,
  promiseAll: "यह आपके नाम और समय के साथ सेव होगा। बाद में बदला नहीं जा सकता।",
  needPlace: (n) => `कृपया चुनें कि कटौती ${n} किस चीज़ के लिए है।`, needWhy: (n) => `कृपया कटौती ${n} की वजह लिखें।`, needAmount: (n) => `कृपया कटौती ${n} की रकम लिखें।`, tooMuch: "कटौती डिपॉज़िट से ज़्यादा है।",
  waiting: (who) => `${who} आपकी सूची देख रहे हैं`, waitingHelp: "जवाब देखने के लिए यही लिंक बाद में फिर खोलें।",
  questioned: (who) => `${who} ने जवाब दिया है`, questionedHelp: "कृपया सवाल वाली कटौतियाँ देखें। आप रकम कम कर सकते हैं, वजह बता सकते हैं या उसे हटा सकते हैं।",
  accepted: "स्वीकार", question: "सवाल", offers: (n) => `${rupees(n)} देने को तैयार`, take: (n) => `${rupees(n)} मान लें`, newAmount: "नई रकम", explain: "वजह बताएँ (ज़रूरी नहीं)", keep: "यह कटौती रखें", removed: "यह कटौती हटा दी जाएगी।",
  sendAnswer: "मेरा जवाब भेजें", noChange: "कृपया रकम कम करें, वजह बताएँ, बिल जोड़ें या कटौती हटाएँ।", higher: "रकम कम की जा सकती है, बढ़ाई नहीं जा सकती।",
  settled: "तय हुआ", settledTitle: (n) => `${rupees(n)} किराएदार को वापस मिलेंगे`, settledHelp: "दोनों ने ये रकम स्वीकार की है। कृपया पैसे जल्द लौटाएँ और भुगतान का सबूत रखें।",
};

export const SETTLE = { en, hi };
export const placeOf = (t, rooms, item) => (item ? itemIn(t, rooms, item) : null);

// ---- the messages the tenant sends ----
const TEXT = {
  en: {
    hello: (o) => (o ? `Hello ${o}` : "Hello"),
    first: (h, d) => `I give back the keys of ${h.name} on ${d}. Here are the photos of the first and the last day. Please list anything you want to cut from the deposit, with a reason and a bill, or return it all`,
    reminder: (h) => `a small reminder about the deposit of ${h.name}. Please look at the photos and list your cuts, or return it all`,
    answered: (h) => `I answered your list of cuts for ${h.name}. Please look at the ones with a question`,
    done: (h, d, s) => `we have settled the deposit of ${h.name}: ${rupees(s.sums.refund)} comes back to me. You can see it here`,
    end: "This link is private, so please don't forward it.",
  },
  hi: {
    hello: (o) => (o ? `नमस्ते ${o}` : "नमस्ते"),
    first: (h, d) => `${h.name} की चाबियाँ ${d} को लौटाई जाएँगी। यहाँ पहले और आख़िरी दिन की फ़ोटो हैं। डिपॉज़िट से जो काटना हो, कृपया वजह और बिल के साथ लिखें, या पूरा लौटा दें`,
    reminder: (h) => `${h.name} के डिपॉज़िट के बारे में याद दिलाना था। कृपया फ़ोटो देखें और कटौती लिखें, या पूरा लौटा दें`,
    answered: (h) => `मैंने ${h.name} की कटौतियों का जवाब दे दिया है। कृपया सवाल वाली कटौतियाँ देखें`,
    done: (h, d, s) => `${h.name} का डिपॉज़िट तय हो गया है: ${rupees(s.sums.refund)} मुझे वापस मिलेंगे। यहाँ देख सकते हैं`,
    end: "यह लिंक निजी है, कृपया इसे आगे न भेजें।",
  },
};
export function settleMessage(home, link, { hindi = false, reminder = false } = {}) {
  const lang = hindi ? "hi" : "en";
  const w = TEXT[lang];
  const s = home.settlement;
  let kind = reminder ? "reminder" : "first";
  if (s.turn === "done") kind = "done";
  else if (s.round > 1) kind = "answered";
  return `${w.hello(home.owner)}, ${w[kind](home, SETTLE[lang].day(home.moveOut.day), s)}:\n${link}\n\n${w.end}`;
}
