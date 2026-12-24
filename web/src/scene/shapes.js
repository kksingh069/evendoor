// Small kit for building furniture out of boxes and turned shapes.
//
// Everything added to one `Kit` becomes ONE mesh plus one set of ink lines, so a
// whole room costs the phone two drawing steps instead of sixty.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const color = new THREE.Color();

function tint(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = g.attributes.position.count;
  const data = new Float32Array(n * 3);
  color.set(hex);
  for (let i = 0; i < n; i++) color.toArray(data, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(data, 3));
  g.deleteAttribute("uv");
  return g;
}

export class Kit {
  solids = [];
  lines = [];

  // x and z are the centre, y is the bottom.
  box(x, y, z, w, h, d, hex, { round = 0, ink = !round, turn = 0 } = {}) {
    const place = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y + h / 2, z);
    const solid = round ? new RoundedBoxGeometry(w, h, d, 2, round) : new THREE.BoxGeometry(w, h, d);
    this.solids.push(tint(solid, hex).applyMatrix4(place));
    if (ink) this.lines.push(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)).applyMatrix4(place));
    return this;
  }

  tube(x, y, z, r1, r2, h, hex, { ink = true, sides = 20 } = {}) {
    const place = new THREE.Matrix4().setPosition(x, y + h / 2, z);
    const solid = new THREE.CylinderGeometry(r1, r2, h, sides);
    if (ink) this.lines.push(new THREE.EdgesGeometry(solid, 50).applyMatrix4(place));
    this.solids.push(tint(solid, hex).applyMatrix4(place));
    return this;
  }

  // A shape turned on a wheel, from [radius, height] points.
  turned(x, y, z, points, hex, sides = 28) {
    const solid = new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), sides);
    this.solids.push(tint(solid, hex).applyMatrix4(new THREE.Matrix4().setPosition(x, y, z)));
    return this;
  }

  build({ ink = "#3f2a7a", inkOpacity = 0.6, roughness = 0.85 } = {}) {
    const group = new THREE.Group();
    const solid = new THREE.Mesh(mergeGeometries(this.solids), new THREE.MeshStandardMaterial({ vertexColors: true, roughness }));
    solid.castShadow = solid.receiveShadow = true;
    group.add(solid);
    if (this.lines.length) {
      const lines = new THREE.LineSegments(
        mergeGeometries(this.lines),
        new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: inkOpacity }),
      );
      group.add(lines);
    }
    return group;
  }
}
