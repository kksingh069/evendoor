// What to photograph in each room. Short on purpose: a 2 BHK should take under 20 minutes.
// `look` tells people where problems hide. `kinds` are the usual problems, one tap each.
export const CHECKS = {
  walls: { name: "Walls and paint", look: "Stand in the doorway and take the whole room. Then go close to every hole, crack and mark.", kinds: ["Marks", "Holes", "Crack", "Peeling paint"] },
  floor: { name: "Floor", look: "Take the full floor, then any broken tile or deep scratch.", kinds: ["Cracked tile", "Scratches", "Stain", "Loose tile"] },
  ceiling: { name: "Ceiling and fan", look: "Look up. Yellow or brown rings mean water came through once.", kinds: ["Water stain", "Crack", "Fan not working", "Fan noisy"] },
  damp: { name: "Damp check", look: "Look low on the outside wall, under the window and in the corners. Dark patches, bubbles in the paint or a musty smell mean damp.", kinds: ["Damp patch", "Bubbling paint", "Black mould", "Musty smell"] },
  doors: { name: "Doors and windows", look: "Open, close and lock each one. Check the glass and the mosquito net.", kinds: ["Lock not working", "Does not close", "Cracked glass", "Torn net"] },
  power: { name: "Switches and lights", look: "Turn on every switch. Try one socket with your charger.", kinds: ["Not working", "Broken cover", "Loose", "Bulb missing"] },
  things: { name: "Things left by the owner", look: "AC, bed, cupboards, geyser, curtains. Take each one, and any dent or broken handle.", kinds: ["Not working", "Dent", "Broken handle", "Missing part"], optional: true },
  sink: { name: "Sink and taps", look: "Run the water for a minute. Look under the sink for drips.", kinds: ["Leak", "Slow drain", "Rust", "Loose tap"] },
  counter: { name: "Counter and cupboards", look: "Open every cupboard. Take the counter, the tiles and the stove area.", kinds: ["Burn mark", "Broken hinge", "Stain", "Chipped"] },
  toilet: { name: "Toilet, shower and geyser", look: "Flush once, run the shower, turn on the geyser.", kinds: ["Leak", "Flush not working", "No hot water", "Cracked"] },
  tiles: { name: "Tiles and floor", look: "Look for cracked tiles, and see if water runs to the drain.", kinds: ["Cracked tile", "Stain", "Blocked drain", "Loose tile"] },
  wetdamp: { name: "Damp check", look: "Look at the ceiling, and at the other side of this wall. Bathrooms are where most damp starts.", kinds: ["Damp patch", "Bubbling paint", "Black mould", "Ceiling drips"] },
  rail: { name: "Balcony", look: "Take the railing, the floor and the drain.", kinds: ["Loose railing", "Rust", "Blocked drain", "Crack"] },
  electric: { name: "Electricity meter", look: "Take a close photo with the number readable. Old units are not yours to pay.", kinds: ["Unpaid old bill", "Hard to read"] },
  gaswater: { name: "Water or gas meter", look: "If there is one, take the number too.", kinds: ["Unpaid old bill", "Hard to read"], optional: true },
  keys: { name: "Keys and front door", look: "Lay all the keys together in one photo. Then take the front door and its lock.", kinds: ["Key missing", "Lock not working", "Door damaged"] },
};

const ROOM = ["walls", "floor", "ceiling", "damp", "doors", "power", "things"];
export const ROOMS = {
  start: { name: "Keys and meters", checks: ["keys", "electric", "gaswater"] },
  hall: { name: "Hall", checks: ROOM },
  bedroom: { name: "Bedroom", checks: ROOM },
  kitchen: { name: "Kitchen", checks: ["sink", "counter", "walls", "damp", "power"] },
  bathroom: { name: "Bathroom", checks: ["toilet", "tiles", "wetdamp", "power"] },
  balcony: { name: "Balcony", checks: ["rail"] },
  other: { name: "Other room", checks: ROOM },
};
export const ADDABLE = ["bedroom", "bathroom", "balcony", "hall", "kitchen", "other"];

const PLAN = {
  room: [["bedroom", "Room"], ["kitchen"], ["bathroom"]],
  "1bhk": [["hall"], ["kitchen"], ["bedroom"], ["bathroom"], ["balcony"]],
  "2bhk": [["hall"], ["kitchen"], ["bedroom", "Bedroom 1"], ["bedroom", "Bedroom 2"], ["bathroom", "Bathroom 1"], ["bathroom", "Bathroom 2"], ["balcony"]],
  "3bhk": [["hall"], ["kitchen"], ["bedroom", "Bedroom 1"], ["bedroom", "Bedroom 2"], ["bedroom", "Bedroom 3"], ["bathroom", "Bathroom 1"], ["bathroom", "Bathroom 2"], ["balcony"]],
};
export const makeRoom = (type, name, id) => ({ id, type, name: name || ROOMS[type].name, checks: {} });
export const roomsFor = (homeType) => [["start"], ...PLAN[homeType]].map(([type, name], i) => makeRoom(type, name, `${type}-${i}`));

const EMPTY = { state: null, kinds: [], note: "" };
export const answer = (room, check) => room.checks[check] ?? EMPTY;

// "kitchen-1/sink" → "Kitchen, sink and taps"
export function itemName(rooms, item) {
  const [room, check] = item.split("/");
  return `${rooms.find((r) => r.id === room)?.name ?? "Room"}, ${(CHECKS[check]?.name ?? check).toLowerCase()}`;
}

// A check is finished with a photo and a yes or no. Optional ones may be left out.
export function progress(home, photos) {
  const has = new Set(photos.map((p) => `${p.room}/${p.check}`));
  const rooms = home.rooms.map((room) => {
    const checks = ROOMS[room.type].checks.map((id) => {
      const photo = has.has(`${room.id}/${id}`);
      const a = answer(room, id);
      return { id, photo, state: a.state, done: photo && a.state !== null, optional: Boolean(CHECKS[id].optional) };
    });
    const needed = checks.filter((c) => !c.optional || c.photo);
    return { room, checks, done: needed.filter((c) => c.done).length, of: needed.length };
  });
  return {
    rooms,
    done: rooms.reduce((n, r) => n + r.done, 0),
    of: rooms.reduce((n, r) => n + r.of, 0),
    problems: rooms.flatMap((r) => r.checks.filter((c) => c.state === "problem").map((c) => ({ room: r.room, check: c.id, photo: c.photo }))),
  };
}
