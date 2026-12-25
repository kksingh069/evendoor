// The door, the wall behind it, and the photo that proves the mark was already there.
// Sizes are in centimetres. The keyhole is at 0,0,0; the wall stands behind the door.
// They match art/door.py and art/wall.py.
import * as THREE from "three";
import { DOOR } from "./story";
import { track, ease, mix, clamp } from "./maths";

const FRAME = [-90, 40, -50, 50];
const LEAF = [-70, 9, -50, 50];
const LOCK = [-7, 9, -11, 11];
const WALL = [-90, 90, -50, 50];
const TILES = [["wall-nail", [-67, -43, -4, 12]], ["wall-paint", [-21, 21, -12, 18]], ["wall-hole", [34, 74, -16, 13]]];
const WALL_AT = new THREE.Vector3(10, 0, -150);
const NAIL = [-55, 3.9];
const PRINT = [22.4, 18.6]; // the photo with its white border; its picture is 20.4 × 15
const KEY = 1.25; // the key's size in the lock

const middle = ([a, b, c, d]) => [(a + b) / 2, (c + d) / 2];
const size = ([a, b, c, d]) => [b - a, d - c];
const box = ([a, b, c, d]) => new THREE.Vector4(a, c, b, d);

// A picture with sharper pictures laid into parts of it. Outside its edges it fades
// into one plain colour.
function pictureMaterial(map, area, tiles = [], more = {}) {
  const uniforms = { map: { value: map }, area: { value: box(area) }, light: { value: 1 }, plain: { value: new THREE.Color("#000") }, fade: { value: 0 } };
  tiles.forEach(([t, b], i) => {
    uniforms[`t${i}`] = { value: t };
    uniforms[`b${i}`] = { value: box(b) };
  });
  return new THREE.ShaderMaterial({
    toneMapped: false, uniforms, ...more,
    vertexShader: `varying vec2 vAt; uniform vec4 area; void main(){ vec4 p=vec4(position,1.); vAt=p.xy+(area.xy+area.zw)*.5; gl_Position=projectionMatrix*modelViewMatrix*p; }`,
    fragmentShader: `varying vec2 vAt; uniform sampler2D map; uniform vec4 area; uniform float light, fade; uniform vec3 plain;
      ${tiles.map((_, i) => `uniform sampler2D t${i}; uniform vec4 b${i};`).join("\n")}
      vec2 inside(vec4 b, vec2 p){ return (p-b.xy)/(b.zw-b.xy); }
      float edge(vec2 q, float s){ vec2 a=smoothstep(vec2(0.),vec2(s),q)*smoothstep(vec2(0.),vec2(s),1.-q); return a.x*a.y; }
      void main(){
        vec2 q=inside(area,vAt); vec4 c=texture2D(map,q);
        ${tiles.map((_, i) => `{ vec2 r=inside(b${i},vAt); float k=edge(r,.1); if(k>0.) c.rgb=mix(c.rgb,texture2D(t${i},r).rgb,k); }`).join("\n")}
        if(fade>0.) c=vec4(mix(plain,c.rgb,edge(q,fade)),1.);
        float over=max(light-1.,0.); c.rgb*=light;
        // Very bright light washes colour out, as it does in a camera.
        c.rgb=mix(c.rgb,vec3(1.,.93,.80)*dot(c.rgb,vec3(.3,.6,.1)),min(over*.42,.7)); c.rgb/=1.+over*c.rgb*.5;
        gl_FragColor=c;
        #include <colorspace_fragment>
      }`,
  });
}

