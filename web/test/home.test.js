// The room checklist: what is finished, what is left, and what goes on the problem list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADDABLE, CHECKS, ROOMS, progress, roomsFor } from "../src/lib/home/checklist.js";

const home = (homeType = "1bhk") => ({ rooms: roomsFor(homeType) });
const photo = (room, check) => ({ room, check });

test("every room uses checks that exist, and every check says where to look", () => {
  for (const r of Object.values(ROOMS)) for (const c of r.checks) assert.ok(CHECKS[c].look && CHECKS[c].kinds.length, c);
  for (const t of ADDABLE) assert.ok(ROOMS[t]);
});

test("a 2 BHK stays small enough for 20 minutes, and every room has its own id", () => {
  const h = home("2bhk");
  assert.equal(new Set(h.rooms.map((r) => r.id)).size, h.rooms.length);
  assert.ok(progress(h, []).of <= 45, String(progress(h, []).of));
});

test("a check needs both a photo and a yes or no", () => {
  const h = home();
  const hall = h.rooms.find((r) => r.type === "hall");
  hall.checks.walls = { state: "ok", kinds: [], note: "" };
  assert.equal(progress(h, []).done, 0);
  assert.equal(progress(h, [photo(hall.id, "floor")]).done, 0);
  assert.equal(progress(h, [photo(hall.id, "walls")]).done, 1);
});

test("things that may not exist are never required", () => {
  const h = home();
  const hall = h.rooms.find((r) => r.type === "hall");
  const before = progress(h, []).of;
  assert.equal(progress(h, [photo(hall.id, "things")]).of, before + 1);
});

test("a problem is listed even before its photo", () => {
  const h = home();
  const bath = h.rooms.find((r) => r.type === "bathroom");
  bath.checks.wetdamp = { state: "problem", kinds: ["Black mould"], note: "" };
  const { problems } = progress(h, []);
  assert.equal(problems.length, 1);
  assert.equal(problems[0].photo, false);
});
