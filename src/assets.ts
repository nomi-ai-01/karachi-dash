import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface Kit {
  parts: Record<string, THREE.Object3D>;
  houses: THREE.Object3D[];
}
export const PASS_STYLES = ['city', 'subway', 'bullet'];
export const LOCOS = ['locomotive-a', 'locomotive-b', 'locomotive-c', 'diesel-a', 'diesel-b', 'diesel-c'];
export const CARS = ['box', 'container-red', 'container-green', 'container-blue', 'tank', 'coal', 'wood', 'lumber', 'dirt', 'flatbed-wood'];
const HOUSES = 'abcdefghijklmnopqrstu'.split('').map((c) => `building-type-${c}`);
const KIT_PARTS = [
  ...PASS_STYLES.flatMap((k) => ['a', 'b', 'c'].map((x) => `train-electric-${k}-${x}`)),
  ...LOCOS.map((n) => `train-${n}`),
  ...CARS.map((n) => `train-carriage-${n}`),
  ...HOUSES,
];

/** Light Kenney models (1 mesh each, ~1000 triangles). Returns undefined if anything fails -> old models are used. */
async function loadKit(gl: GLTFLoader): Promise<Kit | undefined> {
  try {
    const parts: Record<string, THREE.Object3D> = {};
    await Promise.all(
      KIT_PARTS.map(async (n) => {
        const g = await gl.loadAsync(`models/kit/${n}.glb`);
        parts[n] = g.scene;
      }),
    );
    return { parts, houses: HOUSES.map((n) => parts[n]) };
  } catch (e) {
    console.warn('[Assets] kit models failed, using old models', e);
    return undefined;
  }
}


// ------------------------------------------------------------------ extra models

const EXTRA_NAMES = [
  // buildings
  'city-red', 'city-green', 'city-brown', 'city-pizza', 'city-redcorner', 'big-building', 'kay-building', 'small-shop', 'station-hall',
  // roadside props + parked vehicles
  'bus', 'van', 'car', 'suv', 'tree', 'dumpster', 'bench', 'hydrant', 'cone', 'fencepiece', 'busstop',
  // trains
  'high-speed-front', 'railway-coach',
  ...['electric-double-a', 'electric-double-b', 'electric-double-c', 'electric-square-a', 'electric-square-b', 'electric-square-c',
    'tram-classic', 'tram-modern', 'tram-round', 'diesel-box-a', 'diesel-box-b', 'diesel-box-c', 'locomotive-passenger-a',
    'locomotive-passenger-b', 'carriage-tank-large', 'carriage-flatbed'].map((n) => `train-${n}`),
];

/** Standard PBR materials are slow on phones: swap them for cheap Lambert ones (colour + texture are kept). */
function lite(root: THREE.Object3D) {
  const cache = new Map<THREE.Material, THREE.Material>();
  const conv = (mt: THREE.Material): THREE.Material => {
    let c = cache.get(mt);
    if (!c) {
      const s = mt as THREE.MeshStandardMaterial;
      c = new THREE.MeshLambertMaterial({
        map: s.map ?? null,
        color: s.color ? s.color.clone() : new THREE.Color(0xffffff),
        transparent: s.transparent,
        opacity: s.opacity,
        alphaTest: s.alphaTest,
        vertexColors: !!s.vertexColors,
        side: s.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide,
      });
      cache.set(mt, c);
    }
    return c;
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material);
  });
}

/** All extra models live in ONE file (public/models/extra.glb), each as a named node. */
async function loadExtra(gl: GLTFLoader): Promise<Record<string, THREE.Object3D>> {
  const out: Record<string, THREE.Object3D> = {};
  try {
    const g = await gl.loadAsync('models/extra.glb');
    for (const n of EXTRA_NAMES) {
      const o = g.scene.getObjectByName(n);
      if (!o) {
        console.warn('[Assets] extra model missing:', n);
        continue;
      }
      o.removeFromParent();
      lite(o);
      out[n] = o;
    }
  } catch (e) {
    console.warn('[Assets] extra.glb failed to load, the game uses the basic models', e);
  }
  return out;
}

export interface UnitModel {
  /** origin = bottom centre, height = 1, optionally yawed by rotY */
  obj: THREE.Group;
  /** size of that unit-height model (x = width, y = 1, z = depth) */
  size: THREE.Vector3;
  /** size of the original model (after rotY) */
  raw: THREE.Vector3;
}

/** Normalises any model (they come in wildly different units): bottom-centre origin, height 1. */
export function unitModel(src: THREE.Object3D, rotY = 0): UnitModel {
  const outer = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.rotation.y = rotY;
  pivot.add(src.clone(true));
  outer.add(pivot);
  outer.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(outer);
  const raw = b.getSize(new THREE.Vector3());
  const k = 1 / Math.max(1e-4, raw.y);
  outer.position.set(-((b.min.x + b.max.x) / 2) * k, -b.min.y * k, -((b.min.z + b.max.z) / 2) * k);
  outer.scale.setScalar(k);
  const base = new THREE.Group();
  base.add(outer);
  return { obj: base, size: raw.clone().multiplyScalar(k), raw };
}

