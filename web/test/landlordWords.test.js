// The landlord's page must say the same things in both languages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHECKS, ROOMS, roomsFor } from "../src/lib/home/checklist.js";
import { WORDS, itemIn, landlordLink, landlordMessage, roomInHindi } from "../src/lib/home/landlordWords.js";

const hindi = /[\u0900-\u097f]/;

test("every word, check, problem and room has Hindi", () => {
  assert.deepEqual(Object.keys(WORDS.hi).sort(), Object.keys(WORDS.en).sort());
  for (const [k, v] of Object.entries(WORDS.en)) assert.equal(typeof WORDS.hi[k], typeof v, k);
  for (const [id, c] of Object.entries(CHECKS)) {
    assert.match(WORDS.hi.check(id), hindi, id);
    for (const k of c.kinds) assert.match(WORDS.hi.kind(k), hindi, k);
  }
  for (const r of Object.values(ROOMS)) assert.match(roomInHindi(r.name), hindi, r.name);
});

test("numbered rooms are translated, and a name the tenant wrote is left alone", () => {
  assert.equal(roomInHindi("Bedroom 2"), "बेडरूम 2");
  assert.equal(roomInHindi("Grandma's room"), "Grandma's room");
  assert.equal(itemIn(WORDS.hi, roomsFor("1bhk"), "kitchen-2/sink"), "रसोई, सिंक और नल");
  assert.equal(itemIn(WORDS.en, roomsFor("1bhk"), "kitchen-2/sink"), "Kitchen, sink and taps");
});

test("the WhatsApp messages carry the link in both languages, and the code stays after #", () => {
  const link = landlordLink("https://x.app", { code: "id.sig" }, true);
  assert.equal(link, "https://x.app/agree?hi#id.sig");
  for (const h of [true, false]) for (const reminder of [true, false]) {
    const text = landlordMessage({ name: "Flat 3", owner: "Ravi" }, link, { hindi: h, reminder });
    assert.ok(text.includes(`\n${link}\n`) && text.includes("Ravi") && text.includes("Flat 3"));
    assert.equal(hindi.test(text), h);
  }
});
