// The desk and the key: the first scene of the real-look walk.
//
// The desk is one large picture rendered in Blender (soft light and shadows need
// minutes per frame, so they are done once). The key is real 3D and is lit live, so
// it can turn under the lights as you scroll.
//
//   const scene = await loadKeyScene(canvas, "/real/");
//   scene.resize(w, h, dpr); scene.draw(t, [mouseX, mouseY]);   // t = 0…1
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { makeCurve, clamp, mix, ease } from "../scene/timeline.js";

// Sizes are in centimetres and match the Blender file (art/desk.py).
const PICTURE = [54, 40.5];
const REST = { at: [5.23887, -8.03938, 0.78], turn: -0.5934, size: 1.38 };
const SUN = [-0.62, 0.48]; // which way the sun comes from, across the desk
const CLAUSE = [7.6, 1.2]; // where "security deposit of Rs 50,000" is written
const FOV = 26;
const V = (...a) => new THREE.Vector3(...a);

// Lamps for the dark part, painted into a small round-the-world picture.
function studio() {
  const w = 512;
  const h = 256;
  const d = new Float32Array(w * h * 4);
  // [across 0–1, up 0–1, half width, half height, softness, r, g, b]
  const lamps = [
    [0.2, 0.62, 0.03, 0.3, 0.012, 12, 8.6, 5.2],
    [0.47, 0.8, 0.1, 0.03, 0.02, 7, 5.2, 3.4],
    [0.71, 0.55, 0.012, 0.34, 0.008, 12, 11, 10],
    [0.9, 0.36, 0.06, 0.1, 0.06, 0.5, 0.65, 1],
    [0.36, 0.3, 0.09, 0.06, 0.08, 0.5, 0.3, 0.16],
  ];
  const soft = (x, half, s) => 1 - ease(Math.abs(x), half, half + s);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const u = x / w;
      const v = y / h;
      let [r, g, b] = [0.012, 0.009, 0.007];
      for (const [lu, lv, hw, hh, s, lr, lg, lb] of lamps) {
        let du = u - lu;
        du -= Math.round(du);
        const k = soft(du, hw, s) * soft(v - lv, hh, s);
        r += lr * k;
        g += lg * k;
        b += lb * k;
      }
      d.set([r, g, b, 1], i);
    }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.wrapS = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const deskShader = {
  vertexShader: `varying vec2 vUv; varying vec2 vAt; void main(){ vUv=uv; vAt=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    varying vec2 vUv; varying vec2 vAt;
    uniform sampler2D sharp, soft, detail, shade; uniform vec4 detailBox, shadeBox;
    uniform float blur, dark, lift; uniform vec2 slide, focus;
    vec2 inside(vec4 b, vec2 p){ return (p-b.xy)/(b.zw-b.xy); }
    float edge(vec2 q, float s){ vec2 a=smoothstep(vec2(0.),vec2(s),q)*smoothstep(vec2(0.),vec2(s),1.-q); return a.x*a.y; }
    void main(){
      vec3 c=texture2D(sharp,vUv).rgb;
      vec2 q=inside(detailBox,vAt); float k=edge(q,.12); if(k>0.) c=mix(c,texture2D(detail,q).rgb,k);
      // Things away from the point of focus go soft, like a lens held close.
      float far=clamp(blur*smoothstep(3.,15.,distance(vAt,focus))+dark*1.4,0.,1.);
      c=mix(c,texture2D(soft,vUv).rgb,far);
      vec2 s=inside(shadeBox,vAt-slide); float e=edge(s,.04);
      if(e>0.) c*=mix(vec3(1.),texture2D(shade,s,lift*6.).rgb,e*(1.-smoothstep(.25,1.,lift)));
      c*=1.-dark; gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
};

// Last touch on the finished frame: dark corners and film grain.
const finishShader = {
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `
    varying vec2 vUv; uniform float seed, aspect;
    float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
    void main(){
      vec2 q=(vUv-.5)*vec2(min(aspect,1.3),1.); float v=smoothstep(.38,.95,length(q))*.55;
      float g=(h(gl_FragCoord.xy*.0031+seed)-.5)*.05;
      // Colour is already multiplied by its alpha: grain adds a little light or takes a little away.
      gl_FragColor=vec4(vec3(max(g,0.)*.5),v+(1.-v)*max(-g,0.));
    }`,
};

export async function loadKeyScene(canvas, base = "/real/") {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.autoClear = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0d0907");
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400);

  const pictures = new THREE.TextureLoader();
  const picture = async (name, colour = true) => {
    const t = await pictures.loadAsync(base + name);
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const small = Math.max(screen.width, screen.height) * Math.min(devicePixelRatio, 2) < 1900;
  const [sharp, soft, detail, shade, col, orm, nor, sky, model, boxes] = await Promise.all([
    picture(small ? "desk-small.webp" : "desk.webp"), picture("desk-soft.webp"), picture("detail.webp"), picture("shade.webp", false),
    picture("key-col.webp"), picture("key-orm.webp", false), picture("key-nor.webp", false),
    new HDRLoader().loadAsync(base + "window.hdr"), new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + "key.glb"),
    fetch(base + "boxes.json").then((r) => r.json()),
  ]);
  for (const t of [col, orm, nor]) t.flipY = false;

  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(...PICTURE),
    new THREE.ShaderMaterial({
      ...deskShader, toneMapped: false,
      uniforms: {
        sharp: { value: sharp }, soft: { value: soft }, detail: { value: detail }, shade: { value: shade },
        detailBox: { value: new THREE.Vector4(...boxes.detail) }, shadeBox: { value: new THREE.Vector4(...boxes.shade) },
        blur: { value: 0 }, dark: { value: 0 }, lift: { value: 0 }, slide: { value: new THREE.Vector2() }, focus: { value: new THREE.Vector2() },
      },
    }),
  );
  scene.add(desk);

  const pmrem = new THREE.PMREMGenerator(renderer);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  const lampMap = studio();
  const windowLight = pmrem.fromEquirectangular(sky).texture;
  const studioLight = pmrem.fromEquirectangular(lampMap).texture;
  sky.dispose();
  lampMap.dispose();
  pmrem.dispose();

  // The same key twice: once lit by the window, once by the lamps. Fading the second
  // over the first moves it smoothly from the desk into the dark.
  const part = model.scene.getObjectByProperty("isMesh", true);
  // The packed file stores the shape small and puts its true size on the object.
  const geometry = part.geometry;
  part.updateWorldMatrix(true, false);
  const brass = (envMap, more) =>
    new THREE.MeshStandardMaterial({
      map: col, roughnessMap: orm, aoMap: orm, normalMap: nor, metalness: 1, roughness: 1, envMap, aoMapIntensity: 1, ...more,
    });
  const day = brass(windowLight, { envMapIntensity: 1.15, roughness: 0.78, color: "#fff4cc" });
  const night = brass(studioLight, { envMapIntensity: 1, roughness: 0.6, color: "#fff0b4", transparent: true, depthFunc: THREE.LessEqualDepth });
  const key = new THREE.Group();
  const dayKey = new THREE.Mesh(geometry, day);
  const nightKey = new THREE.Mesh(geometry, night);
  nightKey.renderOrder = 1;
  for (const m of [dayKey, nightKey]) part.matrixWorld.decompose(m.position, m.quaternion, m.scale);
  key.add(dayKey, nightKey);
  key.scale.setScalar(REST.size);
  scene.add(key);
  const sun = new THREE.DirectionalLight("#ffb46a", 5.5);
  sun.position.set(-0.8, 0.62, 0.8);
  scene.add(sun);

  const finish = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ ...finishShader, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { seed: { value: 0 }, aspect: { value: 1 } } }),
  );
  finish.frustumCulled = false;
  const last = new THREE.Scene();
  last.add(finish);

  let path;
  let turns;
  let wide = true;

  function resize(w, h, dpr = 1) {
    renderer.setPixelRatio(Math.min(dpr, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    finish.material.uniforms.aspect.value = w / h;
    wide = w / h > 1.05;
    const tan = Math.tan((FOV * Math.PI) / 360);
    const back = (width, height) => Math.max(width / (2 * tan * camera.aspect), height / (2 * tan));
    // Never show past the edge of the picture.
    const most = Math.min(PICTURE[0] / (2 * tan * camera.aspect), PICTURE[1] / (2 * tan)) * 0.97;
    // [scroll, camera x, y, distance]
    const stops = wide
      ? [
          [0, 1.2, -3.1, Math.min(most, back(48, 0))],
          [0.08, 1.4, -3.2, Math.min(most, back(46.5, 0))],
          [0.27, 1.3, CLAUSE[1] - 1.2, Math.min(most, back(24, 0))],
          [0.36, 1.6, CLAUSE[1] - 1.4, Math.min(most, back(23, 0))],
          [0.5, 2.4, -5.6, Math.min(most, back(26, 0))],
          [1, 2.4, -5.6, Math.min(most, back(26, 0))],
        ]
      : [
          [0, 6.6, -3.4, most * 0.84],
          [0.08, 6.6, -3.5, most * 0.83],
          [0.27, CLAUSE[0] - 0.6, CLAUSE[1] - 3.4, Math.min(most, back(12.5, 0))],
          [0.36, CLAUSE[0] - 0.6, CLAUSE[1] - 3.6, Math.min(most, back(12, 0))],
          [0.5, 5, -7, Math.min(most, back(15, 0))],
          [1, 5, -7, Math.min(most, back(15, 0))],
        ];
    path = [1, 2, 3].map((i) => makeCurve(stops.map((s) => s[0]), stops.map((s) => s[i])));
    // The key in front of the camera: [scroll, tip x, spin y, roll z, right, up, size on screen]
    const side = wide ? 1 : 0;
    const poses = [
      [0.36, 0, 0, REST.turn, 0, 0, 1],
      [0.48, -0.55, 0.3, -0.42, 0.17 * side, wide ? 0 : 0.18, 1.15],
      [0.58, -0.5, 0.45, 0.1, 0.19 * side, wide ? 0 : 0.18, 1.3],
      [0.68, -0.25, 0.95, 0.42, 0.19 * side, wide ? 0 : 0.18, 1.45],
      [0.76, 0.45, 2.45, 0.62, 0.1 * side, wide ? 0 : 0.17, wide ? 2.1 : 1.5],
      [0.84, 0.75, 3.35, 0.62, -0.02 * side, wide ? 0.02 : 0.16, wide ? 2.9 : 1.75],
      [0.92, 0.42, 4.05, 0.3, 0.08 * side, wide ? 0.02 : 0.16, wide ? 2.2 : 1.6],
      [1, 0.24, 4.3, 0.12, 0.12 * side, wide ? 0.04 : 0.16, 1.9],
    ];
    turns = [1, 2, 3, 4, 5, 6].map((i) => makeCurve(poses.map((p) => p[0]), poses.map((p) => p[i])));
  }

  const e = new THREE.Euler();
  const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, REST.turn));
  const free = new THREE.Quaternion();
  const home = V(...REST.at);
  const held = V();
  let count = 0;

  function draw(t, sway = [0, 0]) {
    if (!path) return;
    t = clamp(t);
    const [x, y, z] = path.map((c) => c(t));
    const close = ease(t, 0.1, 0.27);
    camera.position.set(x + sway[0] * z * 0.012, y - sway[1] * z * 0.012, z);
    camera.rotation.set(sway[1] * -0.004, sway[0] * -0.004, 0);

    const lift = ease(t, 0.37, 0.5);
    const dark = ease(t, 0.39, 0.5);
    const u = desk.material.uniforms;
    u.blur.value = close * (1 - lift * 0.3);
    u.dark.value = dark;
    u.lift.value = lift;
    u.slide.value.set(-SUN[0] * lift * 7, -SUN[1] * lift * 7);
    u.focus.value.set(CLAUSE[0] - 0.4, CLAUSE[1]);
    desk.visible = dark < 1;

    const [tip, spin, roll, right, up, size] = turns.map((c) => c(t));
    const high = 2 * z * Math.tan((FOV * Math.PI) / 360);
    held.set(x + right * high * camera.aspect, y + up * high, 6);
    key.position.lerpVectors(home, held, lift);
    key.position.z += Math.sin(lift * Math.PI) * 3;
    free.setFromEuler(e.set(tip + sway[1] * 0.08, spin + sway[0] * 0.12, roll));
    key.quaternion.slerpQuaternions(rest, free, lift);
    const scale = (wide ? high / 12.5 : (high * camera.aspect) / 9.6) * size;
    key.scale.setScalar(mix(REST.size, scale * 0.78, lift));

    night.opacity = dark;
    nightKey.visible = dark > 0;
    dayKey.visible = dark < 1;
    night.transparent = dark < 1;
    sun.intensity = 5.5 * (1 - dark);
    // The lamps slide round as you scroll, so the light runs along the metal.
    night.envMapRotation.set(0.25 + t * 0.6, t * 5.2 + sway[0] * 0.25, 0.3);

    renderer.toneMappingExposure = mix(1.0, 1.12, dark);
    renderer.clear();
    renderer.render(scene, camera);
    finish.material.uniforms.seed.value = (count = (count + 1) % 64) * 0.137;
    renderer.render(last, camera);
  }

  function dispose() {
    for (const t of [sharp, soft, detail, shade, col, orm, nor, windowLight, studioLight]) t.dispose();
    geometry.dispose();
    for (const m of [desk.material, day, night, finish.material]) m.dispose();
    renderer.dispose();
  }
  return { resize, draw, dispose };
}
