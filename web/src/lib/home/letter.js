// The letter that asks for the deposit, in English and Hindi. It only says what the app knows.
// The screen and the PDF both draw what `writeLetter` returns.
import { rupees } from "../money.js";
import { WORDS, itemIn } from "./landlordWords.js";

export const DAYS = [7, 15, 30];
export const lastDay = (from, days) => new Date(new Date(`${from}T00:00:00Z`).getTime() + days * 864e5).toISOString().slice(0, 10);

// What is owed, and which of three stories it is:
// "settled": both agreed on an amount. "open": some cuts are not accepted. "silent": there is no list of cuts.
export function moneyOf(home, form) {
  const s = home.settlement;
  const deposit = s?.deposit ?? form.deposit ?? 0;
  const open = s?.turn === "done" ? [] : (s?.cuts ?? []).filter((c) => !c.reply?.accept);
  const accepted = (s?.cuts ?? []).filter((c) => c.reply?.accept);
  let story = "silent";
  if (s?.turn === "done") story = "settled";
  else if (s?.cuts.length) story = "open";
  const agreed = accepted.reduce((n, c) => n + c.amount, 0);
  const paid = form.paid ?? 0;
  return { story, deposit, accepted, agreed, open, paid, owed: deposit - agreed - paid };
}

const en = {
  title: "Request to return my deposit", to: "To", from: "From", home: "Home",
  hello: (o) => `Dear ${o},`,
  lived: (f, h, d) => `I rented ${f.address} from you. I moved in on ${d(h.moveIn)} and gave back the keys on ${d(h.moveOut.day)}. The deposit I paid was ${rupees(f.total)}.`,
  settled: (s, d) => `On ${d(s.settled)} we both accepted the same numbers. The amount has not reached me in full.`,
  open: "You asked for the cuts below that I have not accepted. My answers to them are in our settlement page.",
  opened: (s, d) => `On ${d(s.created)} I made a private link where you could see the photos and list any cuts. ${s.opened ? `It was opened on ${d(s.opened)}, but no list came.` : "No list has come."}`,
  silent: (part) => `I have not received the ${part ? "full " : ""}deposit, or a written list of cuts with reasons and bills.`,
  deposit: "Deposit", cuts: "Cuts I accepted", paid: "Already returned to me", owed: "Still to be returned",
  notAccepted: "Cuts I have not accepted",
  up: "In the towns and cities of Uttar Pradesh, section 11(2) of the Uttar Pradesh Regulation of Urban Premises Tenancy Act, 2021 says that the deposit is refunded when the landlord takes back the empty home, after deducting what the tenant owes.",
  ask: (n, day) => `Please return ${n} by ${day}.`,
  list: "If you want to keep a part of it, please send me a written list by the same day, with a reason and a bill for each cut.",
  next: (papers) => `I would like to solve this between us. If I hear nothing by then, I will ask for help from the District Legal Services Authority or a court, and show them this letter${papers ? " and the papers below" : ""}.`,
  payTo: "Pay to (UPI ID or bank account)", proof: "Papers I have", thanks: "Yours sincerely,", sign: "Signature",
  dated: (name, d) => `${name}, dated ${d}`, agreed: (d) => `Your answer that you agree with the move-in report, ${d}`,
  papers: { report: "Move-in report with photos", moveout: "Move-out report with photos", settlement: "Settlement we both accepted", agreement: "Rent agreement", receipt: "Deposit receipt" },
};
const hi = {
  title: "डिपॉज़िट लौटाने का अनुरोध", to: "सेवा में", from: "प्रेषक", home: "घर",
  hello: (o) => `प्रिय ${o},`,
  lived: (f, h, d) => `${f.address} मैंने आपसे किराए पर लिया था। रहना ${d(h.moveIn)} को शुरू हुआ और चाबियाँ ${d(h.moveOut.day)} को लौटा दी गईं। डिपॉज़िट ${rupees(f.total)} दिया गया था।`,
  settled: (s, d) => `${d(s.settled)} को हम दोनों ने एक ही रकम स्वीकार की थी। यह पूरी रकम मुझे अभी तक नहीं मिली है।`,
  open: "नीचे लिखी कटौतियाँ मैंने स्वीकार नहीं की हैं। इन पर मेरे जवाब हमारे सेटलमेंट पेज पर हैं।",
  opened: (s, d) => `${d(s.created)} को एक निजी लिंक बनाया गया था, जहाँ आप फ़ोटो देखकर कटौती लिख सकते थे। ${s.opened ? `लिंक ${d(s.opened)} को खोला गया, पर कोई सूची नहीं आई।` : "अब तक कोई सूची नहीं आई है।"}`,
  silent: (part) => `मुझे अब तक न ${part ? "पूरा " : ""}डिपॉज़िट मिला है, न ही वजह और बिल के साथ कटौती की लिखित सूची।`,
  deposit: "डिपॉज़िट", cuts: "मेरी स्वीकार की हुई कटौती", paid: "मुझे मिल चुकी रकम", owed: "अभी लौटानी है",
  notAccepted: "कटौतियाँ जो मैंने स्वीकार नहीं कीं",
  up: "उत्तर प्रदेश के शहरी इलाकों में, उत्तर प्रदेश नगरीय परिसर किरायेदारी विनियमन अधिनियम, 2021 की धारा 11(2) के अनुसार, मकान मालिक खाली घर वापस लेते समय किराएदार की देनदारी काटकर डिपॉज़िट लौटाते हैं।",
  ask: (n, day) => `कृपया ${n} ${day} तक लौटा दें।`,
  list: "अगर आप इसका कोई हिस्सा रखना चाहते हैं, तो कृपया उसी दिन तक हर कटौती की वजह और बिल के साथ लिखित सूची भेजें।",
  next: (papers) => `मेरी इच्छा है कि यह बात हम आपस में सुलझा लें। अगर तब तक कोई जवाब नहीं आया, तो ज़िला विधिक सेवा प्राधिकरण या अदालत से मदद ली जाएगी, और ${papers ? "यह पत्र और नीचे लिखे कागज़ वहाँ दिखाए जाएँगे" : "यह पत्र वहाँ दिखाया जाएगा"}।`,
  payTo: "भुगतान यहाँ करें (UPI ID या बैंक खाता)", proof: "मेरे पास मौजूद कागज़", thanks: "भवदीय,", sign: "हस्ताक्षर",
  dated: (name, d) => `${name}, तारीख़ ${d}`, agreed: (d) => `मूव-इन रिपोर्ट पर आपकी सहमति, ${d}`,
  papers: { report: "फ़ोटो के साथ मूव-इन रिपोर्ट", moveout: "फ़ोटो के साथ मूव-आउट रिपोर्ट", settlement: "दोनों का स्वीकार किया हुआ सेटलमेंट", agreement: "किराया समझौता", receipt: "डिपॉज़िट की रसीद" },
};
export const LETTER = { en, hi };

