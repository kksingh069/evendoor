// The settlement page must say the same things in both languages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SETTLE, settleMessage } from "../src/lib/home/settleWords.js";

const hindi = /[\u0900-\u097f]/;

test("every settlement word has Hindi", () => {
  assert.deepEqual(Object.keys(SETTLE.hi).sort(), Object.keys(SETTLE.en).sort());
  for (const [k, v] of Object.entries(SETTLE.en)) assert.equal(typeof SETTLE.hi[k], typeof v, k);
  assert.match(SETTLE.hi.error({ code: "over_deposit" }), hindi);
  assert.match(SETTLE.hi.error({ code: "link_old" }), hindi);
});

test("the message fits the step, and carries the link", () => {
  const home = (s) => ({ name: "Flat 3", owner: "Ravi", moveOut: { day: "2026-12-26" }, settlement: { round: 1, turn: "landlord", sums: { refund: 43000 }, ...s } });
  const link = "https://x.app/settle#id.sig";
  assert.match(settleMessage(home(), link), /list anything you want to cut/);
  assert.match(settleMessage(home(), link, { reminder: true }), /reminder/);
  assert.match(settleMessage(home({ round: 2 }), link), /I answered your list/);
  assert.match(settleMessage(home({ turn: "done" }), link), /₹43,000/);
  for (const h of [true, false]) assert.ok(settleMessage(home(), link, { hindi: h }).includes(`\n${link}\n`));
});
