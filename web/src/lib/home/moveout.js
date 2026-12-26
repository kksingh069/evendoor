// Moving out: which move-in photos still need a new one, and what changed.
// A move-out photo has stage "out". Its `before` is the move-in photo it repeats, or null for something new.
import { ROOMS, answer } from "./checklist.js";

export const isAfter = (p) => p.stage === "out";
export const beforePhotos = (photos) => photos.filter((p) => !isAfter(p));

const EMPTY = { state: null, kinds: [], note: "" };
export const keyOf = (roomId, checkId) => `${roomId}/${checkId}`;

// Every check of one room: how it was, how it is now, and the photos in pairs.
export function compareRoom(home, room, photos) {
  return ROOMS[room.type].checks.map((id) => {
    const here = photos.filter((p) => p.room === room.id && p.check === id);
    const [before, after] = [here.filter((p) => !isAfter(p)), here.filter(isAfter)];
    const pairs = before.map((b) => ({ before: b, after: after.filter((a) => a.before === b.id).at(-1) ?? null }));
    const extra = after.filter((a) => !before.some((b) => b.id === a.before));
    const now = home.moveOut?.checks[keyOf(room.id, id)] ?? EMPTY;
    const photo = extra.length > 0 || pairs.some((p) => p.after);
    return {
      id, was: answer(room, id), now, pairs, extra, photo,
      done: photo && now.state !== null,
      needed: pairs.length > 0 || photo || now.state !== null, // no move-in photo means nothing to repeat
    };
  });
}

export function compareHome(home, photos) {
  const rooms = home.rooms.map((room) => {
    const checks = compareRoom(home, room, photos).filter((c) => c.needed);
    return { room, checks, done: checks.filter((c) => c.done).length, of: checks.length };
  });
  return {
    rooms,
    done: rooms.reduce((n, r) => n + r.done, 0),
    of: rooms.reduce((n, r) => n + r.of, 0),
    changed: rooms.flatMap(({ room, checks }) => checks.filter((c) => c.now.state === "changed").map((c) => ({ room, check: c }))),
  };
}
