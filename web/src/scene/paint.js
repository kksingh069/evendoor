// Pictures drawn in code and used as surfaces: the stamp paper, the marked wall,
// the photo report, the stamp's print and the city windows. No image files needed.
import * as THREE from "three";

export const INK = "#3f2a7a";
export const PISTA = "#cfe3c4";
export const BRASS = "#d99a1c";
export const NIGHT = "#2a1b55";

function canvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Same "random" numbers every time, so the wall never changes between visits.
function dice(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function grain(g, w, h, amount, seed) {
  const r = dice(seed);
  for (let i = 0; i < amount; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(40,30,70,.035)";
    const size = 1 + r() * 3;
    g.fillRect(r() * w, r() * h, size, size);
  }
}

// The sheet the flat stands on: 12.4 m wide, 15 m tall in the scene.
export const SHEET = { w: 12.4, h: 15, top: -5.6 };
export function stampPaper(font) {
  const S = 128; // pixels per metre
  return canvas(SHEET.w * S, SHEET.h * S, (g, w, h) => {
    g.fillStyle = "#cbe0be";
    g.fillRect(0, 0, w, h);
    grain(g, w, h, 26000, 7);

    // Fine wave border, like security printing.
    g.strokeStyle = "rgba(63,42,122,.34)";
    g.lineWidth = 1.5;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      for (let a = 0; a <= 1; a += 0.0012) {
        const side = Math.floor(a * 4);
        const f = a * 4 - side;
        const wob = Math.sin(a * Math.PI * 2 * 56 + (k * Math.PI) / 3.5) * 13;
        const d = 34 + wob;
        const [x, y] = [
          [d + f * (w - 2 * d), d],
          [w - d, d + f * (h - 2 * d)],
          [w - d - f * (w - 2 * d), h - d],
          [d, h - d - f * (h - 2 * d)],
        ][Math.min(side, 3)];
        if (a) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }

    const X = (m) => (m + SHEET.w / 2) * S;
    const Y = (m) => (m - SHEET.top) * S;
    g.fillStyle = INK;
    g.textAlign = "center";
    g.font = `700 64px ${font}`;
    g.fillText("Rent agreement", w / 2, Y(-4.3));

    // The floor plan in pen, exactly under the 3D walls.
    g.strokeStyle = INK;
    g.lineCap = "round";
    const line = (x1, z1, x2, z2, lw = 9) => {
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(X(x1), Y(z1));
      g.lineTo(X(x2), Y(z2));
      g.stroke();
    };
    for (const [axis, at, from, to, gaps] of PLAN_WALLS) {
      let start = from;
      for (const [a, b] of [...gaps, [to, to]]) {
        if (axis === "x") line(start, at, a, at);
        else line(at, start, at, a);
        start = b;
      }
    }
    // Door swings.
    const swing = (x, z, r, a, b) => {
      g.lineWidth = 3;
      g.beginPath();
      g.arc(X(x), Y(z), r * S, a, b);
      g.stroke();
    };
    swing(-4.5, 3.5, 1, -Math.PI / 2, 0);
    swing(-1.2, -0.5, 0.9, -Math.PI / 2, 0);
    swing(0, 1.3, 1, 0, Math.PI / 2);
    swing(4.85, 0.5, 0.9, -Math.PI, -Math.PI / 2);

    // Measurements.
    g.font = `500 30px ${font}`;
    const measure = (x1, z1, x2, z2, text, vertical) => {
      line(x1, z1, x2, z2, 2);
      for (const [x, z] of [[x1, z1], [x2, z2]]) line(x - 0.08, z + 0.08, x + 0.08, z - 0.08, 3);
      g.save();
      g.translate(X((x1 + x2) / 2) - (vertical ? 14 : 0), Y((z1 + z2) / 2) - (vertical ? 0 : 14));
      if (vertical) g.rotate(-Math.PI / 2);
      g.fillText(text, 0, 0);
      g.restore();
    };
    measure(-5, 4.15, 5, 4.15, "10.0 m");
    measure(-5.45, -3.5, -5.45, 3.5, "7.0 m", true);
    g.font = `500 34px ${font}`;
    for (const [t, x, z] of [["Living room", -2.6, 2.1], ["Bedroom", -2.6, -1.9], ["Kitchen", 2.7, 2.2], ["Bath", 1.2, -1.6], ["Bedroom", 3.7, -1.6]]) {
      g.fillText(t, X(x), Y(z));
    }

    // Lines of small writing, then the signature row.
    g.textAlign = "left";
    const r = dice(21);
    g.strokeStyle = "rgba(63,42,122,.42)";
    for (let i = 0; i < 9; i++) {
      const y = 5.1 + i * 0.32;
      let x = -5.2;
      const end = i % 4 === 3 ? 1.5 : 5.1;
      while (x < end) {
        const len = 0.2 + r() * 0.55;
        line(x, y, Math.min(end, x + len), y, 7);
        x += len + 0.14;
      }
    }
    g.strokeStyle = INK;
    g.font = `500 32px ${font}`;
    line(-5.2, 8.75, -1.8, 8.75, 3);
    line(1.8, 8.75, 5.2, 8.75, 3);
    g.fillText("Tenant", X(-5.2), Y(9.05));
    g.fillText("Owner", X(1.8), Y(9.05));
  });
}

// Walls: [runs along, position on the other axis, from, to, door gaps].
export const PLAN_WALLS = [
  ["x", -3.5, -5, 5, []],
  ["x", 3.5, -5, 5, [[-4.5, -3.5]]],
  ["z", -5, -3.5, 3.5, []],
  ["z", 5, -3.5, 3.5, []],
  ["x", -0.5, -5, 0, [[-1.2, -0.3]]],
  ["z", 0, -3.5, 3.5, [[1.3, 2.3]]],
  ["x", 0.5, 0, 5, [[3.95, 4.85]]],
  ["z", 2.4, -3.5, 0.5, []],
];

// The living-room wall. 3.8 m wide (x from -5 to -1.2) and 2.5 m high.
export const WALL = { x0: -5, x1: -1.2, h: 2.5 };
export function markedWall() {
  const S = 520;
  const W = WALL.x1 - WALL.x0;
  return canvas(W * S, WALL.h * S, (g, w, h) => {
    const X = (m) => (m - WALL.x0) * S;
    const Y = (m) => (WALL.h - m) * S;
    const r = dice(99);
    g.fillStyle = "#b9d3a9";
    g.fillRect(0, 0, w, h);
    // Uneven paint, in big soft clouds.
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const y = r() * h;
      const size = 120 + r() * 330;
      const cloud = g.createRadialGradient(x, y, 0, x, y, size);
      cloud.addColorStop(0, r() > 0.5 ? "rgba(255,255,235,.10)" : "rgba(70,95,60,.07)");
      cloud.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = cloud;
      g.fillRect(x - size, y - size, size * 2, size * 2);
    }
    // Roller marks and grain.
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.035)" : "rgba(50,70,45,.03)";
      g.fillRect(r() * w, r() * h, 2 + r() * 2, 40 + r() * 160);
    }
    grain(g, w, h, 42000, 5);

    // 1. Nail holes, where a picture hung.
    const hole = (x, y, size, deep) => {
      const shade = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), size * S * 2.6);
      shade.addColorStop(0, "rgba(60,55,40,.55)");
      shade.addColorStop(1, "rgba(60,55,40,0)");
      g.fillStyle = shade;
      g.fillRect(X(x) - size * S * 3, Y(y) - size * S * 3, size * S * 6, size * S * 6);
      g.fillStyle = deep ? "#2b2620" : "#4a4334";
      g.beginPath();
      g.arc(X(x), Y(y), size * S, 0, 7);
      g.fill();
      g.strokeStyle = "rgba(255,255,245,.75)";
      g.lineWidth = size * S * 0.22;
      g.beginPath();
      g.arc(X(x), Y(y), size * S * 1.05, 0.5, 2.6);
      g.stroke();
    };
    g.fillStyle = "rgba(222,238,208,.3)";
    g.fillRect(X(-4.22), Y(1.79), 0.54 * S, 0.68 * S); // cleaner paint behind the frame
    hole(-4.08, 1.72, 0.0085);
    hole(-3.82, 1.72, 0.0085);

    // 2. Faded paint: the sun bleached the wall around a poster.
    const fade = g.createLinearGradient(X(-3.6), 0, X(-2.1), 0);
    fade.addColorStop(0, "rgba(250,246,214,0)");
    fade.addColorStop(0.3, "rgba(250,246,214,.55)");
    fade.addColorStop(0.7, "rgba(250,246,214,.55)");
    fade.addColorStop(1, "rgba(250,246,214,0)");
    g.fillStyle = fade;
    g.fillRect(X(-3.6), Y(2.35), 1.5 * S, 1.75 * S);
    g.fillStyle = "#a9c997";
    g.fillRect(X(-3.21), Y(1.98), 0.72 * S, 0.96 * S);
    grain(g, w, h, 6000, 15);
    g.fillStyle = "rgba(120,110,70,.35)"; // old tape
    for (const [x, y] of [[-3.23, 2.0], [-2.55, 2.0], [-3.23, 1.05], [-2.55, 1.05]]) g.fillRect(X(x), Y(y), 0.08 * S, 0.035 * S);

    // 3. A deep hole, with plaster broken away and cracks.
    const cx = X(-1.72);
    const cy = Y(1.52);
    const blob = (radius, color, wob) => {
      g.fillStyle = color;
      g.beginPath();
      for (let a = 0; a < 6.28; a += 0.24) {
        const d = radius * S * (1 + (r() - 0.5) * wob);
        g.lineTo(cx + Math.cos(a) * d * 1.15, cy + Math.sin(a) * d);
      }
      g.closePath();
      g.fill();
    };
    g.strokeStyle = "rgba(60,52,44,.8)";
    for (const a of [0.4, 1.7, 2.9, 4.0, 5.3]) {
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(cx, cy);
      let [x, y] = [cx, cy];
      for (let k = 1; k < 7; k++) {
        x += Math.cos(a + (r() - 0.5) * 1.1) * 0.032 * S;
        y += Math.sin(a + (r() - 0.5) * 1.1) * 0.032 * S;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    blob(0.098, "#f3efe2", 0.35);
    blob(0.078, "#cfc3ad", 0.35);
    blob(0.055, "#a4553a", 0.4);
    blob(0.034, "#2a1c18", 0.4);
  });
}

