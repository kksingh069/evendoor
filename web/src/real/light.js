// Lamps for the key, and the film look laid over every finished frame.
import * as THREE from "three";
import { ease } from "./maths";

// Lamps for the dark part, painted into a small round-the-world picture.
export function studio() {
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

export function makeFinish() {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      ...finishShader, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { seed: { value: 0 }, aspect: { value: 1 } },
    }),
  );
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return { scene, uniforms: mesh.material.uniforms, dispose: () => mesh.material.dispose() };
}
