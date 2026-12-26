// The rules of settling a deposit. Only plain data in and out, so every rule can be tested alone.
//
// A cut: { id, item, why, amount, bills: [photo id], note, reply }
//   item  "room/check", or null for something else such as unpaid rent
//   note  what the landlord added in a later round
//   reply null, or the tenant's { accept, offer, note }
//
// Round 1: the landlord lists the cuts. After that they can only lower, explain or drop the ones
// the tenant questioned. Accepted cuts are closed for both sides.
import { HttpError } from "./http.js";

export const accepted = (c) => Boolean(c.reply?.accept);
const open = (c) => !accepted(c);
const total = (cuts) => cuts.reduce((n, c) => n + c.amount, 0);

export function sums(deposit, cuts) {
  const cut = total(cuts.filter(accepted));
  const asked = total(cuts);
  return { accepted: cut, open: asked - cut, refund: deposit - cut, atLeast: deposit - asked };
}
export const turnAfter = (cuts, next) => (cuts.some(open) ? next : "done");

const bad = (code, message) => new HttpError(400, code, message);

export function landlordCuts({ deposit, round, cuts: old }, sent) {
  if (new Set(sent.map((c) => c.id)).size !== sent.length) throw bad("same_cut", "The same cut was sent twice.");
  const cuts = round === 1
    ? sent.map(({ id, item, why, amount, bills }) => ({ id, item, why, amount, bills, note: "", reply: null }))
    : revise(old, sent);
  if (total(cuts) > deposit) throw bad("over_deposit", "The cuts are more than the deposit.");
  return cuts;
}

function revise(old, sent) {
  const questioned = old.filter(open);
  if (sent.some((s) => !questioned.some((c) => c.id === s.id))) throw bad("new_cut", "New cuts can't be added after the first list.");
  return old.flatMap((c) => {
    if (accepted(c)) return [c];
    const now = sent.find((s) => s.id === c.id);
    if (!now) return []; // dropped
    if (now.amount > c.amount) throw bad("higher", "A cut can be lowered, but not raised.");
    const bills = [...new Set([...c.bills, ...now.bills])];
    if (now.amount === c.amount && !now.note && bills.length === c.bills.length) throw bad("no_change", "Please lower the amount, explain it, or add a bill.");
    // Down to what the tenant offered: that one is agreed.
    const agreed = c.reply.offer !== null && now.amount <= c.reply.offer;
    return [{ ...c, amount: now.amount, bills, note: now.note, reply: agreed ? { accept: true, offer: null, note: "" } : null }];
  });
}

export function tenantReplies(cuts, replies) {
  return cuts.map((c) => {
    if (accepted(c)) return c;
    const r = replies[c.id];
    if (!r) throw bad("missing_reply", "Please answer every cut.");
    if (r.accept) return { ...c, reply: { accept: true, offer: null, note: "" } };
    if (r.offer === null && !r.note) throw bad("no_reason", "Please say what you question, or offer an amount.");
    if (r.offer !== null && r.offer >= c.amount) throw bad("offer_high", "Your offer must be lower than the cut.");
    return { ...c, reply: { accept: false, offer: r.offer, note: r.note } };
  });
}
