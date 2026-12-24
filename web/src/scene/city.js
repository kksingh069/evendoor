// The street at the end. Every lit building is one real report from the survey.
import * as THREE from "three";
import { buildingWall } from "./paint.js";

function spots() {
  const list = [];
  let s = 17;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let x = -66; x <= 66; x += 7.2) {
    for (let z = -92; z <= 18; z += 7.2) {
      const nearFlat = x > -13 && x < 13 && z > -11 && z < 16;
      const inView = z > 4 && x > -6; // keep the camera's side open
      if (nearFlat || inView || r() < 0.12) continue;
      list.push({ x: x + (r() - 0.5) * 2, z: z + (r() - 0.5) * 2, w: 4 + r() * 1.6, d: 4 + r() * 1.6, floors: 2 + Math.floor(r() * 4), turn: (r() - 0.5) * 0.08, tank: r() });
    }
  }
  // Nearest to the flat first, so the first real stories light up close by.
  return list.sort((a, b) => Math.hypot(a.x, a.z + 14) - Math.hypot(b.x, b.z + 14));
}

export function makeCity() {
  const group = new THREE.Group();
  const all = spots();
  const FLOOR = 1.55;
  const roof = new THREE.MeshStandardMaterial({ color: "#584a8c", roughness: 1 });
  const geometries = {};
  for (const n of [2, 3, 4, 5]) {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * n);
    geometries[n] = g;
  }
  const skin = (lit) => {
    const map = buildingWall(lit);
    map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
    if (lit) {
      m.emissiveMap = map;
      m.emissive = new THREE.Color("#ffb84a");
      m.emissiveIntensity = 0.9;
    }
    return [m, m, roof, roof, m, m];
  };
  const skins = { false: skin(false), true: skin(true) };
  const tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.75, 14).translate(0, 0.37, 0), new THREE.MeshStandardMaterial({ color: "#1c1238", roughness: 0.6 }), all.length);
  group.add(tanks);
  let blocks = [];
  let grown = -1;
  const place = new THREE.Object3D();

  // Splits buildings into lit and dark. Called again when the numbers arrive.
  function light(count) {
    for (const b of blocks) {
      group.remove(b.mesh);
      b.mesh.dispose();
    }
    blocks = [];
    for (const lit of [false, true]) {
      for (const n of [2, 3, 4, 5]) {
        const members = all.map((s, i) => ({ ...s, i })).filter((s) => s.floors === n && s.i < count === lit);
        if (!members.length) continue;
        const mesh = new THREE.InstancedMesh(geometries[n], skins[lit], members.length);
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        blocks.push({ mesh, members });
        group.add(mesh);
      }
    }
    const last = grown;
    grown = -1;
    grow(Math.max(0, last));
  }

  // 0 = flat ground, 1 = full height. Near buildings rise first.
  function grow(t) {
    if (t === grown) return;
    grown = t;
    group.visible = t > 0;
    if (!t) return;
    const rise = (i) => {
      const x = Math.min(1, Math.max(0, t * 1.7 - (i / all.length) * 0.7));
      return Math.max(0.0001, x * x * (3 - 2 * x));
    };
    for (const { mesh, members } of blocks) {
      members.forEach((s, k) => {
        place.position.set(s.x, 0, s.z);
        place.rotation.y = s.turn;
        place.scale.set(s.w, s.floors * FLOOR * rise(s.i), s.d);
        place.updateMatrix();
        mesh.setMatrixAt(k, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    all.forEach((s, i) => {
      place.position.set(s.x + (s.tank - 0.5) * 2, s.floors * FLOOR * rise(i), s.z - 1);
      place.rotation.y = 0;
      place.scale.setScalar(s.tank > 0.25 ? rise(i) : 0.0001);
      place.updateMatrix();
      tanks.setMatrixAt(i, place.matrix);
    });
    tanks.instanceMatrix.needsUpdate = true;
  }

  tanks.frustumCulled = false;
  light(0);
  return { group, grow, light, size: all.length };
}