// The report both sides agree on: three dated photos.
export function photoReport(wall, font, bodyFont) {
  return canvas(900, 1180, (g, w, h) => {
    g.fillStyle = "#f7f9f4";
    g.fillRect(0, 0, w, h);
    grain(g, w, h, 5000, 3);
    g.fillStyle = INK;
    g.font = `700 66px ${font}`;
    g.fillText("Move-in day", 60, 110);
    g.font = `400 32px ${bodyFont}`;
    g.fillText("Living room, back wall", 60, 160);
    const img = wall.image;
    const S = 520;
    const rows = [
      ["Two nail holes", "Already here", -4.35, 1.95, 0.8, 0.5],
      ["Faded paint", "Already here", -3.65, 2.2, 1.6, 1.0],
      ["Right side", "No marks", -2.42, 2.3, 0.32, 0.2],
    ];
    rows.forEach(([title, note, x, y, ww, hh], i) => {
      const top = 205 + i * 262;
      g.fillStyle = "#fff";
      g.shadowColor = "rgba(42,27,85,.28)";
      g.shadowBlur = 16;
      g.shadowOffsetY = 5;
      g.fillRect(60, top, 372, 236);
      g.shadowColor = "transparent";
      g.drawImage(img, (x - WALL.x0) * S, (WALL.h - y) * S, ww * S, hh * S, 72, top + 12, 348, 212);
      g.fillStyle = INK;
      g.font = `600 42px ${font}`;
      g.fillText(title, 470, top + 92);
      g.font = `400 34px ${bodyFont}`;
      g.fillText(note, 470, top + 142);
    });
    g.strokeStyle = "rgba(63,42,122,.5)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(60, 1120);
    g.lineTo(380, 1120);
    g.stroke();
    g.font = `400 28px ${bodyFont}`;
    g.fillText("Tenant and landlord", 60, 1156);
  });
}

