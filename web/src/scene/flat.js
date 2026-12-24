// Puts the scene together and draws it for any scroll position.
//
//   const flat = createFlat(canvas, { font, bodyFont });
//   flat.draw(0.42);          // 42% of the way through
//   flat.setStories(12);      // light 12 windows in the street
//
// Nothing here runs by itself: no scroll, no loop. The page decides when to draw,
// so a still page uses no battery and tests can photograph any moment.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { STOPS, makeCurve, clamp, mix, ease, pop } from "./timeline.js";
import { NIGHT, SHEET, WALL, stampPaper, markedWall, photoReport, stampPrint } from "./paint.js";
import { walls, floors, furniture, frontDoor, brassKey, rubberStamp, wallThings, WALL_H } from "./models.js";
import { makeCity } from "./city.js";

const V = (...a) => new THREE.Vector3(...a);
const FOV = 32;

export function createFlat(canvas, { font = "sans-serif", bodyFont = "sans-serif", light: lowPower = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const night = new THREE.Color(NIGHT);
  scene.background = night;
  scene.fog = new THREE.Fog(night, 60, 140);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.26;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 260);

  const sky = new THREE.HemisphereLight("#fff6e6", "#6f5cab", 0.8);
  const sun = new THREE.DirectionalLight("#ffe6bd", 2.7);
  sun.position.set(8, 13, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  sun.shadow.radius = 3;
  sun.shadow.normalBias = 0.03;
  scene.add(sky, sun, sun.target);

  // Desk and paper.
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: "#2b1b5e", roughness: 0.95 }));
  desk.rotation.x = -Math.PI / 2;
  desk.position.y = -0.03;
  desk.receiveShadow = true;
  const paper = new THREE.Mesh(new THREE.BoxGeometry(SHEET.w, 0.03, SHEET.h), [0, 0, 1, 0, 0, 0].map((top) => new THREE.MeshStandardMaterial(top ? { map: stampPaper(font), roughness: 0.92 } : { color: "#dbe9d1" })));
  paper.position.set(0, -0.013, SHEET.top + SHEET.h / 2);
  paper.receiveShadow = paper.castShadow = true;
  scene.add(desk, paper);

  // The flat.
  const wallGroups = walls();
  const floorGroup = floors();
  const rooms = furniture();
  const door = frontDoor();
  door.position.set(-4.5, 0, 3.5);
  scene.add(floorGroup, door, ...wallGroups, ...rooms);

  // Painted faces laid just in front of the plain walls.
  const wallPicture = markedWall();
  const livingWall = new THREE.Mesh(new THREE.PlaneGeometry(WALL.x1 - WALL.x0 - 0.07, WALL.h).translate(0, WALL.h / 2, 0), new THREE.MeshStandardMaterial({ map: wallPicture, roughness: 0.95 }));
  livingWall.position.set((WALL.x0 + 0.07 + WALL.x1) / 2, 0, -0.425);
  livingWall.receiveShadow = true;
  const side = (w, x, z, turn, hex) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, WALL_H).translate(0, WALL_H / 2, 0), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95 }));
    m.position.set(x, 0, z);
    m.rotation.y = turn;
    m.receiveShadow = true;
    return m;
  };
  const leftWall = side(3.86, -4.925, 1.5, Math.PI / 2, "#b9d3a9");
  const faces = [livingWall, leftWall];
  scene.add(...faces);

  const things = wallThings();
  const thingHome = [V(-3.95, 1.45, -0.4), V(-2.85, 1.5, -0.415), V(-1.72, 1.54, -0.395)];
  scene.add(...things);

  const key = brassKey();
  scene.add(key);

  // The photo report, its stamp and the print it leaves.
  const report = new THREE.Group();
  const page = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.206), new THREE.MeshStandardMaterial({ map: photoReport(wallPicture, font, bodyFont), roughness: 0.9, side: THREE.DoubleSide }));
  page.castShadow = true;
  const print = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.33), new THREE.MeshBasicMaterial({ map: stampPrint(font), transparent: true, opacity: 0, toneMapped: false }));
  print.position.set(0.24, -0.42, 0.004);
  print.rotation.z = 0.22;
  const stamp = rubberStamp();
  stamp.scale.setScalar(1.25);
  report.add(page, print, stamp);
  scene.add(report);

  const city = makeCity();
  scene.add(city.group);

  let curves;
  let shift = [0, 0];
  let size = [1, 1];

  function resize(w, h, dpr = 1) {
    size = [w, h];
    renderer.setPixelRatio(Math.min(dpr, lowPower ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Leave room for the words: on the left of a wide screen, at the bottom of a tall one.
    const wide = w / h > 1.05;
    shift = wide ? [Math.min(0.19, 0.12 + (w / h - 1.05) * 0.16), 0] : [0, 0.17];
    report.scale.setScalar(wide ? 1 : 0.8);
    const useW = camera.aspect * (1 - 2 * shift[0]);
    const useH = 1 - 2 * shift[1];
    const tan = Math.tan((FOV * Math.PI) / 360);
    const columns = [[], [], [], [], [], []];
    for (const s of STOPS) {
      if (s.stand) {
        [...s.stand, ...s.look].forEach((v, i) => columns[i].push(v));
        continue;
      }
      const dir = V(...s.from).normalize();
      const [fw, fh] = (!wide && s.tall) || s.fit;
      const dist = Math.min(s.max ?? 1e9, Math.max(fw / (2 * tan * useW), fh / (2 * tan * useH)));
      [...V(...s.look).addScaledVector(dir, dist).toArray(), ...s.look].forEach((v, i) => columns[i].push(v));
    }
    const times = STOPS.map((s) => s.at);
    curves = columns.map((c) => makeCurve(times, c));
  }

  const q1 = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const e = new THREE.Euler();
  const turn = (q, x, y, z) => q.setFromEuler(e.set(x, y, z));
  const spot = V();

  function placeKey(t) {
    // 1. Lying on the desk beside the paper → 2. floating before the camera → 3. in the lock.
    const lift = ease(t, 0.1, 0.24);
    const go = ease(t, 0.3, 0.365);
    const push = ease(t, 0.365, 0.38);
    const twist = ease(t, 0.38, 0.398);
    const wide = size[0] / size[1] > 1.05;
    const rest = wide ? V(5.15, 0.09, 5.0) : V(3.6, 0.09, 5.3);
    const hero = spot.set(wide ? 0.34 : 0.2, wide ? -0.42 : -0.34, -3.1).applyQuaternion(camera.quaternion).add(camera.position).clone();
    const open = ease(t, 0.398, 0.43) * 1.75;
    const lock = V(0.915, 0.985, 0.052 + 0.115 * (1 - push) + 0.045).applyAxisAngle(V(0, 1, 0), open).add(door.position);

    key.position.lerpVectors(rest, hero, lift);
    key.position.y += Math.sin(lift * Math.PI) * 0.6;
    key.position.lerp(lock, go);
    turn(q1, 0, 0.75, 0);
    turn(q2, 0.9 + t * 9, 0.6 + t * 16, 0.3);
    q2.premultiply(camera.quaternion);
    q1.slerp(q2, lift);
    turn(q2, 0, open, Math.PI / 2 + twist * (Math.PI / 2));
    q1.slerp(q2, go);
    key.quaternion.copy(q1);
    key.scale.setScalar(mix(mix(2.0, 0.92, lift), 0.21, go));
    key.visible = t < 0.45;
  }

  function placeThings(t) {
    things.forEach((m, i) => {
      const off = ease(t, 0.468 + i * 0.014, 0.505 + i * 0.05);
      m.position.copy(thingHome[i]);
      m.position.x += off * [-0.5, 0.4, 0.9][i];
      m.position.y -= off * off * 2.6;
      m.position.z += Math.sin(off * Math.PI) * 0.5 + off * 0.3;
      m.rotation.z = off * [0.5, -0.4, -0.7][i];
      m.visible = t > 0.1 && off < 0.98 && t < 0.86;
    });
  }

  function placeReport(t) {
    const arrive = ease(t, 0.745, 0.785);
    const leave = ease(t, 0.856, 0.885);
    report.visible = arrive > 0 && leave < 1;
    report.position.set(-2.85, mix(-0.1, size[0] / size[1] > 1.05 ? 1.42 : 1.31, arrive) - leave * 1.5, mix(1.1, 0.3, arrive));
    report.rotation.set(mix(-0.9, -0.05, arrive), mix(0.7, 0.07, arrive), mix(0.3, -0.03, arrive));
    // The stamp drops fast, presses, and lifts off slowly.
    const down = clamp((t - 0.792) / 0.02);
    const up = ease(t, 0.818, 0.84);
    const gap = (1 - down * down * down) * 1.0 + up * 1.1;
    stamp.visible = down > 0 && up < 1;
    stamp.position.set(0.24 + gap * 0.35, -0.42 + gap * 0.25, 0.006 + gap * 0.9);
    stamp.rotation.set(Math.PI / 2 - gap * 0.35, 0, gap * 0.2);
    print.material.opacity = down >= 1 ? 0.92 : 0;
  }

  function draw(t, sway = [0, 0]) {
    if (!curves) return;
    t = clamp(t);
    const p = curves.map((c) => c(t));
    camera.position.set(p[0], p[1], p[2]);
    camera.lookAt(p[3], p[4], p[5]);
    // Go straight through the middle of the doorway, then make room for the words again.
    const aside = 1 - ease(t, 0.395, 0.425) + ease(t, 0.436, 0.468);
    const [w, h] = size;
    camera.setViewOffset(w, h, -shift[0] * w * aside, shift[1] * h * aside, w, h);
    // The mouse moves the camera a little, for depth.
    const reach = camera.position.distanceTo(spot.set(p[3], p[4], p[5])) * 0.022;
    camera.translateX(sway[0] * reach);
    camera.translateY(-sway[1] * reach);

    wallGroups.forEach((g, i) => {
      const up = pop(t, 0.075 + i * 0.008, 0.155 + i * 0.008);
      g.scale.y = Math.max(0.0005, up);
      g.visible = up > 0.001;
    });
    const wallUp = Math.max(0.0005, wallGroups[4].scale.y);
    for (const f of faces) {
      f.scale.y = wallUp;
      f.visible = wallUp > 0.01;
    }
    door.scale.y = Math.max(0.0005, pop(t, 0.12, 0.19));
    door.visible = t > 0.12;
    door.rotation.y = ease(t, 0.398, 0.43) * 1.75;
    floorGroup.children.forEach((f, i) => {
      f.material.opacity = ease(t, 0.09 + i * 0.008, 0.15 + i * 0.008);
      f.visible = f.material.opacity > 0;
    });
    rooms.forEach((r, i) => {
      const up = pop(t, 0.14 + i * 0.014, 0.2 + i * 0.014);
      r.scale.y = Math.max(0.0005, up);
      r.visible = up > 0.001;
    });

    placeKey(t);
    placeThings(t);
    placeReport(t);

    // Day outside, evening in the street.
    const dusk = ease(t, 0.885, 0.97);
    sun.intensity = mix(2.7, 1.05, dusk);
    sky.intensity = mix(0.8, 0.62, dusk);
    sun.color.set("#ffe6bd").lerp(new THREE.Color("#c3a5ff"), dusk);
    city.grow(Math.round(ease(t, 0.885, 0.985) * 200) / 200);

    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        m?.map?.dispose();
        m?.dispose();
      }
    });
    scene.environment.dispose();
    room.dispose();
    renderer.dispose();
  }

  return { resize, draw, dispose, setStories: (n) => city.light(Math.min(n, city.size)) };
}