// Soft round or long blobs for glow and shadow.
function blob(colour, sharp = 0) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(64, 64, 64 * sharp, 64, 64, 64);
  for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(${colour},${(1 - ease(i / 10, 0, 1)).toFixed(3)})`);
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export async function loadHome(picture, small) {
  const n = (name) => `${name}${small ? "-s" : ""}.webp`;
  const [frameMap, leafMap, lockMap, wallMap, printMap, ...tileMaps] = await Promise.all(
    [n("door-frame"), n("door-leaf"), n("door-lock"), n("wall"), "print.webp", ...TILES.map(([name]) => n(name))].map((x) => picture(x)),
  );
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0d0907");
  const rubbish = [];
  const add = (parent, geometry, material, x = 0, y = 0, z = 0, order = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.renderOrder = order;
    parent.add(m);
    rubbish.push(geometry, material);
    return m;
  };
  const plane = (b) => new THREE.PlaneGeometry(...size(b));

  // The leaf turns on its hinges, so it is placed from the hinge side.
  const hinge = new THREE.Group();
  hinge.position.set(LEAF[0], 0, 0);
  const leafArt = pictureMaterial(leafMap, LEAF, [[lockMap, LOCK]]);
  add(hinge, plane(LEAF), leafArt, 39.5, 0, 0);
  const side = new THREE.MeshBasicMaterial({ color: "#2b2015", toneMapped: false, side: THREE.DoubleSide });
  add(hinge, new THREE.PlaneGeometry(3.6, 100), side, 79, 0, -1.8).rotation.y = Math.PI / 2;

  const doorway = new THREE.Group(); // everything the camera leaves behind
  scene.add(doorway);
  doorway.add(hinge);
  const frameArt = pictureMaterial(frameMap, FRAME, [], { transparent: true });
  add(doorway, plane(FRAME), frameArt, ...middle(FRAME), 0.05, 3);
  // The inner faces of the frame catch the light from the room.
  const jambs = [LEAF[0] - 0.3, LEAF[1] + 0.3].map((x) => {
    const m = new THREE.MeshBasicMaterial({ color: "#8a6a42", toneMapped: false, side: THREE.DoubleSide });
    add(doorway, new THREE.PlaneGeometry(9, 110), m, x, 0, -4.5).rotation.y = Math.PI / 2;
    return m;
  });

  const wall = new THREE.Group();
  wall.position.copy(WALL_AT);
  scene.add(wall);
  const wallArt = pictureMaterial(wallMap, WALL, TILES.map(([, b], i) => [tileMaps[i], b]));
  wallArt.uniforms.fade.value = 0.09;
  wallArt.uniforms.plain.value.set("#b08a5c");
  add(wall, new THREE.PlaneGeometry(900, 600), wallArt);

  const printArt = new THREE.MeshBasicMaterial({ map: printMap, toneMapped: false });
  const print = add(wall, new THREE.PlaneGeometry(...PRINT, 24, 1), printArt, 0, 0, 0, 5);
  const under = add(wall, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob("20,12,4", 0.25), transparent: true, depthWrite: false, toneMapped: false }), 0, 0, 0.1, 4);

  const glow = add(scene, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob("255,196,120"), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }), -28, 4, 2, 8);
  glow.scale.set(190, 170, 1);
  const shadow = add(hinge, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob("0,0,0"), transparent: true, depthWrite: false, toneMapped: false }), 70, 0, 0.12, 1);

  let path;
  let view;
  function resize(v) {
    view = v;
    const w = v.wide;
    const d = (width) => v.back(width, 0);
    const through = Math.min(d(w ? 104 : 60), v.back(0, 97));
    const X = WALL_AT.x;
    const Z = WALL_AT.z;
    // Looking straight at a mark: on a wide screen it sits right of the words, on a phone above them.
    const at = (u, mx, my, width) => {
      const x = X + mx - (w ? width * 0.17 : 0);
      const y = my - (w ? 0 : (width / v.aspect) * 0.17);
      return [u, x, y, Z + d(width), x, y, Z];
    };
    const k = w ? 1 : 1.75;
    const s = w ? 1 : 0;
    const drop = w ? 0 : -5; // on a phone the lock sits in the upper half
    path = track([
      // [screens, camera x, y, z, looks at x, y, z]
      [DOOR[0], 15 * k, 6 + drop, 44 * k, -4 * s, drop, 2],
      [9.2, 13.5 * k, 5.5 + drop, 38 * k, -4.5 * s, drop, 2],
      [10.3, 10.5 * k, 4 + drop, 31 * k, -3.2 * s, 0.4 + drop, 1],
      [10.9, 9 * k, 3.4 + drop, 33 * k, -4 * s, 0.4 + drop, 0.5],
      [11.9, w ? -22 : -28, 2, through, w ? -25 : -29, 1, 0],
      [12.6, w ? -25 : -29, 2, through * 0.82, w ? -27 : -30, 1, -20],
      [13.7, -33, 2, Math.min(12, through * 0.1), -33, 2, -90],
      at(15.2, NAIL[0], NAIL[1], w ? 19 : 12.5),
      at(16.4, NAIL[0], NAIL[1], w ? 17.5 : 11.5),
      at(17.9, 0, 3, w ? 64 : 40),
      at(19.1, 0, 3, w ? 60 : 38),
      at(20.6, 53, -1.5, w ? 47 : 31),
      at(21.8, 53, -1.5, w ? 43 : 29),
      at(23.4, NAIL[0], w ? 4.6 : 2.6, w ? 54 : 27),
      at(24.5, NAIL[0], w ? 4.4 : 2.6, w ? 51 : 26),
      at(25.5, 0, 3, w ? 66 : 42),
      at(26.6, 0, 3, w ? 72 : 46),
    ]);
  }

  const start = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 };
  const lockWay = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
  const spin = new THREE.Quaternion();
  const swing = new THREE.Quaternion();
  const front = new THREE.Vector3(0, 0, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const goal = new THREE.Vector3();
  const look = new THREE.Vector3();
  const photo = track([
    // [screens, right, up, off the wall, roll, tip]
    [22.7, 34, -34, 26, 0.6, -0.7],
    [23.55, 0, 0, 0.5, 0, 0],
    [24.7, 0, 0, 0.5, 0, 0],
    [25.5, -30, 22, 34, -0.5, 0.5],
  ]);

  // grip = how the key was held (in front of the camera) when the desk went dark.
  function draw(u, sway, camera, key, grip) {
    const [x, y, z, lx, ly, lz] = path(u);
    const reach = Math.min(60, Math.hypot(z - lz, x - lx));
    camera.position.set(x + sway[0] * reach * 0.03, y - sway[1] * reach * 0.03, z);
    camera.lookAt(look.set(lx, ly, lz));
    camera.updateMatrixWorld();

    const lit = ease(u, DOOR[0] + 0.05, 8.9);
    const open = ease(u, 11.0, 13.1);
    const gone = ease(u, 26.3, 26.8); // into the dark, back to the desk
    const angle = open * 1.78 + Math.sin(clamp((u - 10.75) / 0.35) * Math.PI) * 0.004;
    hinge.rotation.y = angle;
    leafArt.uniforms.light.value = lit * mix(1, 0.75, open);
    frameArt.uniforms.light.value = lit * mix(1, 0.85, open);
    side.color.set("#c08a4c").multiplyScalar(lit * mix(0.1, 0.8, open));
    for (const m of jambs) m.color.set("#a87f4e").multiplyScalar(mix(0.02, 1, open));

    // Eyes need a moment after a dark stairwell: too bright first, then settling.
    const dazzle = ease(u, 11.0, 12.2) * (1 - ease(u, 12.9, 14.4));
    // On a tall phone the camera later stands further back than the door was.
    doorway.visible = u < 13.9;
    wall.visible = u > 10.7;
    wallArt.uniforms.light.value = (1 + dazzle * 1.15) * (1 - gone);
    glow.visible = dazzle > 0.001;
    glow.material.opacity = dazzle * 0.42;
    glow.position.set(mix(6, -28, open), 4, 2);
    glow.scale.set(mix(40, 200, open), 190, 1);

    // The key: from the hand, into the lock, a quarter turn, then it moves with the door.
    key.group.visible = u < 13.6;
    if (key.group.visible) {
      start.p.copy(grip.position).applyMatrix4(camera.matrixWorld);
      start.q.copy(camera.quaternion).multiply(grip.quaternion);
      const come = ease(u, DOOR[0] + 0.2, 9.35);
      const into = ease(u, 9.45, 10.15);
      const turn = ease(u, 10.3, 10.75);
      goal.set(0, 0, mix(12.5, -1.0, into));
      key.group.position.lerpVectors(start.p, goal, come);
      spin.setFromAxisAngle(front, -turn * Math.PI * 0.5);
      key.group.quaternion.slerpQuaternions(start.q, spin.multiply(lockWay), come);
      key.group.scale.setScalar(mix(grip.scale, KEY, come));
      if (angle) {
        swing.setFromAxisAngle(up, angle);
        key.group.position.sub(hinge.position).applyQuaternion(swing).add(hinge.position);
        key.group.quaternion.premultiply(swing);
      }
      key.light(1, 5.0 + (u - DOOR[0]) * 0.35, mix(1, 0.8, lit) * mix(1, 1.25, dazzle));
      shadow.visible = come > 0.5;
      shadow.material.opacity = 0.75 * ease(come, 0.6, 1) * mix(0.35, 1, into);
      const away = mix(7, 1.4, into);
      shadow.position.set(70 + away * 0.62, -away * 0.62, 0.12);
      shadow.scale.set(mix(9, 6.5, into), mix(9, 4.6, into), 1);
      shadow.rotation.z = -0.75;
    }

    const [px, py, pz, roll, tip] = photo(u);
    print.visible = under.visible = u > 22.7 && u < 25.5;
    if (print.visible) {
      const oy = NAIL[1] - (PRINT[1] / 2 - 1 - 7.5); // the picture's middle sits on the nail, the wide border is below
      print.position.set(NAIL[0] + px, oy + py, pz);
      print.rotation.set(tip, sway[0] * 0.02 * ease(pz, 0.5, 4), roll);
      under.position.set(NAIL[0] + px + 0.5 + pz * 0.35, oy + py - 0.5 - pz * 0.3, 0.1);
      under.rotation.z = roll;
      under.scale.set(PRINT[0] * (1.16 + pz * 0.02), PRINT[1] * (1.18 + pz * 0.02), 1);
      under.material.opacity = 0.7 * (1 - ease(pz, 2, 30));
    }
    return mix(1.12, 1.25, dazzle);
  }

  return {
    scene, resize, draw,
    textures: [frameMap, leafMap, lockMap, wallMap, printMap, ...tileMaps],
    dispose() {
      for (const t of [frameMap, leafMap, lockMap, wallMap, printMap, ...tileMaps]) t.dispose();
      for (const x of rubbish) {
        x.map?.dispose();
        x.dispose();
      }
    },
  };
}
