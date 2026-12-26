// The letter must have the right amount, say only what is known, and exist in both languages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LETTER, lastDay, letterMessage, missingIn, moneyOf, writeLetter } from "../src/lib/home/letter.js";

const form = { tenant: "Asha Rao", owner: "Ravi Sharma", address: "Flat 302", ownerAddress: "", deposit: 50000, paid: null, days: 15, up: false, today: "2026-12-26" };
const home = (settlement) => ({ name: "Flat 302", moveIn: "2025-01-05", moveOut: { day: "2026-12-20" }, rooms: [], approvals: [], settlement });
const cut = (amount, accept) => ({ id: `c${amount}`, why: `Cut ${amount}`, item: null, amount, bills: [], reply: accept === undefined ? null : { accept } });
const s = (x) => ({ deposit: 50000, turn: "landlord", round: 1, cuts: [], created: "2026-12-21T10:00:00Z", opened: null, name: "Ravi", ...x });
const textOf = (l) => JSON.stringify(l);

test("no list of cuts: the whole deposit is asked for", () => {
  assert.equal(moneyOf(home(null), form).owed, 50000);
  assert.match(textOf(writeLetter(home(null), [], form)), /have not received the deposit/);
  assert.match(textOf(writeLetter(home(s({ opened: "2026-12-22T10:00:00Z" })), [], form)), /opened on 22 December 2026, but no list came/);
});

test("settled: the agreed amount, minus what was already returned", () => {
  const h = home(s({ turn: "done", settled: "2026-12-24T10:00:00Z", cuts: [cut(3500, true), cut(4000, true)] }));
  assert.equal(moneyOf(h, form).owed, 42500);
  assert.equal(moneyOf(h, { ...form, paid: 20000 }).owed, 22500);
  const l = writeLetter(h, [], form);
  assert.match(l.ask, /₹42,500 by 10 January 2027/);
  assert.equal(l.open, null);
  assert.doesNotMatch(textOf(l), /written list/); // the numbers are fixed, so no new cuts are invited
});

test("cuts that are not accepted stay in the amount, and are named", () => {
  const h = home(s({ round: 2, cuts: [cut(3500, true), cut(12000, false), cut(900)] }));
  const m = moneyOf(h, form);
  assert.deepEqual([m.story, m.owed, m.open.length], ["open", 46500, 2]);
  assert.match(textOf(writeLetter(h, [], form).open), /Cut 12000/);
});

test("the law of Uttar Pradesh is named only when the person says the home is there", () => {
  assert.doesNotMatch(textOf(writeLetter(home(null), [], form)), /Act|section/);
  assert.match(textOf(writeLetter(home(null), [], { ...form, up: true })), /section 11\(2\)/);
  assert.match(textOf(writeLetter(home(null), [], { ...form, up: true }, "hi")), /धारा 11\(2\)/);
});

test("only papers that exist are listed", () => {
  const papers = [{ kind: "report", sealedAt: "2025-01-05T10:00:00Z" }, { kind: "receipt", sealedAt: null }];
  const h = { ...home(null), approvals: [{ answer: "disagree", answered: "2025-01-06T10:00:00Z" }] };
  assert.deepEqual(writeLetter(h, papers, form).proof.lines, ["Move-in report with photos, dated 5 January 2025", "Deposit receipt"]);
  h.approvals.push({ answer: "agree", answered: "2025-01-07T10:00:00Z" });
  assert.equal(writeLetter(h, papers, form).proof.lines.length, 3);
});

test("a part that came back, or no papers at all, changes the words", () => {
  const plain = textOf(writeLetter(home(null), [], form));
  assert.match(plain, /received the deposit/);
  assert.doesNotMatch(plain, /papers below/);
  const part = textOf(writeLetter(home(null), [{ kind: "receipt" }], { ...form, paid: 10000 }));
  assert.match(part, /received the full deposit/);
  assert.match(part, /papers below/);
});

test("nothing is written while something is missing or nothing is owed", () => {
  assert.equal(missingIn(home(null), form), null);
  assert.match(missingIn(home(null), { ...form, owner: " " }), /landlord's name/);
  assert.match(missingIn(home(null), { ...form, deposit: null }), /deposit you paid/);
  assert.match(missingIn(home(null), { ...form, paid: 50000 }), /nothing is left/);
  assert.match(missingIn(home(s({ turn: "tenant", cuts: [cut(900)] })), form), /answer it above first/);
});

test("both languages have every word, and the last date crosses a year", () => {
  assert.deepEqual(Object.keys(LETTER.hi).sort(), Object.keys(LETTER.en).sort());
  assert.deepEqual(Object.keys(LETTER.hi.papers), Object.keys(LETTER.en.papers));
  assert.equal(lastDay("2026-12-26", 7), "2027-01-02");
  for (const lang of ["en", "hi"]) assert.doesNotMatch(letterMessage(form, lang), /₹|2027/);
});