export interface Assets {
  kit?: Kit;
  /** extra models: City Pack buildings/props, extra Kenney trains, high-speed front, railway coach... (public/models/extra) */
  extra: Record<string, THREE.Object3D>;
  sideGreen: THREE.Texture;
  sideRed: THREE.Texture;
  front: THREE.Texture;
  container: THREE.Texture;
  building: THREE.Texture;
  gravel: THREE.Texture;
  sleeper: THREE.Texture;
  sign: THREE.Texture;
  boy: THREE.Texture;
  coin: THREE.Texture;
  stripe: THREE.Texture;
  trainModel?: THREE.Group; // one train carriage (public/tex/train.glb)
  buildingModel?: THREE.Group; // roadside building (public/tex/building.glb)
}

const FILES: Record<string, string> = {
  sideGreen: 'tex/train_green_side.jpg',
  sideRed: 'tex/train_red_side.jpg',
  front: 'tex/train_front.png',
  container: 'tex/container.jpg',
  building: 'tex/building.jpg',
  gravel: 'tex/gravel.jpg',
  sleeper: 'tex/sleeper.jpg',
  sign: 'tex/sign_karachi.png',
  boy: 'models/boy/boy_tex.png',
};

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Gold coin face with a star (like the reference screenshot) */
function makeCoin() {
  return canvasTex(256, 256, (c) => {
    const g = c.createRadialGradient(110, 100, 20, 128, 128, 128);
    g.addColorStop(0, '#fff3a0');
    g.addColorStop(0.6, '#ffc61a');
    g.addColorStop(1, '#d68a00');
    c.fillStyle = g;
    c.beginPath();
    c.arc(128, 128, 126, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#b86e00';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(128, 128, 104, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#ffe35a';
    c.strokeStyle = '#c07800';
    c.lineWidth = 6;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 74 : 32;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = 128 + Math.cos(a) * r;
      const y = 132 + Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
    c.stroke();
  });
}

/** Red/white warning stripes for barriers */
function makeStripe() {
  return canvasTex(256, 64, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#d62828';
    for (let i = -2; i < 10; i++) {
      c.beginPath();
      c.moveTo(i * 32, 0);
      c.lineTo(i * 32 + 16, 0);
      c.lineTo(i * 32 + 16 + 32, 64);
      c.lineTo(i * 32 + 32, 64);
      c.closePath();
      c.fill();
    }
    c.strokeStyle = '#222';
    c.lineWidth = 6;
    c.strokeRect(0, 0, 256, 64);
  });
}

export async function loadAssets(onProgress: (p: number) => void): Promise<Assets> {
  const loader = new THREE.TextureLoader();
  const keys = Object.keys(FILES);
  let done = 0;
  const loaded: Record<string, THREE.Texture> = {};
  await Promise.all(
    keys.map(async (k) => {
      let t: THREE.Texture;
      try {
        t = await loader.loadAsync(FILES[k]);
      } catch (err) {
        console.warn('[Assets] texture failed, using placeholder:', FILES[k], err);
        t = canvasTex(8, 8, (c) => {
          c.fillStyle = '#8a8a8a';
          c.fillRect(0, 0, 8, 8);
        });
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      loaded[k] = t;
      done++;
      onProgress(done / keys.length);
    }),
  );
  // 3D models (optional: the game falls back to the old textured boxes)
  const gl = new GLTFLoader();
  const kit = await loadKit(gl);
  const extra = await loadExtra(gl);
  const skip = { status: 'rejected', reason: 'using kit models' } as PromiseRejectedResult;
  const [tm, bm] = kit
    ? [skip, skip]
    : await Promise.allSettled([gl.loadAsync('tex/train.glb'), gl.loadAsync('tex/building.glb')]);
  const prep = (r: PromiseSettledResult<{ scene: THREE.Group }>, name: string) => {
    if (r.status !== 'fulfilled') {
      console.warn('[Assets] model failed:', name, r.reason);
      return undefined;
    }
    r.value.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mt of mats as THREE.MeshStandardMaterial[]) if (mt.map) mt.map.anisotropy = 8;
    });
    return r.value.scene;
  };
  return {
    kit,
    extra,
    trainModel: prep(tm, 'train'),
    buildingModel: prep(bm, 'building'),
    sideGreen: loaded.sideGreen,
    sideRed: loaded.sideRed,
    front: loaded.front,
    container: loaded.container,
    building: loaded.building,
    gravel: loaded.gravel,
    sleeper: loaded.sleeper,
    sign: loaded.sign,
    boy: loaded.boy,
    coin: makeCoin(),
    stripe: makeStripe(),
  };
}
