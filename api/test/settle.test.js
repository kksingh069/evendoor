// The rules of settling a deposit: who may change what, and the money.
import { test } from "node:test";
import assert from "node:assert/strict";
import { landlordCuts, sums, tenantReplies, turnAfter } from "../src/lib/settle.js";

const cut = (id, amount, more = {}) => ({ id, item: null, why: "Paint", amount, bills: [], note: "", ...more });
const yes = { accept: true, offer: null, note: "" };
const no = (offer = null, note = "") => ({ accept: false, offer, note });
const code = (c) => (err) => err.code === c;

test("deposit minus accepted cuts comes back, and open cuts are not taken", () => {
  const cuts = tenantReplies(landlordCuts({ deposit: 50000, round: 1, cuts: [] }, [cut("a", 8000), cut("b", 5000)]), { a: yes, b: no(2000) });
  assert.deepEqual(sums(50000, cuts), { accepted: 8000, open: 5000, refund: 42000, atLeast: 37000 });
  assert.equal(turnAfter(cuts, "landlord"), "landlord");
});

test("no cuts at all settles at once with the whole deposit", () => {
  assert.equal(turnAfter([], "tenant"), "done");
  assert.equal(sums(50000, []).refund, 50000);
});

test("cuts can never be more than the deposit", () => {
  assert.throws(() => landlordCuts({ deposit: 9000, round: 1, cuts: [] }, [cut("a", 5000), cut("b", 4001)]), code("over_deposit"));
  assert.equal(landlordCuts({ deposit: 9000, round: 1, cuts: [] }, [cut("a", 9000)]).length, 1);
});

test("later rounds: lower, explain or drop, but never raise or add", () => {
  const old = tenantReplies([cut("a", 8000), cut("b", 5000), cut("c", 900)], { a: yes, b: no(2000, "Old paint"), c: no(null, "Which key?") });
  const s = { deposit: 50000, round: 2, cuts: old };
  assert.throws(() => landlordCuts(s, [cut("b", 5001)]), code("higher"));
  assert.throws(() => landlordCuts(s, [cut("x", 10)]), code("new_cut"));
  assert.throws(() => landlordCuts(s, [cut("a", 100)]), code("new_cut"), "an accepted cut is closed");
  assert.throws(() => landlordCuts(s, [cut("b", 5000)]), code("no_change"));
  const now = landlordCuts(s, [cut("b", 4000, { note: "Half of the wall" })]);
  assert.deepEqual(now.map((c) => [c.id, c.amount, c.reply?.accept ?? null]), [["a", 8000, true], ["b", 4000, null]]);
});

test("coming down to the tenant's offer agrees that cut", () => {
  const old = tenantReplies([cut("b", 5000)], { b: no(2000) });
  const now = landlordCuts({ deposit: 50000, round: 2, cuts: old }, [cut("b", 2000)]);
  assert.equal(turnAfter(now, "tenant"), "done");
  assert.equal(sums(50000, now).refund, 48000);
});

test("the tenant answers every cut, and a question needs words or a lower offer", () => {
  const cuts = [cut("a", 800), cut("b", 500)];
  assert.throws(() => tenantReplies(cuts, { a: yes }), code("missing_reply"));
  assert.throws(() => tenantReplies(cuts, { a: yes, b: no() }), code("no_reason"));
  assert.throws(() => tenantReplies(cuts, { a: yes, b: no(500) }), code("offer_high"));
});
