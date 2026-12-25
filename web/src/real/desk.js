// The desk: one large picture made in Blender, with the live key on top of it.
// Sizes are in centimetres and match art/desk.py.
import * as THREE from "three";
import { track, ease, mix } from "./maths";

const PICTURE = [54, 40.5];
const REST = { at: new THREE.Vector3(5.23887, -8.03938, 0.78), turn: -0.5934, size: 1.38 };
const SUN = [-0.62, 0.48]; // which way the sun comes from, across the desk
const CLAUSE = [7.6, 1.2]; // where "security deposit of Rs 50,000" is written
const STAMP = [13.1, -8.9, 2.75]; // x, y, radius

const shader = {
  vertexShader: `varying vec2 vUv; varying vec2 vAt; void main(){ vUv=uv; vAt=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    varying vec2 vUv; varying vec2 vAt;
    uniform sampler2D sharp, soft, detail, shade, stamp; uniform vec4 detailBox, shadeBox; uniform vec3 stampAt;
    uniform float blur, dark, lift, ink; uniform vec2 slide, focus;
    vec2 inside(vec4 b, vec2 p){ return (p-b.xy)/(b.zw-b.xy); }
    float edge(vec2 q, float s){ vec2 a=smoothstep(vec2(0.),vec2(s),q)*smoothstep(vec2(0.),vec2(s),1.-q); return a.x*a.y; }
    void main(){
      vec3 c=texture2D(sharp,vUv).rgb;
      vec2 q=inside(detailBox,vAt); float k=edge(q,.12); if(k>0.) c=mix(c,texture2D(detail,q).rgb,k);
      // Things away from the point of focus go soft, like a lens held close.
      float far=clamp(blur*smoothstep(3.,15.,distance(vAt,focus))+dark*1.4,0.,1.);
      c=mix(c,texture2D(soft,vUv).rgb,far);
      vec2 p=(vAt-stampAt.xy)/stampAt.z; p=mat2(.965,-.26,.26,.965)*p; float m=texture2D(stamp,p*.5+.5).a*step(abs(p.x),1.)*step(abs(p.y),1.);
      c*=mix(vec3(1.),vec3(.16,.22,.46),m*ink*.86);
      vec2 s=inside(shadeBox,vAt-slide); float e=edge(s,.04);
      if(e>0.) c*=mix(vec3(1.),texture2D(shade,s,lift*6.).rgb,e*(1.-smoothstep(.25,1.,lift)));
      c*=1.-dark; gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
};

// A rubber stamp, a little worn, drawn on a small canvas.
function drawStamp(font) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.translate(256, 256);
  g.strokeStyle = g.fillStyle = "#000";
  for (const [r, w] of [[238, 13], [206, 5]]) {
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.stroke();
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `800 104px ${font}, sans-serif`;
  g.fillText("Settled", 0, 8);
  g.fillRect(-150, -74, 300, 6);
  g.fillRect(-150, 72, 300, 6);
  g.font = `600 40px ${font}, sans-serif`;
  g.fillText("both agree", 0, 118);
  g.fillText("Evendoor", 0, -114);
  // Ink never covers evenly.
  g.globalCompositeOperation = "destination-out";
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    g.globalAlpha = rnd() * 0.8;
    g.beginPath();
    g.arc(rnd() * 512 - 256, rnd() * 512 - 256, rnd() * rnd() * 5, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

export async function loadDesk(picture, base, small, font) {
  const [sharp, soft, detail, shade, boxes] = await Promise.all([
    picture(small ? "desk-small.webp" : "desk.webp"), picture("desk-soft.webp"), picture("detail.webp"), picture("shade.webp", false),
    fetch(base + "boxes.json").then((r) => r.json()),
  ]);
  const stamp = drawStamp(font);
  const u = {
    sharp: { value: sharp }, soft: { value: soft }, detail: { value: detail }, shade: { value: shade }, stamp: { value: stamp },
    detailBox: { value: new THREE.Vector4(...boxes.detail) }, shadeBox: { value: new THREE.Vector4(...boxes.shade) },
    stampAt: { value: new THREE.Vector3(...STAMP) }, blur: { value: 0 }, dark: { value: 0 }, lift: { value: 0 }, ink: { value: 0 },
    slide: { value: new THREE.Vector2() }, focus: { value: new THREE.Vector2(CLAUSE[0] - 0.4, CLAUSE[1]) },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...PICTURE), new THREE.ShaderMaterial({ ...shader, uniforms: u, toneMapped: false }));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0d0907");
  const sun = new THREE.DirectionalLight("#ffb46a", 5.5);
  sun.position.set(-0.8, 0.62, 0.8);
  scene.add(mesh, sun);

  let path;
  let turns;
  let ending;
  let wide = true;
  let view;

  function resize(v) {
    view = v;
    wide = v.wide;
    const most = Math.min(v.back(PICTURE[0], 0) , v.back(0, PICTURE[1])) * 0.97; // never show past the picture's edge
    const w = (width) => Math.min(most, v.back(width, 0));
    // [part of the scene 0–1, camera x, y, distance]
    path = track(
      wide
        ? [[0, 1.2, -3.1, w(48)], [0.08, 1.4, -3.2, w(46.5)], [0.27, 1.3, 0, w(24)], [0.36, 1.6, -0.2, w(23)], [0.5, 2.4, -5.6, w(26)], [1, 2.4, -5.6, w(26)]]
        : [[0, 6.6, -3.4, most * 0.84], [0.08, 6.6, -3.5, most * 0.83], [0.27, 7, -2.2, w(12.5)], [0.36, 7, -2.4, w(12)], [0.5, 5, -7, w(15)], [1, 5, -7, w(15)]],
    );
    // The way back at the very end: from close on the key to the whole desk.
    ending = track(wide ? [[0, 4.5, -7.2, w(25)], [0.55, 3.2, -4.6, w(34)], [1, 1.2, -1.7, w(46)]] : [[0, 7, -9.5, w(15)], [0.55, 8, -10.5, w(16)], [1, 8.4, -11.4, w(19)]]);
    // The key in front of the camera: [part, tip x, spin y, roll z, right, up, size on screen]
    const s = wide ? 1 : 0;
    const a = (x, y) => (wide ? x : y);
    turns = track([
      [0.36, 0, 0, REST.turn, 0, 0, 1],
      [0.48, -0.55, 0.3, -0.42, 0.17 * s, a(0, 0.18), 1.15],
      [0.58, -0.5, 0.45, 0.1, 0.19 * s, a(0, 0.18), 1.3],
      [0.68, -0.25, 0.95, 0.42, 0.19 * s, a(0, 0.18), 1.45],
      [0.76, 0.45, 2.45, 0.62, 0.1 * s, a(0, 0.17), a(2.1, 1.5)],
      [0.84, 0.75, 3.35, 0.62, -0.02 * s, a(0.02, 0.16), a(2.9, 1.75)],
      [0.92, 0.42, 4.05, 0.3, 0.08 * s, a(0.02, 0.16), a(2.2, 1.6)],
      [1, 0.24, 4.3, 0.12, 0.12 * s, a(0.04, 0.16), 1.9],
    ]);
  }

  const e = new THREE.Euler();
  const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, REST.turn));
  const free = new THREE.Quaternion();
  const held = new THREE.Vector3();

  // end = 0…1 plays the return instead of the opening.
  function draw(t, sway, camera, key, end = null) {
    const back = end !== null;
    const [x, y, z] = back ? ending(end) : path(t);
    camera.position.set(x + sway[0] * z * 0.012, y - sway[1] * z * 0.012, z);
    camera.rotation.set(sway[1] * -0.004, sway[0] * -0.004, 0);
    const lift = back ? 1 - ease(end, 0.1, 0.5) : ease(t, 0.37, 0.5);
    const dark = back ? 1 - ease(end, 0, 0.34) : ease(t, 0.39, 0.5);
    u.blur.value = back ? 0.35 * lift : ease(t, 0.1, 0.27) * (1 - lift * 0.3);
    u.dark.value = dark;
    u.lift.value = lift;
    u.ink.value = back ? ease(end, 0.56, 0.59) : 0;
    u.slide.value.set(-SUN[0] * lift * 7, -SUN[1] * lift * 7);
    mesh.visible = dark < 1;

    const [tip, spin, roll, right, up, size] = turns(back ? 0.48 : t);
    const high = view.high(z);
    held.set(x + right * high * view.aspect, y + up * high, 6);
    key.group.position.lerpVectors(REST.at, held, lift);
    key.group.position.z += Math.sin(lift * Math.PI) * 3;
    free.setFromEuler(e.set(tip + sway[1] * 0.08, spin + sway[0] * 0.12, roll));
    key.group.quaternion.slerpQuaternions(rest, free, lift);
    const scale = (wide ? high / 12.5 : (high * view.aspect) / 9.6) * size;
    key.group.scale.setScalar(mix(REST.size, scale * 0.78, lift));
    key.light(dark, t * 5.2 + sway[0] * 0.25);
    sun.intensity = 5.5 * (1 - dark);
    return mix(1, 1.12, dark); // brightness of the live key
  }

  return {
    scene, resize, draw,
    dispose() {
      for (const x of [sharp, soft, detail, shade, stamp]) x.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
