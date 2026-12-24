// The things in the flat. Sizes are in metres.
import * as THREE from "three";
import { Kit } from "./shapes.js";
import { PLAN_WALLS, INK } from "./paint.js";

export const WALL_H = 2.5;
const DOOR_H = 2.1;
const T = 0.14; // wall thickness

// One group per wall, so each can rise from the paper at its own moment.
export function walls() {
  return PLAN_WALLS.map(([axis, at, from, to, gaps], i) => {
    const kit = new Kit();
    const outer = i < 4;
    const piece = (a, b, y, h) => {
      // Outer walls reach a little further at their two ends, to close the corners.
      if (outer && a === from) a -= T / 2;
      if (outer && b === to) b += T / 2;
      const len = b - a;
      const mid = (a + b) / 2;
      const [x, z, w, d] = axis === "x" ? [mid, at, len, T] : [at, mid, T, len];
      kit.box(x, y, z, w, h, d, outer ? "#f1efe6" : "#f7f5ec");
      if (y + h >= WALL_H) kit.box(x, WALL_H, z, w, 0.03, d, INK, { ink: false }); // cut edge, inked
    };
    // Windows: [start, end] with a sill, on the outer walls.
    const windows = { 0: [[-3.6, -2.0], [3.0, 4.4]], 1: [[-2.4, -0.9], [1.6, 3.4]], 3: [[1.3, 2.7]] }[i] || [];
    const holes = [...gaps.map(([a, b]) => [a, b, 0, DOOR_H]), ...windows.map(([a, b]) => [a, b, 0.95, 2.1])].sort((p, q) => p[0] - q[0]);
    let start = from;
    for (const [a, b, low, high] of holes) {
      piece(start, a, 0, WALL_H);
      if (low) piece(a, b, 0, low);
      piece(a, b, high, WALL_H - high);
      if (low) {
        const c = (a + b) / 2;
        const bar = (off) => (axis === "x" ? kit.box(c + off, low, at, 0.035, high - low, 0.035, "#5b4a94", { ink: false }) : kit.box(at, low, c + off, 0.035, high - low, 0.035, "#5b4a94", { ink: false }));
        for (let k = -3; k <= 3; k++) bar((k * (b - a)) / 7); // window grille
      }
      start = b;
    }
    piece(start, to, 0, WALL_H);
    return kit.build({ inkOpacity: 0.75 });
  });
}

export function floors() {
  const g = new THREE.Group();
  const tile = (x0, z0, x1, z1, a, b, size) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const k = c.getContext("2d");
    k.fillStyle = a;
    k.fillRect(0, 0, 128, 128);
    k.fillStyle = b;
    if (b) {
      k.fillRect(0, 0, 64, 64);
      k.fillRect(64, 64, 64, 64);
    }
    k.strokeStyle = "rgba(63,42,122,.22)";
    k.lineWidth = 2;
    k.strokeRect(0, 0, 64, 64);
    k.strokeRect(64, 64, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set((x1 - x0) / size, (z1 - z0) / size);
    t.anisotropy = 8;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(x1 - x0, z1 - z0),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, transparent: true, opacity: 0 }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
    m.receiveShadow = true;
    g.add(m);
  };
  tile(-5, -0.5, 0, 3.5, "#efe6d2", "#d8b7a0", 1.0); // living: cement tiles
  tile(-5, -3.5, 0, -0.5, "#e8dcc6", null, 1.2);
  tile(0, 0.5, 5, 3.5, "#e3ecdc", "#a9c4b4", 0.8);
  tile(0, -3.5, 2.4, 0.5, "#dfe9ee", "#8fb0bd", 0.5);
  tile(2.4, -3.5, 5, 0.5, "#e8dcc6", null, 1.2);
  return g;
}

