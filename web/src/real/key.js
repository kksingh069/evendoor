// The brass key. Real 3D, lit live, and the one thing that goes through the whole walk.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { studio } from "./light";

export async function loadKey(renderer, picture, base) {
  const [col, orm, nor, sky, model] = await Promise.all([
    picture("key-col.webp"), picture("key-orm.webp", false), picture("key-nor.webp", false),
    new HDRLoader().loadAsync(base + "window.hdr"),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + "key.glb"),
  ]);
  for (const t of [col, orm, nor]) t.flipY = false;

  const pmrem = new THREE.PMREMGenerator(renderer);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  const lamps = studio();
  const windowLight = pmrem.fromEquirectangular(sky).texture;
  const lampLight = pmrem.fromEquirectangular(lamps).texture;
  sky.dispose();
  lamps.dispose();
  pmrem.dispose();

  const brass = (more) => new THREE.MeshStandardMaterial({ map: col, roughnessMap: orm, aoMap: orm, normalMap: nor, metalness: 1, ...more });
  // The same key twice: once lit by the window, once by the lamps. Fading the second
  // over the first moves it smoothly from daylight into the dark.
  const day = brass({ envMap: windowLight, envMapIntensity: 1.15, roughness: 0.78, color: "#fff4cc" });
  const night = brass({ envMap: lampLight, roughness: 0.6, color: "#fff0b4", transparent: true, depthFunc: THREE.LessEqualDepth });
  // The packed file stores the shape small and puts its true size on the object.
  const part = model.scene.getObjectByProperty("isMesh", true);
  part.updateWorldMatrix(true, false);
  const dayKey = new THREE.Mesh(part.geometry, day);
  const nightKey = new THREE.Mesh(part.geometry, night);
  nightKey.renderOrder = 1;
  const group = new THREE.Group();
  for (const m of [dayKey, nightKey]) part.matrixWorld.decompose(m.position, m.quaternion, m.scale);
  group.add(dayKey, nightKey);

  return {
    group,
    // dark: 0 = window light, 1 = lamps. turn: how far the lamps have moved round.
    light(dark, turn, strength = 1) {
      night.opacity = dark;
      night.transparent = dark < 1;
      nightKey.visible = dark > 0;
      dayKey.visible = dark < 1;
      night.envMapIntensity = strength;
      night.envMapRotation.set(0.25 + turn * 0.115, turn, 0.3);
    },
    dispose() {
      for (const t of [col, orm, nor, windowLight, lampLight]) t.dispose();
      part.geometry.dispose();
      day.dispose();
      night.dispose();
    },
  };
}