function proofOf(t, day, home, papers) {
  const lines = [];
  for (const [kind, name] of Object.entries(t.papers)) {
    const p = papers.find((x) => x.kind === kind); // the newest one is first
    if (p) lines.push(p.sealedAt ? t.dated(name, day(p.sealedAt)) : name);
    const yes = kind === "report" && (home.approvals ?? []).find((a) => a.answer === "agree");
    if (yes) lines.push(t.agreed(day(yes.answered)));
  }
  return lines;
}

// form: { tenant, owner, address, ownerAddress, deposit, paid, days, up, today }
export function writeLetter(home, papers, form, lang = "en") {
  const t = LETTER[lang];
  const { day } = WORDS[lang];
  const s = home.settlement;
  const m = moneyOf(home, form);
  const proof = proofOf(t, day, home, papers);
  const why = {
    settled: () => [t.settled(s, day)],
    open: () => [t.open],
    silent: () => [...(s ? [t.opened(s, day)] : []), t.silent(m.paid > 0)],
  }[m.story]();
  return {
    lang, title: t.title, date: day(form.today),
    to: { label: t.to, lines: [form.owner, form.ownerAddress].filter(Boolean) },
    from: { label: t.from, lines: [form.tenant] },
    hello: t.hello(form.owner),
    before: [t.lived({ ...form, total: m.deposit }, home, day), ...why, ...(form.up ? [t.up] : [])],
    sums: [
      [t.deposit, m.deposit],
      ...(m.agreed ? [[t.cuts, -m.agreed]] : []),
      ...(m.paid ? [[t.paid, -m.paid]] : []),
    ],
    owed: [t.owed, m.owed],
    open: m.open.length ? { label: t.notAccepted, lines: m.open.map((c) => [[c.why, c.item && itemIn(WORDS[lang], home.rooms, c.item)].filter(Boolean).join(", "), c.amount]) } : null,
    ask: t.ask(rupees(m.owed), day(lastDay(form.today, form.days))),
    after: [...(m.story === "settled" ? [] : [t.list]), t.next(proof.length > 0)],
    payTo: t.payTo, thanks: t.thanks, sign: t.sign, name: form.tenant,
    proof: { label: t.proof, lines: proof },
  };
}

// What still has to be filled in, as a sentence, or null.
export function missingIn(home, form) {
  const m = moneyOf(home, form);
  if (home.settlement?.turn === "tenant") return "Your landlord sent a list of cuts. Please answer it above first, so the letter can say what you accept.";
  if (form.tenant.trim().length < 2) return "Please write your full name.";
  if (form.owner.trim().length < 2) return "Please write your landlord's name.";
  if (!form.address.trim()) return "Please write the address of the home.";
  if (!m.deposit) return "Please write the deposit you paid.";
  if (m.owed <= 0) return "By these numbers nothing is left to return. Please check the amounts.";
  return null;
}

// No amount or date here: the PDF has them, and two different numbers would hurt.
export const letterMessage = (form, lang) => (lang === "hi"
  ? `नमस्ते ${form.owner}, ${form.address} के डिपॉज़िट के बारे में मेरा पत्र इस संदेश के साथ है। कृपया इसे पढ़ें और उसमें लिखी तारीख़ तक जवाब दें।`
  : `Hello ${form.owner}, my letter about the deposit for ${form.address} comes with this message. Please read it and answer by the date in it.`);
