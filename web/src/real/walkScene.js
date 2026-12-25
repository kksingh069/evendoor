// Puts the parts together: one camera, one key, one long shot.
//
//   const scene = await loadWalk(canvas, { base, font });
//   scene.resize(w, h, dpr);
//   scene.draw(u, [mouseX, mouseY]);   // u = screens scrolled, 0…LENGTH
//
// draw() always gives the same picture for the same u, so scrolling back plays it backwards.
import * as THREE from "three";
import { makeFinish } from "./light";
import { loadKey } from "./key";
import { loadDesk } from "./desk";
import { loadHome } from "./home";
import { DESK, DOOR, HOME, within } from "./story";

const FOV = 26;

export async function loadWalk(canvas, { base = "/real/", font = "sans-serif", onReady = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.autoClear = false;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 900);
  const finish = makeFinish();
  const loader = new THREE.TextureLoader();
  const picture = async (name, colour = true) => {
    const t = await loader.loadAsync(base + name);
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  // Phones get smaller pictures: quicker to load, and kinder to their memory.
  const small = Math.max(screen.width, screen.height) * Math.min(devicePixelRatio, 2) < 1900 || matchMedia("(pointer: coarse)").matches;
  const [key, desk] = await Promise.all([loadKey(renderer, picture, base), loadDesk(picture, base, small, font)]);

  let home = null;
  let dead = false;
  let view;
  let count = 0;

  // The rest arrives while the first scene is being looked at.
  loadHome(picture, small)
    .then(async (h) => {
      if (dead) return h.dispose();
      for (const t of h.textures) {
        renderer.initTexture(t);
        await new Promise((r) => setTimeout(r, 30)); // one at a time, so scrolling stays smooth
      }
      if (view) h.resize(view);
      home = h;
      onReady();
    })
    .catch((err) => console.error("The door and wall pictures could not load.", err));

  function resize(w, h, dpr = 1) {
    renderer.setPixelRatio(Math.min(dpr, small ? 1.75 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    finish.uniforms.aspect.value = w / h;
    const tan = Math.tan((FOV * Math.PI) / 360);
    view = {
      aspect: w / h,
      wide: w / h > 1.05,
      high: (z) => 2 * z * tan, // height seen at distance z
      back: (width, height) => (height ? height / (2 * tan) : width / (2 * tan * (w / h))), // distance needed to see this much
    };
    desk.resize(view);
    home?.resize(view);
  }

  const grip = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: 1 };
  const flip = new THREE.Quaternion();
  const still = [0, 0];

  function draw(u, sway = still) {
    if (!view) return;
    key.group.visible = true;
    let stage = desk;
    let bright;
    if (u >= HOME[0] + 0.6) bright = desk.draw(0.48, sway, camera, key, within(u, [HOME[0] + 0.6, HOME[1]]));
    else {
      // How the key is being held at the end of the desk part, seen from the camera.
      bright = desk.draw(Math.min(u, DOOR[0]) / DESK[1], u > DOOR[0] ? still : sway, camera, key);
      if (u > DOOR[0] && home) {
        camera.updateMatrixWorld();
        grip.position.copy(key.group.position);
        camera.worldToLocal(grip.position);
        grip.quaternion.copy(flip.copy(camera.quaternion).invert()).multiply(key.group.quaternion);
        grip.scale = key.group.scale.x;
        bright = home.draw(u, sway, camera, key, grip);
        stage = home;
      }
    }
    if (key.group.parent !== stage.scene) stage.scene.add(key.group);
    renderer.toneMappingExposure = bright;
    renderer.clear();
    renderer.render(stage.scene, camera);
    finish.uniforms.seed.value = (count = (count + 1) % 64) * 0.137;
    renderer.render(finish.scene, camera);
  }

  function dispose() {
    dead = true;
    for (const x of [key, desk, home, finish, renderer]) x?.dispose();
  }
  return { resize, draw, dispose };
}
