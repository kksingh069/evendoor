// Moving out: pairs of photos, what is left, and what changed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { roomsFor } from "../src/lib/home/checklist.js";
import { beforePhotos, compareHome, compareRoom } from "../src/lib/home/moveout.js";

const rooms = roomsFor("1bhk");
const kitchen = rooms.find((r) => r.type === "kitchen");
const home = (checks = {}) => ({ rooms, moveOut: { checks } });
const photo = (id, more = {}) => ({ id, room: kitchen.id, check: "sink", stage: "in", before: null, ...more });
const sink = `${kitchen.id}/sink`;

test("each move-in photo stands next to its own move-out photo", () => {
  const photos = [photo("a"), photo("b"), photo("c", { stage: "out", before: "b" }), photo("d", { stage: "out" })];
  const c = compareRoom(home(), kitchen, photos).find((x) => x.id === "sink");
  assert.deepEqual(c.pairs.map((p) => [p.before.id, p.after?.id]), [["a", undefined], ["b", "c"]]);
  assert.deepEqual(c.extra.map((p) => p.id), ["d"]);
  assert.deepEqual(beforePhotos(photos).map((p) => p.id), ["a", "b"]);
});

test("a move-out photo is never lost, even when its move-in photo is gone", () => {
  const c = compareRoom(home(), kitchen, [photo("c", { stage: "out", before: "gone" })]).find((x) => x.id === "sink");
  assert.deepEqual(c.extra.map((p) => p.id), ["c"]);
});

test("photos from before move-out existed count as move-in photos", () => {
  const old = { id: "a", room: kitchen.id, check: "sink" };
  assert.equal(compareHome(home(), [old]).of, 1);
});

test("a check is compared with a new photo and an answer; checks without photos are not asked for", () => {
  const before = photo("a");
  const after = photo("b", { stage: "out", before: "a" });
  const same = { [sink]: { state: "same", kinds: [], note: "" } };
  assert.deepEqual([compareHome(home(), [before]).done, compareHome(home(), [before]).of], [0, 1]);
  assert.equal(compareHome(home(), [before, after]).done, 0);
  assert.equal(compareHome(home(same), [before]).done, 0);
  assert.equal(compareHome(home(same), [before, after]).done, 1);
});

test("what changed is listed with its room", () => {
  const changed = { [sink]: { state: "changed", kinds: ["Leak"], note: "" } };
  const c = compareHome(home(changed), [photo("a")]);
  assert.deepEqual(c.changed.map((x) => [x.room.id, x.check.id]), [[kitchen.id, "sink"]]);
});