export function furniture() {
  const living = new Kit()
    .box(-2.75, 0, 1.6, 2.5, 0.02, 1.8, "#7a4fa0") // rug
    .box(-2.75, 0.02, 1.6, 2.1, 0.012, 1.4, "#d99a1c", { ink: false })
    .box(-2.75, 0.32, 1.6, 1.1, 0.06, 0.6, "#8a5a34", { round: 0.02 }) // table
    .box(-3.2, 0.03, 1.4, 0.06, 0.3, 0.06, "#6e4526").box(-2.3, 0.03, 1.4, 0.06, 0.3, 0.06, "#6e4526")
    .box(-3.2, 0.03, 1.8, 0.06, 0.3, 0.06, "#6e4526").box(-2.3, 0.03, 1.8, 0.06, 0.3, 0.06, "#6e4526")
    .turned(-2.55, 0.38, 1.6, [[0, 0], [0.05, 0], [0.06, 0.09], [0.052, 0.09], [0.045, 0.01], [0, 0.01]], "#f7f9f4") // cup
    .box(-2.85, 0.1, -0.02, 2.0, 0.34, 0.75, "#4f8a86", { round: 0.06 }) // sofa
    .box(-2.85, 0.4, -0.31, 2.0, 0.42, 0.18, "#4f8a86", { round: 0.06 })
    .box(-3.92, 0.1, -0.02, 0.18, 0.52, 0.75, "#417572", { round: 0.05 }).box(-1.78, 0.1, -0.02, 0.18, 0.52, 0.75, "#417572", { round: 0.05 })
    .box(-3.4, 0.44, -0.1, 0.4, 0.34, 0.14, "#d99a1c", { round: 0.05, ink: false }).box(-2.25, 0.44, -0.1, 0.4, 0.34, 0.14, "#cfe3c4", { round: 0.05, ink: false })
    .tube(-4.72, 0, -0.15, 0.17, 0.12, 0.3, "#b5623f") // plant
    .turned(-4.72, 0.3, -0.15, [[0, 0], [0.12, 0.12], [0.26, 0.32], [0.2, 0.5], [0, 0.78]], "#5d8a4c", 9);
  const kitchen = new Kit()
    .box(1.95, 0, 0.88, 3.6, 0.82, 0.6, "#e9c46a").box(1.95, 0.82, 0.88, 3.66, 0.05, 0.64, "#3c3350")
    .box(4.6, 0, 1.9, 0.6, 1.7, 0.66, "#b8c9d6", { round: 0.03 })
    .box(1.95, 1.55, 0.74, 2.6, 0.6, 0.32, "#f0d58f")
    .box(1.2, 0.87, 0.88, 0.7, 0.07, 0.42, "#55506a").tube(1.05, 0.94, 0.88, 0.13, 0.13, 0.17, "#c9ced6").tube(1.38, 0.94, 0.88, 0.1, 0.1, 0.1, "#b5623f")
    .box(2.9, 0, 2.6, 1.0, 0.05, 0.7, "#8a5a34").tube(2.9, 0.05, 2.6, 0.05, 0.05, 0.6, "#6e4526").box(2.9, 0.65, 2.6, 1.1, 0.05, 0.8, "#8a5a34", { round: 0.02 })
    .box(2.1, 0, 2.6, 0.4, 0.42, 0.4, "#4f8a86", { round: 0.03 }).box(3.7, 0, 2.6, 0.4, 0.42, 0.4, "#4f8a86", { round: 0.03 });
  const bedroom = new Kit()
    .box(-3.7, 0.05, -2.3, 1.7, 0.32, 2.0, "#8a5a34").box(-3.7, 0.36, -2.25, 1.62, 0.2, 1.9, "#f7f9f4", { round: 0.07 })
    .box(-3.7, 0.5, -1.9, 1.66, 0.1, 1.15, "#7a4fa0", { round: 0.04 }).box(-3.7, 0.05, -3.32, 1.7, 0.95, 0.08, "#6e4526")
    .box(-4.1, 0.54, -2.95, 0.6, 0.14, 0.36, "#cfe3c4", { round: 0.05 }).box(-3.3, 0.54, -2.95, 0.6, 0.14, 0.36, "#cfe3c4", { round: 0.05 })
    .box(-0.5, 0, -2.6, 0.6, 2.05, 1.4, "#c98f5a").box(-0.82, 0.9, -2.6, 0.03, 0.2, 0.04, "#3c3350", { ink: false })
    .box(3.75, 0.05, -2.45, 1.1, 0.3, 1.9, "#8a5a34").box(3.75, 0.34, -2.4, 1.04, 0.18, 1.8, "#f7f9f4", { round: 0.06 }).box(3.75, 0.46, -2.0, 1.08, 0.09, 1.0, "#d99a1c", { round: 0.03 })
    .box(3.3, 0.72, 0.1, 1.1, 0.05, 0.5, "#8a5a34").box(2.8, 0, 0.1, 0.05, 0.72, 0.45, "#6e4526").box(3.8, 0, 0.1, 0.05, 0.72, 0.45, "#6e4526");
  const bath = new Kit()
    .box(0.6, 0.1, -3.1, 0.38, 0.32, 0.55, "#f7f9f4", { round: 0.1 }).box(0.6, 0.35, -3.36, 0.42, 0.42, 0.18, "#f7f9f4", { round: 0.05 })
    .box(1.9, 0.78, -3.2, 0.55, 0.14, 0.42, "#f7f9f4", { round: 0.05 }).tube(1.9, 0, -3.25, 0.07, 0.1, 0.78, "#f7f9f4")
    .turned(1.7, 0, -0.6, [[0, 0], [0.16, 0], [0.21, 0.32], [0.19, 0.32], [0.15, 0.02], [0, 0.02]], "#d1495b") // bucket
    .turned(1.3, 0, -0.5, [[0, 0], [0.06, 0], [0.075, 0.12], [0.065, 0.12], [0.05, 0.01], [0, 0.01]], "#4f7fd1"); // mug
  return [living, kitchen, bedroom, bath].map((k) => k.build());
}