export function stampPrint(font) {
  return canvas(512, 512, (g) => {
    g.translate(256, 256);
    g.strokeStyle = INK;
    g.fillStyle = INK;
    g.lineWidth = 16;
    g.beginPath();
    g.arc(0, 0, 226, 0, 7);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.arc(0, 0, 196, 0, 7);
    g.stroke();
    g.textAlign = "center";
    g.font = `800 104px ${font}`;
    g.fillText("Agreed", 0, 28);
    g.font = `600 44px ${font}`;
    g.fillText("by both", 0, 88);
    // An open door above the words.
    g.lineWidth = 9;
    g.strokeRect(-34, -150, 68, 84);
    g.beginPath();
    g.moveTo(-34, -150);
    g.lineTo(14, -134);
    g.lineTo(14, -52);
    g.lineTo(-34, -66);
    g.closePath();
    g.fill();
    // Dry patches, like real ink.
    g.globalCompositeOperation = "destination-out";
    const r = dice(44);
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = r() * 0.8;
      g.beginPath();
      g.arc((r() - 0.5) * 512, (r() - 0.5) * 512, r() * 4, 0, 7);
      g.fill();
    }
  });
}

// One floor of a building, repeated upwards. `lit` lights its windows.
export function buildingWall(lit) {
  return canvas(256, 128, (g, w, h) => {
    g.fillStyle = lit ? "#8d7fb8" : "#6f61a0";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(30,18,66,.35)";
    g.fillRect(0, h - 10, w, 10);
    for (let i = 0; i < 3; i++) {
      const x = 22 + i * 80;
      g.fillStyle = lit ? "#ffd98a" : "#3a2b6d";
      g.fillRect(x, 32, 52, 58);
      g.fillStyle = lit ? "#fff0c4" : "#46367c";
      g.fillRect(x, 32, 24, 58);
      g.fillStyle = "rgba(30,18,66,.55)";
      g.fillRect(x - 5, 90, 62, 7);
    }
  });
}