export function frontDoor() {
  // The group's origin is the hinge, so turning it opens the door.
  const kit = new Kit()
    .box(0.5, 0, 0, 0.98, 2.08, 0.055, "#4b3590")
    .box(0.5, 0.16, 0.03, 0.72, 0.72, 0.02, "#5a43a6").box(0.5, 1.02, 0.03, 0.72, 0.86, 0.02, "#5a43a6")
    .box(0.5, 0.16, -0.03, 0.72, 0.72, 0.02, "#5a43a6").box(0.5, 1.02, -0.03, 0.72, 0.86, 0.02, "#5a43a6");
  const g = kit.build({ ink: "#1d1140", inkOpacity: 0.8, roughness: 0.5 });
  const brass = brassMaterial();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.2, 0.016), brass);
  plate.position.set(0.915, 1.02, 0.042);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.004, 16), new THREE.MeshBasicMaterial({ color: "#150b30" }));
  hole.rotation.x = Math.PI / 2;
  hole.position.set(0.915, 0.985, 0.052);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 16), brass);
  knob.position.set(0.915, 1.07, 0.085);
  const number = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.012), brass);
  number.position.set(0.5, 1.62, 0.046);
  for (const m of [plate, knob, number]) m.castShadow = true;
  g.add(plate, hole, knob, number);
  return g;
}

export function brassMaterial() {
  return new THREE.MeshStandardMaterial({ color: "#e0a22c", metalness: 1, roughness: 0.24, envMapIntensity: 3.6 });
}

// About 1 unit long. The tip points to -z, the ring is at +z.
export function brassKey() {
  const g = new THREE.Group();
  const brass = brassMaterial();
  const add = (geometry, x, y, z, rx = 0) => {
    const m = new THREE.Mesh(geometry, brass);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    m.castShadow = true;
    g.add(m);
  };
  // Ring with three loops, like an old almirah key. Lies flat in x-z.
  for (const [x, z] of [[-0.105, 0.27], [0.105, 0.27], [0, 0.43]]) add(new THREE.TorusGeometry(0.105, 0.027, 14, 40), x, 0, z, Math.PI / 2);
  add(new THREE.SphereGeometry(0.052, 20, 14), 0, 0, 0.32);
  const shaft = [[0, 0], [0.034, 0.0], [0.04, 0.02], [0.034, 0.05], [0.034, 0.52], [0.05, 0.54], [0.05, 0.575], [0.036, 0.59], [0.036, 0.62], [0.062, 0.645], [0.062, 0.68], [0.03, 0.72], [0, 0.72]];
  add(new THREE.LatheGeometry(shaft.map(([r, h]) => new THREE.Vector2(r, h)), 28), 0, 0, -0.5, Math.PI / 2);
  // Teeth.
  const bit = new THREE.Shape();
  [[0, 0], [0.15, 0], [0.15, 0.045], [0.1, 0.045], [0.1, 0.075], [0.15, 0.075], [0.15, 0.13], [0.115, 0.13], [0.115, 0.155], [0.15, 0.155], [0.15, 0.2], [0, 0.2]].forEach(([x, y], i) => (i ? bit.lineTo(x, y) : bit.moveTo(x, y)));
  const teeth = new THREE.ExtrudeGeometry(bit, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
  teeth.rotateX(-Math.PI / 2);
  add(teeth, 0.02, -0.015, -0.24);
  return g;
}

export function rubberStamp() {
  const kit = new Kit()
    .turned(0, 0, 0, [[0, 0], [0.128, 0], [0.128, 0.02], [0, 0.02]], "#3f2a7a", 40)
    .turned(0, 0.02, 0, [[0, 0], [0.135, 0], [0.14, 0.03], [0.12, 0.055], [0.05, 0.08], [0.036, 0.13], [0.048, 0.2], [0.066, 0.25], [0.05, 0.31], [0, 0.325]], "#9a5f33", 40);
  return kit.build({ roughness: 0.42 });
}

// Things that hid the marks for eleven months: a photo frame, a poster, a clock.
export function wallThings() {
  const frame = new Kit().box(0, -0.34, 0, 0.54, 0.68, 0.035, "#6e4526").box(0, -0.29, 0.012, 0.44, 0.58, 0.026, "#f7f9f4", { ink: false })
    .box(0, -0.2, 0.02, 0.32, 0.4, 0.022, "#8fb0bd", { ink: false }).box(-0.03, -0.2, 0.024, 0.26, 0.16, 0.02, "#5d8a4c", { ink: false }).tube(0.07, 0.06, 0.03, 0.045, 0.045, 0.01, "#d99a1c", { ink: false });
  const poster = new Kit().box(0, -0.48, 0, 0.72, 0.96, 0.008, "#d1495b").box(0, 0.02, 0.004, 0.6, 0.36, 0.006, "#ffd98a", { ink: false })
    .box(-0.12, -0.38, 0.004, 0.36, 0.05, 0.006, "#f7f9f4", { ink: false }).box(-0.06, -0.27, 0.004, 0.48, 0.05, 0.006, "#f7f9f4", { ink: false });
  const clock = new Kit().box(0, -0.17, 0, 0.36, 0.36, 0.05, "#3f2a7a", { round: 0.02 }).box(0, -0.14, 0.02, 0.3, 0.3, 0.036, "#f7f9f4", { ink: false })
    .box(0, 0, 0.04, 0.014, 0.11, 0.012, "#3f2a7a", { ink: false }).box(0.04, 0, 0.04, 0.08, 0.014, 0.012, "#3f2a7a", { ink: false });
  return [frame, poster, clock].map((k) => k.build());
}
