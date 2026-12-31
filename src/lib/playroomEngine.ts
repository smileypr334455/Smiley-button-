import * as THREE from 'three';
import {GLTFLoader, type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {clone as cloneSkeleton} from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {Expression, SfxType} from '../types';
import {buildSmileyCharacter, type SmileyRig} from './smiley3d';

export type PlayerAvatarKind = 'boy' | 'girl';

export type ItemKind =
  | 'sword'
  | 'golden_sword'
  | 'bow'
  | 'golden_bow'
  | 'shield'
  | 'axe';

export type BuddyMode = 'follow' | 'stay' | 'fetch' | 'roam';

export interface PlayroomSnapshot {
  loadProgress: number; // 0..100
  isReady: boolean;
  loadError: string | null;
  zone: string;
  buddyMode: BuddyMode;
  playerAvatar: PlayerAvatarKind;
  playerHolding: string | null;
  playerHoldingKind: ItemKind | null;
  buddyHolding: string | null;
  buddyHoldingKind: ItemKind | null;
  nearbyItem: string | null;
  nearbyAnimal: string | null;
  buddyDistance: number;
  itemsFound: number;
  relicsCollected: number;
  relicsTotal: number;
  questLevel: number;
  nearestRelicDist: number | null;
  nearestRelicDir: string | null;
  cratesBroken: number;
  statusLine: string;
  totalEntities: number;
}

export interface WorldContext {
  zone: string;
  buddyMode: BuddyMode;
  playerAvatar: PlayerAvatarKind;
  playerHolding: string | null;
  buddyHolding: string | null;
  nearbyItem: string | null;
  nearbyAnimal: string | null;
  buddyDistanceMeters: number;
  groundItemsNearby: string[];
  recentEvent: string | null;
  buddyRefusedNote: string | null;
  questProgress?: string;
}

export interface PlayroomOptions {
  container: HTMLDivElement;
  buddyName: string;
  buddyColor: string;
  equippedHat: string;
  themeId: string;
  playerAvatar: PlayerAvatarKind;
  sfxEnabled: boolean;
  onSnapshot: (snap: PlayroomSnapshot) => void;
  onReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  onCoins?: (amount: number, reason: string) => void;
}

interface ItemDef {
  kind: ItemKind;
  label: string;
  url: string;
  targetSize: number; // max dimension when held/on ground
  isBow: boolean;
  isMelee: boolean;
  isShield: boolean;
  gripRot: [number, number, number];
  gripOffset: [number, number, number];
}

const ITEM_DEFS: Record<ItemKind, ItemDef> = {
  sword: {
    kind: 'sword',
    label: 'Iron Sword',
    url: '/models/items/Sword.glb',
    targetSize: 1.55,
    isBow: false,
    isMelee: true,
    isShield: false,
    gripRot: [Math.PI * 0.42, 0, Math.PI * 0.08],
    gripOffset: [0, 0.35, 0.1],
  },
  golden_sword: {
    kind: 'golden_sword',
    label: 'Golden Sword',
    url: '/models/items/Sword_Golden.glb',
    targetSize: 1.7,
    isBow: false,
    isMelee: true,
    isShield: false,
    gripRot: [Math.PI * 0.42, 0, Math.PI * 0.08],
    gripOffset: [0, 0.38, 0.1],
  },
  bow: {
    kind: 'bow',
    label: 'Wooden Bow',
    url: '/models/items/Bow_Wooden.glb',
    targetSize: 1.35,
    isBow: true,
    isMelee: false,
    isShield: false,
    gripRot: [0, Math.PI * 0.5, Math.PI * 0.5],
    gripOffset: [0.05, 0.05, 0.18],
  },
  golden_bow: {
    kind: 'golden_bow',
    label: 'Golden Bow',
    url: '/models/items/Bow_Golden.glb',
    targetSize: 1.4,
    isBow: true,
    isMelee: false,
    isShield: false,
    gripRot: [0, Math.PI * 0.5, Math.PI * 0.5],
    gripOffset: [0.05, 0.05, 0.18],
  },
  shield: {
    kind: 'shield',
    label: 'Round Shield',
    url: '/models/items/Shield_Round.glb',
    targetSize: 1.05,
    isBow: false,
    isMelee: false,
    isShield: true,
    gripRot: [0, Math.PI * 0.5, 0],
    gripOffset: [0.08, 0, 0.12],
  },
  axe: {
    kind: 'axe',
    label: 'Forest Axe',
    url: '/models/items/Axe.glb',
    targetSize: 1.35,
    isBow: false,
    isMelee: true,
    isShield: false,
    gripRot: [Math.PI * 0.45, 0, 0],
    gripOffset: [0, 0.25, 0.1],
  },
};

const ASSET_URLS = {
  trees: [
    '/models/nature/CommonTree_1.glb',
    '/models/nature/CommonTree_3.glb',
    '/models/nature/PineTree_1.glb',
    '/models/nature/PineTree_3.glb',
    '/models/nature/BirchTree_2.glb',
  ],
  bushes: [
    '/models/nature/Bush_1.glb',
    '/models/nature/BushBerries_1.glb',
  ],
  rocks: [
    '/models/nature/Rock_1.glb',
    '/models/nature/Rock_Moss_2.glb',
    '/models/nature/Rock_Moss_4.glb',
  ],
  stump: '/models/nature/TreeStump_Moss.glb',
  log: '/models/nature/WoodLog_Moss.glb',
  flowers: '/models/nature/Flowers.glb',
  grass: '/models/nature/Grass.glb',
  tent: '/models/camp/Tent.glb',
  bonfire: '/models/camp/Bonfire_Fire.glb',
  torch: '/models/camp/WoodenTorch_Fire.glb',
  arrow: '/models/items/Arrow.glb',
  entities: [
    {id: 'deer', label: 'Deer', url: '/models/entities/Deer.glb', height: 2.15, speed: 3.0, runSpeed: 8.2},
    {id: 'stag', label: 'Stag', url: '/models/entities/Stag.glb', height: 2.45, speed: 2.8, runSpeed: 8.6},
    {id: 'fox', label: 'Fox', url: '/models/entities/Fox.glb', height: 1.05, speed: 3.6, runSpeed: 9.2},
    {id: 'wolf', label: 'Wolf', url: '/models/entities/Wolf.glb', height: 1.35, speed: 3.5, runSpeed: 9.0},
    {id: 'frog', label: 'Frog', url: '/models/entities/Frog.glb', height: 0.55, speed: 1.9, runSpeed: 4.5},
  ],
} as const;

const WORLD_SIZE = 240;
const PLAY_RADIUS = 82;
const CAMP_CLEAR_RADIUS = 12;

// Module-level reusable math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _xAxis = new THREE.Vector3(1, 0, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _qRootInv = new THREE.Quaternion();
const _qParentChar = new THREE.Quaternion();
const _qParentDelta = new THREE.Quaternion();
const _qTargetChar = new THREE.Quaternion();
const _eulPose = new THREE.Euler(0, 0, 0, 'YXZ');

interface QuestRelic {
  id: string;
  mesh: THREE.Group;
  star: THREE.Mesh;
  ring: THREE.Mesh;
  x: number;
  z: number;
  baseY: number;
  phase: number;
}

interface LootCrate {
  id: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  y: number;
}

function getCompassDir(dx: number, dz: number): string {
  const angle = Math.atan2(dx, -dz); // 0 = N (-Z), PI/2 = E (+X)
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(angle / (Math.PI / 4));
  return dirs[((idx % 8) + 8) % 8];
}

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Keep camp clearing nearly flat for crisp tent/bonfire/logs seating
  const flatMask = THREE.MathUtils.smoothstep(r, 7, 22);
  const gentle =
    Math.sin(x * 0.045) * Math.cos(z * 0.041) * 2.1 +
    Math.sin((x + z) * 0.025) * 1.45 +
    Math.cos(x * 0.09 - z * 0.07) * 0.55;
  // Natural rising wooded hills beyond playable boundary so horizon never looks cut off
  const rimStart = PLAY_RADIUS - 8;
  const rim =
    r > rimStart ? Math.pow((r - rimStart) / 28, 1.85) * 14 : 0;
  return gentle * flatMask + rim;
}

function getZoneName(x: number, z: number): string {
  const r = Math.hypot(x, z);
  if (r < 14) return 'Campsite Clearing';
  if (r > PLAY_RADIUS - 16) return 'Deep Forest Edge';
  if (z < -26 && Math.abs(x) < 28) return 'North Boulder Glade';
  if (x > 26 && z < 16) return 'Birch Hollow';
  if (x < -26) return 'Whispering Pine Ridge';
  if (z > 28) return 'South Meadow Trail';
  return 'Sunlit Woods';
}

function isOnTrail(x: number, z: number): boolean {
  const r = Math.hypot(x, z);
  if (r < 10.5) return true;
  // North-South and East-West gently curving trails
  const nsOffset = Math.sin(z * 0.065) * 6;
  const ewOffset = Math.sin(x * 0.06) * 5;
  if (Math.abs(x - nsOffset) < 3.6 && Math.abs(z) < PLAY_RADIUS - 6) return true;
  if (Math.abs(z - ewOffset) < 3.4 && Math.abs(x) < PLAY_RADIUS - 6) return true;
  return false;
}

function createForestGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich sunlit moss/meadow base
    ctx.fillStyle = '#4F8B3E';
    ctx.fillRect(0, 0, size, size);

    const rand = createSeededRandom(4242);
    // Soft dappled grass/moss patches
    for (let i = 0; i < 650; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 12 + rand() * 58;
      const pick = rand();
      ctx.fillStyle =
        pick < 0.35
          ? 'rgba(104, 158, 66, 0.24)'
          : pick < 0.7
            ? 'rgba(60, 114, 48, 0.22)'
            : 'rgba(130, 174, 72, 0.16)';
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Paint camp clearing dirt + winding trails in matching UV space
    const toPx = (worldCoord: number) => ((worldCoord + WORLD_SIZE / 2) / WORLD_SIZE) * size;
    const scalePx = (worldLen: number) => (worldLen / WORLD_SIZE) * size;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawTrail = (points: Array<[number, number]>, width: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = scalePx(width);
      ctx.beginPath();
      points.forEach(([wx, wz], idx) => {
        if (idx === 0) ctx.moveTo(toPx(wx), toPx(wz));
        else ctx.lineTo(toPx(wx), toPx(wz));
      });
      ctx.stroke();
    };

    const nsPts: Array<[number, number]> = [];
    const ewPts: Array<[number, number]> = [];
    for (let t = -PLAY_RADIUS + 8; t <= PLAY_RADIUS - 8; t += 4) {
      nsPts.push([Math.sin(t * 0.065) * 6, t]);
      ewPts.push([t, Math.sin(t * 0.06) * 5]);
    }
    // Soft grassy border along trails
    drawTrail(nsPts, 8.8, 'rgba(132, 146, 78, 0.55)');
    drawTrail(ewPts, 8.5, 'rgba(132, 146, 78, 0.55)');
    // Warm dirt path core
    drawTrail(nsPts, 5.2, 'rgba(166, 134, 92, 0.85)');
    drawTrail(ewPts, 4.9, 'rgba(166, 134, 92, 0.85)');

    // Camp clearing circle
    const grad = ctx.createRadialGradient(
      toPx(0),
      toPx(0),
      scalePx(1.5),
      toPx(0),
      toPx(0),
      scalePx(12.5),
    );
    grad.addColorStop(0, 'rgba(168, 133, 88, 0.92)');
    grad.addColorStop(0.58, 'rgba(148, 134, 86, 0.72)');
    grad.addColorStop(1, 'rgba(92, 138, 62, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(toPx(0), toPx(0), scalePx(12.5), 0, Math.PI * 2);
    ctx.fill();

    // Subtle fine soil/grass grain
    for (let i = 0; i < 3500; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255,255,220,0.06)' : 'rgba(20,40,18,0.08)';
      ctx.fillRect(gx, gy, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  return tex;
}

function createSkyDome(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#3C88D8');
    g.addColorStop(0.4, '#7EC3F2');
    g.addColorStop(0.55, '#C9E6F7');
    g.addColorStop(0.64, '#E8F0DA');
    g.addColorStop(1, '#7CA16D');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.SphereGeometry(210, 24, 16);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(geo, mat);
}

/** Normalize a GLB root into a wrapper group with bottom-center at (0,0,0) scaled to targetHeight */
function normalizeStaticModel(
  source: THREE.Object3D,
  targetSize: number,
  mode: 'height' | 'max' = 'height',
  castShadow = true,
): THREE.Group {
  const wrapper = new THREE.Group();
  const inner = source.clone(true);
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const dim =
    mode === 'height'
      ? Math.max(0.001, size.y)
      : Math.max(0.001, size.x, size.y, size.z);
  const scale = targetSize / dim;
  inner.scale.multiplyScalar(scale);
  inner.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale,
  );
  inner.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = castShadow;
      m.receiveShadow = true;
    }
  });
  wrapper.add(inner);
  return wrapper;
}

/** Prepare a clean weapon clone centered around its grip/handle for equipping in hand */
function createHeldItemMesh(source: THREE.Object3D, def: ItemDef): THREE.Group {
  const holder = new THREE.Group();
  const inner = source.clone(true);
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(0.001, size.x, size.y, size.z);
  const scale = def.targetSize / maxDim;
  inner.scale.multiplyScalar(scale);
  inner.position.set(
    -center.x * scale,
    -center.y * scale,
    -center.z * scale,
  );
  inner.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = false;
    }
  });
  inner.rotation.set(def.gripRot[0], def.gripRot[1], def.gripRot[2]);
  inner.position.x += def.gripOffset[0];
  inner.position.y += def.gripOffset[1];
  inner.position.z += def.gripOffset[2];
  holder.add(inner);
  return holder;
}

function buildHatMesh(hatId: string): THREE.Group {
  const g = new THREE.Group();
  if (hatId === 'party') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.92, 18),
      new THREE.MeshStandardMaterial({color: '#FF5D9E', roughness: 0.45}),
    );
    cone.position.y = 0.46;
    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshStandardMaterial({color: '#FFD84D', roughness: 0.35}),
    );
    pom.position.y = 0.94;
    g.add(cone, pom);
  } else if (hatId === 'crown') {
    const mat = new THREE.MeshStandardMaterial({
      color: '#FFC933',
      metalness: 0.8,
      roughness: 0.22,
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.32, 16), mat);
    band.position.y = 0.16;
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 6), mat);
      spike.position.set(Math.cos(a) * 0.4, 0.42, Math.sin(a) * 0.4);
      g.add(spike);
    }
  } else if (hatId === 'wizard') {
    const mat = new THREE.MeshStandardMaterial({color: '#5B3DF5', roughness: 0.55});
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.08, 22), mat);
    brim.position.y = 0.04;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.15, 20), mat);
    cone.position.y = 0.6;
    g.add(brim, cone);
  } else if (hatId === 'cap') {
    const mat = new THREE.MeshStandardMaterial({color: '#FF6B4A', roughness: 0.5});
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      mat,
    );
    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.07, 0.56),
      new THREE.MeshStandardMaterial({color: '#E14A2B', roughness: 0.48}),
    );
    brim.position.set(0, 0.03, 0.44);
    g.add(dome, brim);
  } else if (hatId === 'cowboy') {
    const mat = new THREE.MeshStandardMaterial({color: '#8C542D', roughness: 0.75});
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.07, 22), mat);
    brim.position.y = 0.04;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.52, 16), mat);
    crown.position.y = 0.3;
    g.add(brim, crown);
  } else if (hatId === 'propeller') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      new THREE.MeshStandardMaterial({color: '#22C55E', roughness: 0.45}),
    );
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.25, 8),
      new THREE.MeshStandardMaterial({color: '#E2E8F0', metalness: 0.7, roughness: 0.25}),
    );
    pole.position.y = 0.62;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.04, 0.14),
      new THREE.MeshStandardMaterial({color: '#FACC15', roughness: 0.4}),
    );
    blade.position.y = 0.76;
    blade.name = 'propellerBlade';
    g.add(cap, pole, blade);
  }
  return g;
}

/** Clean blue Smiley Face character (explicitly requested procedural character #1) */
function buildSmileyBuddyCharacter(initialColor: string, hatId: string) {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: initialColor || '#0CA4FD',
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
  });

  // Ground shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.82, 24),
    new THREE.MeshBasicMaterial({
      color: '#102418',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Cute sporty sneakers
  const shoeMat = new THREE.MeshStandardMaterial({color: '#FFFFFF', roughness: 0.42});
  const soleMat = new THREE.MeshStandardMaterial({color: '#0D2532', roughness: 0.72});
  const makeShoe = (xSign: number) => {
    const leg = new THREE.Group();
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.56), shoeMat);
    shoe.position.set(0, 0.16, 0.08);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.58), soleMat);
    sole.position.set(0, 0.04, 0.08);
    leg.add(shoe, sole);
    leg.position.set(xSign * 0.34, 0, 0);
    return leg;
  };
  const leftFoot = makeShoe(-1);
  const rightFoot = makeShoe(1);
  root.add(leftFoot, rightFoot);

  // Bouncy glossy Smiley head-body sphere
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 1.05;
  root.add(bodyPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.78, 32, 26), bodyMat);
  head.castShadow = true;
  head.receiveShadow = true;
  bodyPivot.add(head);

  // Clean crisp 3D face facing +Z
  const eyeMat = new THREE.MeshStandardMaterial({color: '#0B1B2B', roughness: 0.18});
  const glintMat = new THREE.MeshBasicMaterial({color: '#FFFFFF'});
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), eyeMat);
    eye.scale.set(0.9, 1.32, 0.52);
    eye.position.set(s * 0.25, 0.14, 0.71);
    bodyPivot.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), glintMat);
    glint.position.set(s * 0.22, 0.2, 0.76);
    bodyPivot.add(glint);

    const blush = new THREE.Mesh(
      new THREE.CircleGeometry(0.115, 14),
      new THREE.MeshBasicMaterial({
        color: '#FF7FA8',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    blush.position.set(s * 0.43, -0.06, 0.65);
    blush.rotation.y = s * 0.52;
    bodyPivot.add(blush);
  }

  // Wide friendly curved smile
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, -0.07, 0.68),
    new THREE.Vector3(-0.15, -0.26, 0.75),
    new THREE.Vector3(0.0, -0.31, 0.76),
    new THREE.Vector3(0.15, -0.26, 0.75),
    new THREE.Vector3(0.32, -0.07, 0.68),
  ]);
  const smile = new THREE.Mesh(
    new THREE.TubeGeometry(smileCurve, 20, 0.044, 10, false),
    eyeMat,
  );
  bodyPivot.add(smile);

  // Floating rounded white cartoon gloves / hands
  const handMat = new THREE.MeshStandardMaterial({color: '#FFFFFF', roughness: 0.35});
  const leftHandPivot = new THREE.Group();
  leftHandPivot.position.set(-0.96, -0.04, 0.18);
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), handMat);
  leftHand.castShadow = true;
  leftHandPivot.add(leftHand);
  bodyPivot.add(leftHandPivot);

  const rightHandPivot = new THREE.Group();
  rightHandPivot.position.set(0.96, -0.04, 0.24);
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), handMat);
  rightHand.castShadow = true;
  rightHandPivot.add(rightHand);
  bodyPivot.add(rightHandPivot);

  // Weapon socket attached to Smiley's right hand
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0.06, 0.06, 0.18);
  rightHandPivot.add(weaponSocket);

  // Hat mount
  const hatMount = new THREE.Group();
  hatMount.position.y = 0.68;
  bodyPivot.add(hatMount);
  let hatMesh = buildHatMesh(hatId);
  hatMount.add(hatMesh);

  const setColor = (hex: string) => bodyMat.color.set(hex || '#0CA4FD');
  const setHat = (nextHat: string) => {
    hatMount.remove(hatMesh);
    hatMesh = buildHatMesh(nextHat);
    hatMount.add(hatMesh);
  };

  return {
    root,
    bodyPivot,
    leftFoot,
    rightFoot,
    leftHandPivot,
    rightHandPivot,
    weaponSocket,
    smile,
    hatMount,
    setColor,
    setHat,
  };
}

/** Clean Explorer Player character (explicitly requested procedural character #2) */
function buildPlayerCharacter() {
  const root = new THREE.Group();

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 24),
    new THREE.MeshBasicMaterial({
      color: '#102418',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  const jacketMat = new THREE.MeshStandardMaterial({color: '#FF5D73', roughness: 0.52});
  const pantsMat = new THREE.MeshStandardMaterial({color: '#25364B', roughness: 0.65});
  const skinMat = new THREE.MeshStandardMaterial({color: '#FFE0C2', roughness: 0.45});
  const packMat = new THREE.MeshStandardMaterial({color: '#D98A3A', roughness: 0.7});
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: '#0EA5C6',
    roughness: 0.2,
    metalness: 0.25,
    clearcoat: 0.85,
  });
  const hairMat = new THREE.MeshStandardMaterial({color: '#3B2C22', roughness: 0.78});
  const shoeMat = new THREE.MeshStandardMaterial({color: '#FFFFFF', roughness: 0.4});

  const makeLeg = (xSign: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xSign * 0.22, 0.72, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.36, 6, 12), pantsMat);
    leg.position.y = -0.32;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.46), shoeMat);
    shoe.position.set(0, -0.62, 0.08);
    shoe.castShadow = true;
    legPivot.add(leg, shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.72;
  root.add(bodyPivot);

  // Torso jacket
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.48, 8, 16), jacketMat);
  torso.position.y = 0.46;
  torso.scale.set(1.06, 1, 0.82);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Little explorer backpack on -Z
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.28), packMat);
  backpack.position.set(0, 0.48, -0.34);
  backpack.castShadow = true;
  const bedroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.56, 12),
    new THREE.MeshStandardMaterial({color: '#2A9D8F', roughness: 0.75}),
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.82, -0.34);
  bodyPivot.add(backpack, bedroll);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.41, 24, 20), skinMat);
  head.position.y = 1.24;
  head.castShadow = true;
  bodyPivot.add(head);

  // Clean cap / visor
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.43, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  cap.position.y = 1.29;
  bodyPivot.add(cap);

  const capTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    visorMat,
  );
  capTop.position.set(0, 1.32, 0.01);
  bodyPivot.add(capTop);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.34), visorMat);
  brim.position.set(0, 1.34, 0.36);
  bodyPivot.add(brim);

  // Friendly eyes + smile facing +Z
  const eyeMat = new THREE.MeshStandardMaterial({color: '#111827', roughness: 0.25});
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), eyeMat);
    eye.position.set(s * 0.14, 1.23, 0.38);
    bodyPivot.add(eye);
  }
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.018, 8, 14, Math.PI),
    eyeMat,
  );
  smile.position.set(0, 1.13, 0.38);
  smile.rotation.z = Math.PI;
  bodyPivot.add(smile);

  // Arms
  const makeArm = (xSign: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xSign * 0.46, 0.72, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.38, 6, 10), jacketMat);
    arm.position.y = -0.26;
    arm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), skinMat);
    hand.position.y = -0.52;
    pivot.add(arm, hand);
    return pivot;
  };
  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);
  bodyPivot.add(leftArmPivot, rightArmPivot);

  const rightWeaponSocket = new THREE.Group();
  rightWeaponSocket.position.set(0, -0.5, 0.14);
  rightArmPivot.add(rightWeaponSocket);

  const leftWeaponSocket = new THREE.Group();
  leftWeaponSocket.position.set(0, -0.45, 0.16);
  leftArmPivot.add(leftWeaponSocket);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArmPivot,
    rightArmPivot,
    rightWeaponSocket,
    leftWeaponSocket,
  };
}

interface GroundItem {
  id: string;
  kind: ItemKind;
  mesh: THREE.Group;
  ring: THREE.Mesh;
  x: number;
  z: number;
  baseY: number;
  bobPhase: number;
  droppedForBuddy: boolean;
  foundOnce: boolean;
}

interface ArrowProjectile {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  stuck: boolean;
}

interface WildlifeEntity {
  id: string;
  kind: string;
  label: string;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  runAction: THREE.AnimationAction | null;
  activeAction: THREE.AnimationAction | null;
  x: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  state: 'idle' | 'walk' | 'flee';
  timer: number;
  walkSpeed: number;
  runSpeed: number;
}

interface SolidCollider {
  x: number;
  z: number;
  r: number;
}

export class PlayroomEngine {
  private container: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private envTex: THREE.Texture;
  private isSoftwareGl: boolean;
  private resizeObserver: ResizeObserver;
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private snapTimer = 0;

  private buddyName: string;
  private buddyColor: string;
  private equippedHat: string;
  private playerAvatar: PlayerAvatarKind;
  private sfxEnabled: boolean;
  private onSnapshot: (snap: PlayroomSnapshot) => void;
  private onReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  private onCoins?: (amount: number, reason: string) => void;

  private playerRoot: THREE.Group;
  private playerModel: THREE.Group | null = null;
  private playerRightSocket = new THREE.Group();
  private playerLeftSocket = new THREE.Group();
  private playerBoneRest = new Map<
    string,
    {
      bone: THREE.Object3D;
      restQuat: THREE.Quaternion;
      restChar: THREE.Quaternion;
      restParentChar: THREE.Quaternion;
    }
  >();
  private playerTemplates = new Map<PlayerAvatarKind, GLTF>();
  private buddy: SmileyRig;
  private fireLight: THREE.PointLight | null = null;
  private sunLight: THREE.DirectionalLight;

  // Player state
  private px = 0;
  private pz = 6.5;
  private py = 0;
  private pvy = 0;
  private pyaw = Math.PI;
  private pGrounded = true;
  private pHolding: ItemKind | null = null;
  private pHeldMesh: THREE.Group | null = null;
  private swingTimer = 0;
  private walkPhase = 0;

  // Smiley Buddy state
  private bx = 2.6;
  private bz = 5.4;
  private by = 0;
  private bvy = 0;
  private byaw = Math.PI;
  private bMode: BuddyMode = 'follow';
  private bHolding: ItemKind | null = null;
  private bHeldMesh: THREE.Group | null = null;
  private bFetchItemId: string | null = null;
  private bCheerTimer = 0;
  private bTalkPulse = 0;
  private bExpr: Expression = 'happy';
  private bRoamX = 0;
  private bRoamZ = 0;
  private bRoamTimer = 0;
  private bJustRefused = false;
  private bRefusedNote: string | null = null;
  private bRefusedClearAt = 0;

  // Camera orbit state
  private camYaw = Math.PI; // looking towards -Z (camp clearing)
  private camPitch = 0.28;
  private isDragging = false;
  private dragX = 0;
  private dragY = 0;

  // Input state
  private keys = new Set<string>();
  private touchX = 0;
  private touchZ = 0;

  // Loaded templates & dynamic world entities
  private itemTemplates = new Map<ItemKind, THREE.Object3D>();
  private arrowTemplate: THREE.Object3D | null = null;
  private groundItems: GroundItem[] = [];
  private arrows: ArrowProjectile[] = [];
  private animals: WildlifeEntity[] = [];
  private colliders: SolidCollider[] = [];
  private relics: QuestRelic[] = [];
  private crates: LootCrate[] = [];
  private questLevel = 1;
  private relicsCollected = 0;
  private relicsTotal = 5;
  private cratesBroken = 0;
  private itemsFound = 0;
  private lastEvent: string | null = null;
  private loadProgress = 5;
  private isReady = false;
  private loadError: string | null = null;
  private statusLine = 'Loading real 3D forest...';
  private idCounter = 1;
  private lastSeenAnimalMsgAt = 0;
  private seenAnimals = new Set<string>();

  constructor(opts: PlayroomOptions) {
    this.container = opts.container;
    this.buddyName = opts.buddyName || 'Smiley';
    this.buddyColor = opts.buddyColor || '#0CA4FD';
    this.equippedHat = opts.equippedHat || 'none';
    this.playerAvatar = opts.playerAvatar === 'girl' ? 'girl' : 'boy';
    this.sfxEnabled = opts.sfxEnabled;
    this.onSnapshot = opts.onSnapshot;
    this.onReaction = opts.onReaction;
    this.onCoins = opts.onCoins;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param) || '');
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#BFE0F5');
    this.scene.fog = new THREE.FogExp2('#C7E1D8', 0.0082);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;

    const width = Math.max(320, this.container.clientWidth || 640);
    const height = Math.max(320, this.container.clientHeight || 480);
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 260);

    // Sky & sunlit nature lighting
    this.scene.add(createSkyDome());

    const hemi = new THREE.HemisphereLight('#B8E3FF', '#476A3B', 0.95);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight('#FFF3D2', 1.85);
    this.sunLight.position.set(36, 56, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 150;
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool rim backlight for silhouette pop
    const rim = new THREE.DirectionalLight('#A4D9FF', 0.45);
    rim.position.set(-40, 24, -36);
    this.scene.add(rim);

    // Rolling forest terrain mesh
    const groundGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 112, 112);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getTerrainHeight(x, z));
    }
    groundGeo.computeVertexNormals();
    const groundTex = createForestGroundTexture(
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
      metalness: 0.0,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    // Player root (real rigged Boy / Girl GLB mounts inside once loaded)
    this.playerRoot = new THREE.Group();
    const pShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.75, 24),
      new THREE.MeshBasicMaterial({
        color: '#102418',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    pShadow.rotation.x = -Math.PI / 2;
    pShadow.position.y = 0.04;
    this.playerRoot.add(pShadow);
    this.py = getTerrainHeight(this.px, this.pz);
    this.playerRoot.position.set(this.px, this.py, this.pz);
    this.scene.add(this.playerRoot);

    // Shared upgraded 3D Smiley character with all 8 fitted cartoon hats
    this.buddy = buildSmileyCharacter(this.buddyColor, this.equippedHat);
    this.by = getTerrainHeight(this.bx, this.bz);
    this.buddy.root.position.set(this.bx, this.by, this.bz);
    this.scene.add(this.buddy.root);

    // Warm start camera right behind player facing the tent/campfire clearing
    this.camera.position.set(this.px, this.py + 5.8, this.pz + 9.2);
    this.camera.lookAt(this.px, this.py + 1.6, this.pz - 5);

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.handleResize();

    this.emitSnapshot();
    void this.loadWorldAssets();
    this.tick();
  }

  private bindEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private unbindEvents() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (code === 'Space') this.triggerJump();
    if (code === 'KeyF' || code === 'KeyE') this.triggerPickup();
    if (code === 'KeyG') this.triggerDrop(true);
    if (code === 'KeyC') this.commandBuddy('follow');
    if (code === 'Enter') this.triggerAction();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.isDragging = true;
    this.dragX = e.clientX;
    this.dragY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.dragX;
    const dy = e.clientY - this.dragY;
    this.dragX = e.clientX;
    this.dragY = e.clientY;
    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.08, 0.72);
  };

  private handlePointerUp = () => {
    this.isDragging = false;
  };

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(240, this.container.clientWidth || 640);
    const h = Math.max(240, this.container.clientHeight || 480);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private async loadWorldAssets() {
    const manager = new THREE.LoadingManager();
    manager.onProgress = (_url, loaded, total) => {
      if (this.disposed) return;
      this.loadProgress = Math.min(96, Math.round((loaded / Math.max(1, total)) * 95));
      this.statusLine = `Loading forest assets... ${this.loadProgress}%`;
      this.emitSnapshot();
    };
    const loader = new GLTFLoader(manager);
    const loadOne = (url: string) =>
      new Promise<GLTF>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error(`Timeout loading ${url}`)), 15000);
        loader.load(
          url,
          (gltf) => {
            window.clearTimeout(timer);
            resolve(gltf);
          },
          undefined,
          (err) => {
            window.clearTimeout(timer);
            reject(err);
          },
        );
      });

    try {
      const [
        treeGltfs,
        bushGltfs,
        rockGltfs,
        stumpGltf,
        logGltf,
        flowerGltf,
        grassGltf,
        tentGltf,
        bonfireGltf,
        torchGltf,
        arrowGltf,
        boyGltf,
        girlGltf,
        itemEntries,
        entityEntries,
      ] = await Promise.all([
        Promise.all(ASSET_URLS.trees.map((u) => loadOne(u))),
        Promise.all(ASSET_URLS.bushes.map((u) => loadOne(u))),
        Promise.all(ASSET_URLS.rocks.map((u) => loadOne(u))),
        loadOne(ASSET_URLS.stump),
        loadOne(ASSET_URLS.log),
        loadOne(ASSET_URLS.flowers),
        loadOne(ASSET_URLS.grass),
        loadOne(ASSET_URLS.tent),
        loadOne(ASSET_URLS.bonfire),
        loadOne(ASSET_URLS.torch),
        loadOne(ASSET_URLS.arrow),
        loadOne('/models/characters/boy.glb'),
        loadOne('/models/characters/girl.glb'),
        Promise.all(
          (Object.keys(ITEM_DEFS) as ItemKind[]).map(async (k) => ({
            kind: k,
            gltf: await loadOne(ITEM_DEFS[k].url),
          })),
        ),
        Promise.all(
          ASSET_URLS.entities.map(async (spec) => ({
            spec,
            gltf: await loadOne(spec.url),
          })),
        ),
      ]);

      if (this.disposed) return;

      this.playerTemplates.set('boy', boyGltf);
      this.playerTemplates.set('girl', girlGltf);
      this.mountPlayerAvatar(this.playerAvatar);

      this.arrowTemplate = arrowGltf.scene;
      for (const entry of itemEntries) {
        this.itemTemplates.set(entry.kind, entry.gltf.scene);
      }

      // 1) Campsite clearing (all real CC0 GLBs!)
      this.placeCampsite(tentGltf.scene, bonfireGltf.scene, torchGltf.scene, logGltf.scene, stumpGltf.scene);

      // 2) Huge nature forest scatter (trees, bushes, mossy rocks, logs, stumps, grass, flowers)
      this.scatterForest({
        trees: treeGltfs.map((g) => g.scene),
        bushes: bushGltfs.map((g) => g.scene),
        rocks: rockGltfs.map((g) => g.scene),
        stump: stumpGltf.scene,
        log: logGltf.scene,
        flowers: flowerGltf.scene,
        grass: grassGltf.scene,
      });

      // 3) Ground pickupable items around camp & forest glades
      this.spawnGroundItem('sword', -2.8, 3.6);
      this.spawnGroundItem('bow', 4.6, -2.5);
      this.spawnGroundItem('shield', -6.8, -1.8);
      this.spawnGroundItem('axe', 6.4, 4.2);
      this.spawnGroundItem('golden_sword', 2.2, -38.0);
      this.spawnGroundItem('golden_bow', 36.0, -8.5);
      this.spawnGroundItem('sword', -32.0, -14.0);

      // 4) Real rigged & animated GLB wildlife entities!
      const spawns: Array<{id: string; x: number; z: number}> = [
        {id: 'deer', x: -16, z: -20},
        {id: 'deer', x: 18, z: -26},
        {id: 'deer', x: -28, z: 22},
        {id: 'stag', x: 4, z: -42},
        {id: 'stag', x: -42, z: -6},
        {id: 'fox', x: 24, z: 12},
        {id: 'fox', x: -22, z: -8},
        {id: 'fox', x: 12, z: 32},
        {id: 'wolf', x: 42, z: -20},
        {id: 'wolf', x: -38, z: -32},
        {id: 'frog', x: 9.5, z: -12},
        {id: 'frog', x: -11, z: 14},
        {id: 'frog', x: 22, z: -14},
        {id: 'frog', x: -18, z: 34},
      ];

      for (const sp of spawns) {
        const found = entityEntries.find((e) => e.spec.id === sp.id);
        if (!found) continue;
        this.spawnAnimal(found.spec, found.gltf, sp.x, sp.z);
      }

      // 5) Actual Gameplay Purpose: Golden Relic Hunt Quest + Smashable Treasure Crates!
      this.spawnRelicWave();
      this.spawnLootCrates();

      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }

      this.isReady = true;
      this.loadProgress = 100;
      this.statusLine = `Quest #${this.questLevel}: Follow the golden light beams to find all ${this.relicsTotal} relics!`;
      this.emitSnapshot();
      this.onReaction(
        `OH! Quest time! There are ${this.relicsTotal} glowing Golden Relics hidden in the forest and treasure crates to smash—grab a sword or bow and follow the light beams!`,
        'excited',
        'cheer',
      );
    } catch (err) {
      if (this.disposed) return;
      console.error('Failed loading 3D forest GLBs:', err);
      this.loadError = 'Could not load 3D forest assets. Refresh to retry.';
      this.statusLine = this.loadError;
      this.emitSnapshot();
    }
  }

  private spawnRelicWave() {
    for (const r of this.relics) this.scene.remove(r.mesh);
    this.relics = [];
    this.relicsCollected = 0;

    // 5 spread-out scenic spots across the forest clearing & glades
    const spots: Array<[number, number]> =
      this.questLevel % 2 === 1
        ? [
            [14, -14],
            [-18, -16],
            [26, 8],
            [-24, 18],
            [2, -36],
          ]
        : [
            [-16, -28],
            [24, -24],
            [-32, 4],
            [16, 26],
            [0, 34],
          ];

    const starMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#F59E0B',
      emissiveIntensity: 0.75,
      metalness: 0.85,
      roughness: 0.16,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FEF08A',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FDE047',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    spots.forEach(([sx, sz], i) => {
      const jitterX = sx + (Math.random() - 0.5) * 6;
      const jitterZ = sz + (Math.random() - 0.5) * 6;
      const g = new THREE.Group();
      const gy = getTerrainHeight(jitterX, jitterZ);
      const baseY = gy + 1.85;

      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), starMat);
      g.add(star);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 10, 24), ringMat);
      g.add(ring);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.62, 24, 10, 1, true),
        beamMat,
      );
      beam.position.y = 11.2;
      g.add(beam);

      g.position.set(jitterX, baseY, jitterZ);
      this.scene.add(g);
      this.relics.push({
        id: `relic_${this.idCounter++}`,
        mesh: g,
        star,
        ring,
        x: jitterX,
        z: jitterZ,
        baseY,
        phase: i * 1.25,
      });
    });
    this.relicsTotal = this.relics.length;
  }

  private spawnLootCrates() {
    for (const c of this.crates) this.scene.remove(c.mesh);
    this.crates = [];

    const spots: Array<[number, number]> = [
      [8.5, -5.5],
      [-9.5, 8.2],
      [19, -9],
      [-14, -22],
      [6, 19],
      [-26, -12],
    ];
    const woodMat = new THREE.MeshStandardMaterial({color: '#B45309', roughness: 0.78});
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      metalness: 0.75,
      roughness: 0.28,
    });

    for (const [cx, cz] of spots) {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), woodMat);
      box.castShadow = !this.isSoftwareGl;
      box.receiveShadow = true;
      const bandH = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 1.38), trimMat);
      const bandV = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.38, 0.16), trimMat);
      g.add(box, bandH, bandV);
      const y = getTerrainHeight(cx, cz) + 0.65;
      g.position.set(cx, y, cz);
      g.rotation.y = Math.random() * Math.PI;
      this.scene.add(g);
      this.crates.push({id: `crate_${this.idCounter++}`, mesh: g, x: cx, z: cz, y});
    }
  }

  private breakCrate(index: number) {
    const c = this.crates[index];
    if (!c) return;
    this.scene.remove(c.mesh);
    this.crates.splice(index, 1);
    this.cratesBroken += 1;
    this.lastEvent = `Player smashed a golden treasure crate (+10 coins)`;
    this.statusLine = `SMASH! Found +10 coins inside the treasure crate!`;
    this.onCoins?.(10, 'Treasure crate');
    this.emitSnapshot();
    if (this.crates.length === 0) {
      window.setTimeout(() => {
        if (!this.disposed) this.spawnLootCrates();
      }, 2400);
    }
  }

  private placeCampsite(
    tentSrc: THREE.Object3D,
    bonfireSrc: THREE.Object3D,
    torchSrc: THREE.Object3D,
    logSrc: THREE.Object3D,
    stumpSrc: THREE.Object3D,
  ) {
    // Campfire right at (0, 0)
    const fire = normalizeStaticModel(bonfireSrc, 1.55, 'height', true);
    const fy = getTerrainHeight(0, 0);
    fire.position.set(0, fy, 0);
    this.scene.add(fire);
    this.colliders.push({x: 0, z: 0, r: 1.3});

    this.fireLight = new THREE.PointLight('#FF9C42', 14, 24, 1.5);
    this.fireLight.position.set(0, fy + 1.55, 0);
    this.scene.add(this.fireLight);

    // Tent facing the fire
    const tent = normalizeStaticModel(tentSrc, 3.6, 'height', true);
    const tx = 4.5;
    const tz = -6.2;
    tent.position.set(tx, getTerrainHeight(tx, tz), tz);
    tent.rotation.y = Math.atan2(-tx, -tz);
    this.scene.add(tent);
    this.colliders.push({x: tx, z: tz, r: 2.3});

    // Two cozy torches flanking the south entrance path
    for (const sx of [-4.4, 4.4]) {
      const torch = normalizeStaticModel(torchSrc, 2.3, 'height', true);
      const tz2 = 10.5;
      torch.position.set(sx, getTerrainHeight(sx, tz2), tz2);
      this.scene.add(torch);
      const glow = new THREE.PointLight('#FFAA55', 5.5, 11, 1.6);
      glow.position.set(sx, getTerrainHeight(sx, tz2) + 2.1, tz2);
      this.scene.add(glow);
    }

    // Two mossy log benches around campfire
    const logPos: Array<[number, number, number]> = [
      [-3.4, -2.5, Math.PI * 0.25],
      [3.5, 2.2, -Math.PI * 0.3],
    ];
    for (const [lx, lz, rot] of logPos) {
      const log = normalizeStaticModel(logSrc, 3.2, 'max', true);
      log.position.set(lx, getTerrainHeight(lx, lz), lz);
      log.rotation.y = rot;
      this.scene.add(log);
      this.colliders.push({x: lx, z: lz, r: 1.0});
    }

    // Mossy chopping stump near axe spawn
    const stump = normalizeStaticModel(stumpSrc, 0.95, 'height', true);
    stump.position.set(6.9, getTerrainHeight(6.9, 3.6), 3.6);
    this.scene.add(stump);
    this.colliders.push({x: 6.9, z: 3.6, r: 0.9});
  }

  private scatterForest(assets: {
    trees: THREE.Object3D[];
    bushes: THREE.Object3D[];
    rocks: THREE.Object3D[];
    stump: THREE.Object3D;
    log: THREE.Object3D;
    flowers: THREE.Object3D;
    grass: THREE.Object3D;
  }) {
    const rand = createSeededRandom(202607);
    const placedTrees: Array<[number, number]> = [];

    // Huge lush forest ring (165 trees out past the playable edge into the hills!)
    let tries = 0;
    while (placedTrees.length < 165 && tries < 2200) {
      tries++;
      const angle = rand() * Math.PI * 2;
      const dist = CAMP_CLEAR_RADIUS + 2 + Math.pow(rand(), 0.78) * 92;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (isOnTrail(x, z)) continue;
      if (placedTrees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 5.2)) continue;
      // Leave small open North Boulder Glade around (0, -38) for the Golden Sword
      if (Math.hypot(x - 1, z + 38) < 9.5) continue;
      // Leave Birch Hollow around (36, -8) for Golden Bow
      if (Math.hypot(x - 36, z + 8) < 8) continue;

      placedTrees.push([x, z]);
      const isBirchZone = x > 20 && z < 16;
      const treeSrc = isBirchZone && rand() < 0.55
        ? assets.trees[4]
        : assets.trees[Math.floor(rand() * assets.trees.length)];
      const targetH = 8.5 + rand() * 7.5;
      const tree = normalizeStaticModel(treeSrc, targetH, 'height', dist < 68 && !this.isSoftwareGl);
      tree.position.set(x, getTerrainHeight(x, z) - 0.12, z);
      tree.rotation.y = rand() * Math.PI * 2;
      this.scene.add(tree);
      if (dist < PLAY_RADIUS + 2) {
        this.colliders.push({x, z, r: 0.95});
      }
    }

    // Real bushes & berry bushes
    for (let i = 0; i < 82; i++) {
      const a = rand() * Math.PI * 2;
      const dist = CAMP_CLEAR_RADIUS - 1 + rand() * 72;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (isOnTrail(x, z) && dist < 55) continue;
      const src = assets.bushes[Math.floor(rand() * assets.bushes.length)];
      const b = normalizeStaticModel(src, 1.3 + rand() * 1.1, 'height', false);
      b.position.set(x, getTerrainHeight(x, z) - 0.05, z);
      b.rotation.y = rand() * Math.PI * 2;
      this.scene.add(b);
    }

    // Mossy forest rocks & glade boulders
    for (let i = 0; i < 64; i++) {
      const a = rand() * Math.PI * 2;
      const dist = CAMP_CLEAR_RADIUS + 1 + rand() * 70;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (isOnTrail(x, z)) continue;
      const src = assets.rocks[Math.floor(rand() * assets.rocks.length)];
      const sz = 1.2 + rand() * 3.1;
      const r = normalizeStaticModel(src, sz, 'max', dist < 50 && !this.isSoftwareGl);
      r.position.set(x, getTerrainHeight(x, z) - 0.15, z);
      r.rotation.y = rand() * Math.PI * 2;
      this.scene.add(r);
      if (sz > 2.0 && dist < PLAY_RADIUS) {
        this.colliders.push({x, z, r: sz * 0.42});
      }
    }

    // Featured boulder shrine framing the Golden Sword glade
    const shrineRock = normalizeStaticModel(assets.rocks[2], 4.8, 'max', !this.isSoftwareGl);
    shrineRock.position.set(0.5, getTerrainHeight(0.5, -42.5) - 0.3, -42.5);
    this.scene.add(shrineRock);
    this.colliders.push({x: 0.5, z: -42.5, r: 2.2});

    // Extra logs & stumps out in the forest
    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 16 + rand() * 58;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (isOnTrail(x, z)) continue;
      const isLog = rand() > 0.45;
      const prop = normalizeStaticModel(
        isLog ? assets.log : assets.stump,
        isLog ? 3.2 + rand() * 1.4 : 0.9 + rand() * 0.5,
        isLog ? 'max' : 'height',
        false,
      );
      prop.position.set(x, getTerrainHeight(x, z) - 0.06, z);
      prop.rotation.y = rand() * Math.PI * 2;
      this.scene.add(prop);
    }

    // Real flowers & grass tufts across the sunlit clearings
    for (let i = 0; i < 120; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 7 + rand() * 68;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (isOnTrail(x, z) && dist > 12) continue;
      const isFlower = rand() < 0.36;
      const tuft = normalizeStaticModel(
        isFlower ? assets.flowers : assets.grass,
        isFlower ? 0.65 + rand() * 0.45 : 0.72 + rand() * 0.5,
        'height',
        false,
      );
      tuft.position.set(x, getTerrainHeight(x, z) - 0.02, z);
      tuft.rotation.y = rand() * Math.PI * 2;
      this.scene.add(tuft);
    }
  }

  private spawnGroundItem(kind: ItemKind, x: number, z: number, droppedForBuddy = false): GroundItem | null {
    const src = this.itemTemplates.get(kind);
    if (!src) return null;
    const def = ITEM_DEFS[kind];
    const mesh = normalizeStaticModel(src, def.targetSize, 'max', true);
    mesh.rotation.x = def.isShield ? 0.25 : 0.22;
    const baseY = getTerrainHeight(x, z) + 0.55;
    mesh.position.set(x, baseY, z);
    this.scene.add(mesh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 24),
      new THREE.MeshBasicMaterial({
        color: droppedForBuddy ? '#38BDF8' : '#FACC15',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, getTerrainHeight(x, z) + 0.08, z);
    this.scene.add(ring);

    const item: GroundItem = {
      id: `item_${this.idCounter++}`,
      kind,
      mesh,
      ring,
      x,
      z,
      baseY,
      bobPhase: Math.random() * Math.PI * 2,
      droppedForBuddy,
      foundOnce: droppedForBuddy,
    };
    this.groundItems.push(item);
    return item;
  }

  private removeGroundItem(item: GroundItem) {
    this.scene.remove(item.mesh);
    this.scene.remove(item.ring);
    (item.ring.geometry as THREE.BufferGeometry).dispose();
    (item.ring.material as THREE.Material).dispose();
    this.groundItems = this.groundItems.filter((g) => g.id !== item.id);
  }

  private spawnAnimal(
    spec: {id: string; label: string; height: number; speed: number; runSpeed: number},
    gltf: GLTF,
    x: number,
    z: number,
  ) {
    // CRITICAL: SkeletonUtils.clone preserves independent skeletal animations!
    const cloned = cloneSkeleton(gltf.scene);
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = spec.height / Math.max(0.001, size.y);
    cloned.scale.multiplyScalar(scale);
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = !this.isSoftwareGl;
        m.receiveShadow = true;
      }
    });

    const root = new THREE.Group();
    root.add(cloned);
    const y = getTerrainHeight(x, z);
    root.position.set(x, y, z);
    const yaw = Math.random() * Math.PI * 2;
    root.rotation.y = yaw;
    this.scene.add(root);

    const mixer = new THREE.AnimationMixer(cloned);
    const clips = gltf.animations || [];
    const findClip = (re: RegExp) => clips.find((c) => re.test(c.name)) || null;
    const idleClip = findClip(/idle|eating/i) || clips[0] || null;
    const walkClip = findClip(/walk/i) || findClip(/jump/i) || idleClip;
    const runClip = findClip(/gallop|run|jump/i) || walkClip;

    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const runAction = runClip ? mixer.clipAction(runClip) : null;
    if (idleAction) idleAction.play();

    this.animals.push({
      id: `animal_${this.idCounter++}`,
      kind: spec.id,
      label: spec.label,
      root,
      mixer,
      idleAction,
      walkAction,
      runAction,
      activeAction: idleAction,
      x,
      z,
      yaw,
      targetX: x,
      targetZ: z,
      state: 'idle',
      timer: 1 + Math.random() * 4,
      walkSpeed: spec.speed,
      runSpeed: spec.runSpeed,
    });
  }

  private setAnimalAnim(a: WildlifeEntity, target: THREE.AnimationAction | null) {
    if (!target || target === a.activeAction) return;
    target.reset().fadeIn(0.25).play();
    if (a.activeAction) a.activeAction.fadeOut(0.25);
    a.activeAction = target;
  }

  private mountPlayerAvatar(kind: PlayerAvatarKind) {
    const gltf = this.playerTemplates.get(kind);
    if (!gltf) return;
    if (this.playerModel) {
      this.playerRoot.remove(this.playerModel);
      this.playerModel = null;
    }
    this.playerBoneRest.clear();

    const cloned = cloneSkeleton(gltf.scene);
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = 2.05 / Math.max(0.001, size.y);
    cloned.scale.multiplyScalar(scale);
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    const savedRootRot = this.playerRoot.rotation.clone();
    this.playerRoot.rotation.set(0, 0, 0);
    this.playerRoot.updateMatrixWorld(true);
    const rootInvQ = new THREE.Quaternion();
    this.playerRoot.getWorldQuaternion(rootInvQ).invert();

    const boneNames = new Set([
      'Hips',
      'Torso',
      'Head',
      'Shoulder.L',
      'Shoulder.R',
      'UpperArm.L',
      'UpperArm.R',
      'LowerArm.L',
      'LowerArm.R',
      'Hand.L',
      'Hand.R',
      'UpperLeg.L',
      'UpperLeg.R',
      'LowerLeg.L',
      'LowerLeg.R',
      'Foot.L',
      'Foot.R',
    ]);
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = !this.isSoftwareGl;
        m.receiveShadow = true;
        // Disable frustum culling on skinned meshes so animated limbs never pop out of view
        if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
          m.frustumCulled = false;
        }
      }
      if (boneNames.has(child.name) && child.parent) {
        const bw = new THREE.Quaternion();
        const pw = new THREE.Quaternion();
        child.getWorldQuaternion(bw);
        child.parent.getWorldQuaternion(pw);
        this.playerBoneRest.set(child.name, {
          bone: child,
          restQuat: child.quaternion.clone(),
          restChar: rootInvQ.clone().multiply(bw),
          restParentChar: rootInvQ.clone().multiply(pw),
        });
      }
    });

    const wrap = new THREE.Group();
    wrap.add(cloned);
    this.playerRoot.add(wrap);
    this.playerModel = wrap;
    this.playerRoot.rotation.copy(savedRootRot);
    this.playerRoot.updateMatrixWorld(true);

    // Attach weapon sockets directly to real Hand.R / Hand.L bones (using real world scale so items aren't 100x too big!)
    this.playerRightSocket.parent?.remove(this.playerRightSocket);
    this.playerLeftSocket.parent?.remove(this.playerLeftSocket);
    const handR = this.playerBoneRest.get('Hand.R')?.bone;
    const handL = this.playerBoneRest.get('Hand.L')?.bone;
    const tmpScale = new THREE.Vector3();
    if (handR) {
      handR.getWorldScale(tmpScale);
      const invW = 1 / Math.max(0.001, Math.abs(tmpScale.y));
      this.playerRightSocket.scale.setScalar(invW);
      this.playerRightSocket.position.set(0, 0, 0);
      this.playerRightSocket.rotation.set(Math.PI * 0.45, 0, 0);
      handR.add(this.playerRightSocket);
    } else {
      this.playerRightSocket.scale.setScalar(1);
      this.playerRightSocket.position.set(0.45, 1.05, 0.25);
      wrap.add(this.playerRightSocket);
    }
    if (handL) {
      handL.getWorldScale(tmpScale);
      const invW = 1 / Math.max(0.001, Math.abs(tmpScale.y));
      this.playerLeftSocket.scale.setScalar(invW);
      this.playerLeftSocket.position.set(0, 0, 0);
      this.playerLeftSocket.rotation.set(Math.PI * 0.45, 0, 0);
      handL.add(this.playerLeftSocket);
    } else {
      this.playerLeftSocket.scale.setScalar(1);
      this.playerLeftSocket.position.set(-0.45, 1.05, 0.25);
      wrap.add(this.playerLeftSocket);
    }

    // Re-attach currently held weapon after avatar switch
    if (this.pHolding) {
      const saved = this.pHolding;
      this.equipPlayerItem(saved);
    }
  }

  public setPlayerAvatar(kind: PlayerAvatarKind) {
    if (kind === this.playerAvatar) return;
    this.playerAvatar = kind;
    this.mountPlayerAvatar(kind);
    this.emitSnapshot();
  }

  private equipPlayerItem(kind: ItemKind | null) {
    if (this.pHeldMesh) {
      this.playerRightSocket.remove(this.pHeldMesh);
      this.playerLeftSocket.remove(this.pHeldMesh);
      this.pHeldMesh = null;
    }
    this.pHolding = kind;
    if (!kind) return;
    const src = this.itemTemplates.get(kind);
    if (!src) return;
    const def = ITEM_DEFS[kind];
    this.pHeldMesh = createHeldItemMesh(src, def);
    if (def.isShield) {
      this.playerLeftSocket.add(this.pHeldMesh);
    } else {
      this.playerRightSocket.add(this.pHeldMesh);
    }
  }

  private equipBuddyItem(kind: ItemKind | null) {
    if (this.bHeldMesh) {
      this.buddy.weaponSocket.remove(this.bHeldMesh);
      this.bHeldMesh = null;
    }
    this.bHolding = kind;
    if (!kind) return;
    const src = this.itemTemplates.get(kind);
    if (!src) return;
    const def = ITEM_DEFS[kind];
    this.bHeldMesh = createHeldItemMesh(src, def);
    this.buddy.weaponSocket.add(this.bHeldMesh);
  }

  // ---- Public API for React HUD & Voice/Chat ----

  public setTouchInput(dx: number, dz: number) {
    this.touchX = THREE.MathUtils.clamp(dx, -1, 1);
    this.touchZ = THREE.MathUtils.clamp(dz, -1, 1);
  }

  public triggerJump() {
    if (!this.isReady) return;
    if (this.pGrounded) {
      this.pvy = 10.6;
      this.pGrounded = false;
    }
  }

  public triggerPickup(): boolean {
    if (!this.isReady) return false;
    const nearest = this.findNearestGroundItem(this.px, this.pz, 4.2);
    if (!nearest) return false;

    const prev = this.pHolding;
    const nextKind = nearest.kind;
    if (!nearest.foundOnce) {
      nearest.foundOnce = true;
      this.itemsFound++;
      this.onCoins?.(10, `Found ${ITEM_DEFS[nextKind].label}`);
    }
    this.removeGroundItem(nearest);
    if (prev) {
      this.spawnGroundItem(prev, this.px + Math.sin(this.pyaw) * 1.1, this.pz + Math.cos(this.pyaw) * 1.1, false);
    }
    this.equipPlayerItem(nextKind);
    this.lastEvent = `Player picked up ${ITEM_DEFS[nextKind].label}`;
    this.statusLine = `Equipped ${ITEM_DEFS[nextKind].label}! Press G or Drop to share it.`;
    this.emitSnapshot();
    this.onReaction(
      `Ooh, nice ${ITEM_DEFS[nextKind].label}! Wanna swing it or toss it to me?`,
      'excited',
      'boing',
    );
    return true;
  }

  public triggerDrop(inviteBuddy = true): boolean {
    if (!this.isReady || !this.pHolding) {
      if (inviteBuddy) {
        this.statusLine = 'Pick up a sword, bow, or axe first!';
        this.emitSnapshot();
      }
      return false;
    }
    const kind = this.pHolding;
    const label = ITEM_DEFS[kind].label;
    const dropX = this.px + Math.sin(this.pyaw) * 2.1;
    const dropZ = this.pz + Math.cos(this.pyaw) * 2.1;
    this.equipPlayerItem(null);
    const dropped = this.spawnGroundItem(kind, dropX, dropZ, true);
    this.lastEvent = `Player dropped ${label} on the ground for ${this.buddyName}`;

    if (dropped && inviteBuddy) {
      this.bMode = 'fetch';
      this.bFetchItemId = dropped.id;
      this.statusLine = `${this.buddyName} is running to grab the ${label}!`;
      this.emitSnapshot();
      return true;
    }
    this.statusLine = `Dropped ${label} on the ground.`;
    this.emitSnapshot();
    return true;
  }

  public triggerAction() {
    if (!this.isReady) return;
    if (!this.pHolding) {
      if (!this.triggerPickup()) {
        this.swingTimer = 0.25;
      }
      return;
    }
    const def = ITEM_DEFS[this.pHolding];
    if (def.isBow && this.arrowTemplate) {
      this.fireArrow();
      return;
    }
    // Sword/axe/shield swing! Smash nearby treasure crates!
    this.swingTimer = 0.36;
    this.lastEvent = `Player swung the ${def.label}`;
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      if (Math.hypot(c.x - this.px, c.z - this.pz) < 3.6) {
        this.breakCrate(i);
      }
    }
  }

  private fireArrow() {
    if (!this.arrowTemplate) return;
    const mesh = normalizeStaticModel(this.arrowTemplate, 1.35, 'max', true);
    const dirX = Math.sin(this.pyaw);
    const dirZ = Math.cos(this.pyaw);
    const start = new THREE.Vector3(this.px + dirX * 0.9, this.py + 1.55, this.pz + dirZ * 0.9);
    const vel = new THREE.Vector3(dirX * 34, 3.8, dirZ * 34);
    mesh.position.copy(start);
    mesh.lookAt(start.x + vel.x, start.y + vel.y, start.z + vel.z);
    this.scene.add(mesh);
    this.arrows.push({mesh, pos: start, vel, life: 4.5, stuck: false});
    this.swingTimer = 0.2;
    this.lastEvent = 'Player shot an arrow from their bow';
    this.statusLine = 'Thwip! Arrow launched through the forest!';
    this.emitSnapshot();
  }

  private maybeDoOwnThing(cmd: 'follow' | 'stay' | 'take'): boolean {
    // Sometimes (~32%, never twice in a row) Smiley playfully does his own thing!
    if (this.bJustRefused) {
      this.bJustRefused = false;
      return false;
    }
    if (Math.random() > 0.32) {
      this.bJustRefused = false;
      return false;
    }
    this.bJustRefused = true;
    this.bRefusedClearAt = this.elapsed + 8;

    const nearAnimal = this.findNearestAnimal(this.bx, this.bz, 28);
    if (nearAnimal) {
      this.bMode = 'roam';
      this.bRoamX = THREE.MathUtils.clamp(nearAnimal.x - 3, -PLAY_RADIUS + 8, PLAY_RADIUS - 8);
      this.bRoamZ = THREE.MathUtils.clamp(nearAnimal.z - 3, -PLAY_RADIUS + 8, PLAY_RADIUS - 8);
      this.bRoamTimer = 6.5;
      this.bExpr = 'excited';
      this.bRefusedNote = `${this.buddyName} playfully ignored "${cmd}" to check out a nearby ${nearAnimal.label} instead.`;
      this.statusLine = `${this.buddyName} wandered off to check out a ${nearAnimal.label}!`;
    } else if (cmd === 'stay') {
      this.bMode = 'follow';
      this.bExpr = 'happy';
      this.bRefusedNote = `${this.buddyName} playfully refused to stay put and followed along anyway.`;
      this.statusLine = `${this.buddyName} doesn't feel like waiting—he's coming with you!`;
    } else if (cmd === 'take') {
      this.bMode = 'roam';
      this.bRoamX = this.bx + (Math.random() - 0.5) * 10;
      this.bRoamZ = this.bz + (Math.random() - 0.5) * 10;
      this.bRoamTimer = 5.5;
      this.bExpr = 'sigh';
      this.bRefusedNote = `${this.buddyName} playfully hesitated to grab the item right now—wants to explore a second first.`;
      this.statusLine = `${this.buddyName} wants to explore for a sec first!`;
    } else {
      this.bMode = 'roam';
      this.bRoamX = 0 + (Math.random() - 0.5) * 6;
      this.bRoamZ = 0 + (Math.random() - 0.5) * 6;
      this.bRoamTimer = 6.5;
      this.bExpr = 'happy';
      this.bRefusedNote = `${this.buddyName} playfully stayed near the campfire instead of coming right away.`;
      this.statusLine = `${this.buddyName} is doing his own thing by the fire right now!`;
    }
    this.lastEvent = this.bRefusedNote;
    this.emitSnapshot();
    return true;
  }

  public commandBuddy(cmd: 'follow' | 'stay' | 'take', force = false) {
    if (!this.isReady) return;
    if (!force && this.maybeDoOwnThing(cmd)) {
      return;
    }
    this.bRefusedNote = null;
    if (cmd === 'follow') {
      this.bMode = 'follow';
      this.bFetchItemId = null;
      this.bCheerTimer = 0.6;
      this.bExpr = 'excited';
      this.lastEvent = `Player called ${this.buddyName} over and he's following right now`;
      this.statusLine = `${this.buddyName} is coming right to you!`;
      this.emitSnapshot();
      return;
    }
    if (cmd === 'stay') {
      this.bMode = 'stay';
      this.bFetchItemId = null;
      this.bExpr = 'idle';
      this.lastEvent = `Player told ${this.buddyName} to wait here and he agreed`;
      this.statusLine = `${this.buddyName} is waiting right here.`;
      this.emitSnapshot();
      return;
    }
    if (cmd === 'take') {
      if (this.pHolding) {
        this.triggerDrop(true);
        return;
      }
      const nearest =
        this.groundItems.find((i) => i.droppedForBuddy) ||
        this.findNearestGroundItem(this.px, this.pz, 14) ||
        this.findNearestGroundItem(this.bx, this.bz, 16);
      if (nearest) {
        this.bMode = 'fetch';
        this.bFetchItemId = nearest.id;
        this.bExpr = 'excited';
        this.statusLine = `${this.buddyName} is heading over to take the ${ITEM_DEFS[nearest.kind].label}!`;
        this.emitSnapshot();
      } else {
        this.statusLine = `No item nearby to give ${this.buddyName} yet.`;
        this.emitSnapshot();
      }
    }
  }

  public pulseSpeaking(active: boolean) {
    this.bTalkPulse = active ? 1 : 0;
  }

  public getWorldContext(): WorldContext {
    const nearItem = this.findNearestGroundItem(this.px, this.pz, 7);
    const nearAnimal = this.findNearestAnimal(this.px, this.pz, 18);
    const nearbyList = this.groundItems
      .filter((i) => Math.hypot(i.x - this.px, i.z - this.pz) < 16)
      .slice(0, 4)
      .map((i) => ITEM_DEFS[i.kind].label);
    return {
      zone: getZoneName(this.px, this.pz),
      buddyMode: this.bMode,
      playerAvatar: this.playerAvatar,
      playerHolding: this.pHolding ? ITEM_DEFS[this.pHolding].label : null,
      buddyHolding: this.bHolding ? ITEM_DEFS[this.bHolding].label : null,
      nearbyItem: nearItem ? ITEM_DEFS[nearItem.kind].label : null,
      nearbyAnimal: nearAnimal ? nearAnimal.label : null,
      buddyDistanceMeters: Math.round(Math.hypot(this.bx - this.px, this.bz - this.pz)),
      groundItemsNearby: nearbyList,
      recentEvent: this.lastEvent,
      buddyRefusedNote: this.elapsed < this.bRefusedClearAt ? this.bRefusedNote : null,
      questProgress: `Quest #${this.questLevel}: ${this.relicsCollected}/${this.relicsTotal} Golden Relics found, ${this.cratesBroken} treasure crates smashed.`,
    };
  }

  public updateAppearance(opts: {
    buddyName: string;
    buddyColor: string;
    equippedHat: string;
    themeId: string;
    playerAvatar: PlayerAvatarKind;
    sfxEnabled: boolean;
  }) {
    this.buddyName = opts.buddyName || 'Smiley';
    this.buddyColor = opts.buddyColor || '#0CA4FD';
    this.equippedHat = opts.equippedHat || 'none';
    this.sfxEnabled = opts.sfxEnabled;
    this.buddy.setColor(this.buddyColor);
    this.buddy.setHat(this.equippedHat);
    if (opts.playerAvatar !== this.playerAvatar) {
      this.setPlayerAvatar(opts.playerAvatar);
    }
  }

  private findNearestGroundItem(x: number, z: number, maxDist: number): GroundItem | null {
    let best: GroundItem | null = null;
    let bestD = maxDist;
    for (const item of this.groundItems) {
      const d = Math.hypot(item.x - x, item.z - z);
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    return best;
  }

  private findNearestAnimal(x: number, z: number, maxDist: number): WildlifeEntity | null {
    let best: WildlifeEntity | null = null;
    let bestD = maxDist;
    for (const a of this.animals) {
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  private emitSnapshot() {
    const nearItem = this.findNearestGroundItem(this.px, this.pz, 4.2);
    const nearAnimal = this.findNearestAnimal(this.px, this.pz, 14);
    let nearestRelicDist: number | null = null;
    let nearestRelicDir: string | null = null;
    for (const r of this.relics) {
      const dx = r.x - this.px;
      const dz = r.z - this.pz;
      const d = Math.hypot(dx, dz);
      if (nearestRelicDist === null || d < nearestRelicDist) {
        nearestRelicDist = Math.round(d);
        nearestRelicDir = getCompassDir(dx, dz);
      }
    }
    this.onSnapshot({
      loadProgress: this.loadProgress,
      isReady: this.isReady,
      loadError: this.loadError,
      zone: getZoneName(this.px, this.pz),
      buddyMode: this.bMode,
      playerAvatar: this.playerAvatar,
      playerHolding: this.pHolding ? ITEM_DEFS[this.pHolding].label : null,
      playerHoldingKind: this.pHolding,
      buddyHolding: this.bHolding ? ITEM_DEFS[this.bHolding].label : null,
      buddyHoldingKind: this.bHolding,
      nearbyItem: nearItem ? ITEM_DEFS[nearItem.kind].label : null,
      nearbyAnimal: nearAnimal ? nearAnimal.label : null,
      buddyDistance: Math.round(Math.hypot(this.bx - this.px, this.bz - this.pz)),
      itemsFound: this.itemsFound,
      relicsCollected: this.relicsCollected,
      relicsTotal: this.relicsTotal,
      questLevel: this.questLevel,
      nearestRelicDist,
      nearestRelicDir,
      cratesBroken: this.cratesBroken,
      statusLine: this.statusLine,
      totalEntities: this.animals.length,
    });
  }

  private resolveCollisions(x: number, z: number, actorRadius: number): [number, number] {
    let rx = x;
    let rz = z;
    const dist = Math.hypot(rx, rz);
    if (dist > PLAY_RADIUS) {
      rx = (rx / dist) * PLAY_RADIUS;
      rz = (rz / dist) * PLAY_RADIUS;
    }
    for (const c of this.colliders) {
      const dx = rx - c.x;
      const dz = rz - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + actorRadius;
      if (d > 0.001 && d < minD) {
        const push = (minD - d) / d;
        rx += dx * push;
        rz += dz * push;
      }
    }
    return [rx, rz];
  }

  private updatePlayer(dt: number) {
    // Camera-yaw turn via Q / E
    if (this.keys.has('KeyQ')) this.camYaw += dt * 1.9;
    if (this.keys.has('KeyE') && !this.findNearestGroundItem(this.px, this.pz, 4.2)) {
      this.camYaw -= dt * 1.9;
    }

    let ix = this.touchX;
    let iz = this.touchZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;

    const mag = Math.hypot(ix, iz);
    if (mag > 0.05) {
      const nx = ix / Math.max(1, mag);
      const nz = iz / Math.max(1, mag);
      // Camera-relative movement vectors
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      // Forward = (-sin, -cos) from camera looking toward target; Right = (cos, -sin)
      const moveX = -sin * -nz + cos * nx;
      const moveZ = -cos * -nz - sin * nx;
      const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 13.5 : 9.4;
      const [rx, rz] = this.resolveCollisions(
        this.px + moveX * speed * dt,
        this.pz + moveZ * speed * dt,
        0.72,
      );
      this.px = rx;
      this.pz = rz;
      const targetYaw = Math.atan2(moveX, moveZ);
      let deltaYaw = targetYaw - this.pyaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      this.pyaw += deltaYaw * (1 - Math.exp(-12 * dt));
      this.walkPhase += dt * (speed * 1.15);
    }

    // Jump & terrain gravity
    const groundY = getTerrainHeight(this.px, this.pz);
    this.pvy -= 26 * dt;
    this.py += this.pvy * dt;
    if (this.py <= groundY) {
      this.py = groundY;
      this.pvy = 0;
      this.pGrounded = true;
    }

    this.playerRoot.position.set(this.px, this.py, this.pz);
    this.playerRoot.rotation.y = this.pyaw;

    // Drive EXACT character-space hierarchical skeletal animation for BOTH rigged Boy & Girl GLBs!
    // (Verified against boy.glb and girl.glb T-pose bone axes so zero crab-walking, zero T-pose!)
    const moving = mag > 0.05 && this.pGrounded;
    const sprinting = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const inAir = !this.pGrounded;
    const stride = sprinting ? 0.85 : 0.62;
    const legSwing = moving ? Math.sin(this.walkPhase) * stride : inAir ? 0.35 : 0;
    const armSwing = moving
      ? Math.sin(this.walkPhase) * (sprinting ? 0.72 : 0.52)
      : Math.sin(this.elapsed * 2.1) * 0.04;
    const breath = Math.sin(this.elapsed * 2.2);

    this.playerRoot.updateMatrixWorld(true);
    this.playerRoot.getWorldQuaternion(_qRootInv).invert();

    // Applies delta rotation in TRUE character space (+Z forward, +Y up, +X left),
    // riding cleanly on top of the parent bone's current animated orientation.
    const poseChar = (name: string, pitchX: number, yawY = 0, rollZ = 0) => {
      const entry = this.playerBoneRest.get(name);
      if (!entry || !entry.bone.parent) return;
      _eulPose.set(pitchX, yawY, rollZ, 'YXZ');
      _q1.setFromEuler(_eulPose);
      entry.bone.parent.getWorldQuaternion(_qParentChar);
      _qParentChar.premultiply(_qRootInv);
      _qParentDelta.copy(_qParentChar).multiply(_q2.copy(entry.restParentChar).invert());
      _qTargetChar.copy(_qParentDelta).multiply(_q1).multiply(entry.restChar);
      entry.bone.quaternion.copy(_qParentChar.invert()).multiply(_qTargetChar);
      entry.bone.updateMatrixWorld(true);
    };

    // 1. Torso & Head (strictly top-down so child bones inherit lean/twist!)
    const torsoLean = sprinting ? 0.22 : moving ? 0.11 : breath * 0.025;
    const torsoTwist = moving ? -Math.sin(this.walkPhase) * 0.1 : 0;
    poseChar('Torso', torsoLean, torsoTwist, 0);
    poseChar('Head', -torsoLean * 0.6 + breath * 0.015, -torsoTwist * 0.7, 0);

    // 2. Legs & Knees (+X bends knee BACKWARD, -X lifts thigh FORWARD!)
    const legL = inAir ? -0.45 : -legSwing;
    const legR = inAir ? 0.28 : legSwing;
    const kneeL = moving ? Math.max(0.08, -legL * 0.95 + 0.15) : inAir ? 0.85 : 0.04;
    const kneeR = moving ? Math.max(0.08, -legR * 0.95 + 0.15) : inAir ? 0.55 : 0.04;
    poseChar('UpperLeg.L', legL);
    poseChar('LowerLeg.L', kneeL);
    poseChar('Foot.L', moving ? -kneeL * 0.35 : 0);
    poseChar('UpperLeg.R', legR);
    poseChar('LowerLeg.R', kneeR);
    poseChar('Foot.R', moving ? -kneeR * 0.35 : 0);

    // 3. Relax Arms DOWN from T-pose (rollZ = -1.28 drops Left arm down, +1.28 drops Right arm down!)
    const shieldHeld = Boolean(this.pHolding && ITEM_DEFS[this.pHolding].isShield);
    poseChar(
      'UpperArm.L',
      shieldHeld ? -0.82 : inAir ? -0.55 : -armSwing,
      0,
      shieldHeld ? -0.92 : -1.26,
    );
    poseChar(
      'LowerArm.L',
      shieldHeld ? -0.95 : moving ? -0.35 - Math.max(0, -armSwing) * 0.65 : -0.18,
    );

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const t = 1 - this.swingTimer / 0.36;
      const swingPitch = -1.95 + Math.sin(t * Math.PI) * 2.15;
      poseChar('UpperArm.R', swingPitch, -0.25, 0.98);
      poseChar('LowerArm.R', -0.45);
    } else if (this.pHolding && ITEM_DEFS[this.pHolding].isBow) {
      poseChar('UpperArm.R', -1.28, 0.1, 1.1);
      poseChar('LowerArm.R', -0.32);
    } else if (this.pHolding) {
      poseChar('UpperArm.R', -0.55 + armSwing * 0.4, 0, 1.12);
      poseChar('LowerArm.R', -0.62);
    } else {
      poseChar('UpperArm.R', inAir ? -0.55 : armSwing, 0, 1.26);
      poseChar('LowerArm.R', moving ? -0.35 - Math.max(0, armSwing) * 0.65 : -0.18);
    }

    if (this.playerModel) {
      this.playerModel.position.y = moving
        ? Math.abs(Math.sin(this.walkPhase)) * 0.1
        : Math.sin(this.elapsed * 2.2) * 0.028;
    }

    // Collect glowing Golden Relics when walking/jumping near them!
    for (let i = this.relics.length - 1; i >= 0; i--) {
      const r = this.relics[i];
      if (Math.hypot(r.x - this.px, r.z - this.pz) < 2.6) {
        this.scene.remove(r.mesh);
        this.relics.splice(i, 1);
        this.relicsCollected += 1;
        this.bCheerTimer = 1.1;
        this.bvy = 7.5;
        this.onCoins?.(15, `Golden Relic (${this.relicsCollected}/${this.relicsTotal})`);
        if (this.relics.length === 0) {
          const cleared = this.questLevel;
          this.questLevel += 1;
          this.onCoins?.(50, `Quest #${cleared} Complete!`);
          this.statusLine = `Quest #${cleared} COMPLETE! +50 bonus coins! Spawning new relics...`;
          this.lastEvent = `Completed Golden Relic Quest #${cleared}!`;
          this.onReaction(
            `WOOHOO!! We found ALL ${this.relicsTotal} Golden Relics and cleared Quest #${cleared}! +50 bonus coins! Let's do the next one!`,
            'excited',
            'cheer',
          );
          this.spawnRelicWave();
        } else {
          this.statusLine = `Got a Golden Relic! ${this.relicsCollected}/${this.relicsTotal} found (+15 coins)`;
          this.lastEvent = `Collected Golden Relic ${this.relicsCollected} of ${this.relicsTotal}`;
          this.onReaction(
            `NICE! Golden Relic ${this.relicsCollected} out of ${this.relicsTotal}! Follow the next light beam!`,
            'excited',
            'cheer',
          );
        }
        this.emitSnapshot();
      }
    }
  }

  private updateBuddy(dt: number) {
    let targetX = this.bx;
    let targetZ = this.bz;
    let speed = 8.4;

    if (this.bMode === 'fetch') {
      const item = this.groundItems.find((i) => i.id === this.bFetchItemId) || null;
      if (!item) {
        this.bMode = 'follow';
        this.bFetchItemId = null;
      } else {
        targetX = item.x;
        targetZ = item.z;
        speed = 11.2;
        if (Math.hypot(item.x - this.bx, item.z - this.bz) < 1.85) {
          const pickedKind = item.kind;
          const prevBuddyItem = this.bHolding;
          this.removeGroundItem(item);
          if (prevBuddyItem) {
            this.spawnGroundItem(prevBuddyItem, this.bx - 1.0, this.bz + 0.8, false);
          }
          this.equipBuddyItem(pickedKind);
          this.bMode = 'follow';
          this.bFetchItemId = null;
          this.bCheerTimer = 1.0;
          this.bvy = 8.5;
          const label = ITEM_DEFS[pickedKind].label;
          this.lastEvent = `${this.buddyName} picked up the ${label} and is holding it!`;
          this.statusLine = `${this.buddyName} equipped the ${label}!`;
          this.emitSnapshot();
          this.onReaction(
            `YOOO I got the ${label}! This thing looks awesome—let's explore!`,
            'excited',
            'cheer',
          );
        }
      }
    } else if (this.bMode === 'roam') {
      this.bRoamTimer -= dt;
      targetX = this.bRoamX;
      targetZ = this.bRoamZ;
      speed = 6.2;
      if (this.bRoamTimer <= 0) {
        this.bMode = 'follow';
        this.bExpr = 'happy';
        this.statusLine = `${this.buddyName} is heading back to you!`;
      }
    } else if (this.bMode === 'follow') {
      const desiredOffsetX = this.px + Math.cos(this.pyaw) * 2.55 - Math.sin(this.pyaw) * 0.8;
      const desiredOffsetZ = this.pz - Math.sin(this.pyaw) * 2.55 - Math.cos(this.pyaw) * 0.8;
      if (Math.hypot(this.px - this.bx, this.pz - this.bz) > 3.6) {
        targetX = desiredOffsetX;
        targetZ = desiredOffsetZ;
        speed = Math.hypot(this.px - this.bx, this.pz - this.bz) > 12 ? 12.5 : 8.8;
      }
    }

    const dx = targetX - this.bx;
    const dz = targetZ - this.bz;
    const dist = Math.hypot(dx, dz);
    let moving = false;
    if (dist > 0.35 && this.bMode !== 'stay') {
      moving = true;
      const step = Math.min(dist, speed * dt);
      const [rx, rz] = this.resolveCollisions(
        this.bx + (dx / dist) * step,
        this.bz + (dz / dist) * step,
        0.78,
      );
      this.bx = rx;
      this.bz = rz;
      const targetYaw = Math.atan2(dx, dz);
      let dYaw = targetYaw - this.byaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.byaw += dYaw * (1 - Math.exp(-10 * dt));
    } else {
      const targetYaw = Math.atan2(this.px - this.bx, this.pz - this.bz);
      let dYaw = targetYaw - this.byaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.byaw += dYaw * (1 - Math.exp(-5 * dt));
    }

    const gY = getTerrainHeight(this.bx, this.bz);
    this.bvy -= 24 * dt;
    this.by += this.bvy * dt;
    if (this.by <= gY) {
      this.by = gY;
      this.bvy = 0;
    }

    this.buddy.root.position.set(this.bx, this.by, this.bz);
    this.buddy.root.rotation.y = this.byaw;

    const bounce = moving
      ? Math.abs(Math.sin(this.elapsed * 11)) * 0.24
      : Math.sin(this.elapsed * 3.1) * 0.06;
    const talkBounce = this.bTalkPulse ? Math.abs(Math.sin(this.elapsed * 16)) * 0.09 : 0;
    this.buddy.bodyPivot.position.y = 1.05 + bounce + talkBounce;

    if (this.bCheerTimer > 0) {
      this.bCheerTimer = Math.max(0, this.bCheerTimer - dt);
    }

    const gesture =
      this.bCheerTimer > 0
        ? 'cheer'
        : this.bHolding
          ? 'holdRight'
          : moving
            ? 'wave'
            : 'idle';

    this.buddy.updateHands({
      dt,
      elapsed: this.elapsed,
      gesture,
      speaking: this.bTalkPulse > 0.5,
      bodyVelX: moving ? Math.sin(this.byaw) * 3 : 0,
      bodyVelY: this.bvy * 0.25,
      bodyVelZ: moving ? Math.cos(this.byaw) * 3 : 0,
    });

    this.buddy.updateFace({
      expression: this.bCheerTimer > 0 ? 'excited' : this.bExpr,
      elapsed: this.elapsed,
      speaking: this.bTalkPulse > 0.5,
    });
  }

  private updateAnimals(dt: number) {
    for (const a of this.animals) {
      a.mixer.update(dt);
      a.timer -= dt;

      const distToPlayer = Math.hypot(a.x - this.px, a.z - this.pz);
      // Zero animal collisions: players and Smiley glide smoothly past wildlife!

      // First-time playful wildlife reaction (gentle cooldown!)
      if (
        distToPlayer < 13 &&
        !this.seenAnimals.has(a.kind) &&
        this.elapsed - this.lastSeenAnimalMsgAt > 18
      ) {
        this.seenAnimals.add(a.kind);
        this.lastSeenAnimalMsgAt = this.elapsed;
        this.lastEvent = `Spotted a ${a.label} in ${getZoneName(a.x, a.z)}`;
        this.onReaction(
          `Whoa, look! There's a real ${a.label} right ahead in the trees!`,
          'shocked',
          'gasp',
        );
      }

      if (a.state === 'idle') {
        if (a.timer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const r = 8 + Math.random() * 18;
          a.targetX = THREE.MathUtils.clamp(a.x + Math.cos(ang) * r, -PLAY_RADIUS + 8, PLAY_RADIUS - 8);
          a.targetZ = THREE.MathUtils.clamp(a.z + Math.sin(ang) * r, -PLAY_RADIUS + 8, PLAY_RADIUS - 8);
          a.state = 'walk';
          a.timer = 4 + Math.random() * 4;
          this.setAnimalAnim(a, a.walkAction);
        }
      } else {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const dist = Math.hypot(dx, dz);
        const speed = a.state === 'flee' ? a.runSpeed : a.walkSpeed;
        if (dist < 1.2 || a.timer <= 0) {
          a.state = 'idle';
          a.timer = 2.2 + Math.random() * 4;
          this.setAnimalAnim(a, a.idleAction);
        } else {
          a.x += (dx / dist) * speed * dt;
          a.z += (dz / dist) * speed * dt;
          const ty = Math.atan2(dx, dz);
          let dy = ty - a.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          a.yaw += dy * (1 - Math.exp(-7 * dt));
        }
      }
      a.root.position.set(a.x, getTerrainHeight(a.x, a.z), a.z);
      a.root.rotation.y = a.yaw;
    }
  }

  private updateArrows(dt: number) {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      ar.life -= dt;
      if (!ar.stuck) {
        ar.vel.y -= 14.5 * dt;
        ar.pos.addScaledVector(ar.vel, dt);
        ar.mesh.position.copy(ar.pos);
        _v1.copy(ar.pos).add(ar.vel);
        ar.mesh.lookAt(_v1);
        // Check arrow hits against smashable treasure crates!
        let hitCrate = false;
        for (let ci = this.crates.length - 1; ci >= 0; ci--) {
          const c = this.crates[ci];
          if (Math.hypot(ar.pos.x - c.x, ar.pos.z - c.z) < 1.35 && Math.abs(ar.pos.y - c.y) < 1.6) {
            this.breakCrate(ci);
            ar.life = 0;
            hitCrate = true;
            break;
          }
        }
        if (!hitCrate) {
          const gy = getTerrainHeight(ar.pos.x, ar.pos.z);
          if (ar.pos.y <= gy + 0.1) {
            ar.pos.y = gy + 0.1;
            ar.mesh.position.copy(ar.pos);
            ar.stuck = true;
            ar.life = Math.min(ar.life, 2.2);
          }
        }
      }
      if (ar.life <= 0) {
        this.scene.remove(ar.mesh);
        this.arrows.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number) {
    const camDist = 9.8;
    const camH = 3.2 + Math.sin(this.camPitch) * camDist * 0.72;
    const horiz = Math.cos(this.camPitch) * camDist;
    _camDesired.set(
      this.px + Math.sin(this.camYaw) * horiz,
      Math.max(
        getTerrainHeight(
          this.px + Math.sin(this.camYaw) * horiz,
          this.pz + Math.cos(this.camYaw) * horiz,
        ) + 1.8,
        this.py + camH,
      ),
      this.pz + Math.cos(this.camYaw) * horiz,
    );
    this.camera.position.lerp(_camDesired, 1 - Math.exp(-8.5 * dt));

    _camLook.set(this.px, this.py + 1.65, this.pz);
    this.camera.lookAt(_camLook);

    // Keep shadow frustum centered near player so shadows stay crisp across the entire huge map
    this.sunLight.position.set(this.px + 34, this.py + 52, this.pz + 26);
    this.sunLight.target.position.set(this.px, this.py, this.pz);
    this.sunLight.target.updateMatrixWorld();
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.fireLight) {
      this.fireLight.intensity = 13 + Math.sin(this.elapsed * 13) * 2.2 + Math.cos(this.elapsed * 7.5) * 1.4;
    }

    // Hover & spin ground items and glowing Quest Relics softly
    for (const item of this.groundItems) {
      item.mesh.position.y = item.baseY + Math.sin(this.elapsed * 2.8 + item.bobPhase) * 0.16;
      item.mesh.rotation.y += dt * 1.35;
    }
    for (const r of this.relics) {
      r.mesh.position.y = r.baseY + Math.sin(this.elapsed * 2.6 + r.phase) * 0.28;
      r.star.rotation.y += dt * 2.2;
      r.star.rotation.x += dt * 0.9;
      r.ring.rotation.z -= dt * 1.8;
      r.ring.rotation.x = Math.sin(this.elapsed * 1.5 + r.phase) * 0.6;
    }

    if (this.isReady) {
      this.updatePlayer(dt);
      this.updateBuddy(dt);
      this.updateAnimals(dt);
      this.updateArrows(dt);
      this.updateCamera(dt);
    } else {
      // Gentle cinematic campfire pan while loading GLBs
      _v2.set(Math.sin(this.elapsed * 0.25) * 14, 7.5, Math.cos(this.elapsed * 0.25) * 14);
      this.camera.position.copy(_v2);
      this.camera.lookAt(0, 1.5, 0);
    }

    this.snapTimer += dt;
    if (this.snapTimer >= 0.28) {
      this.snapTimer = 0;
      if (this.isReady) this.emitSnapshot();
    }

    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.unbindEvents();
    this.resizeObserver.disconnect();
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat.dispose());
      }
    });
    this.envTex.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
  }
}
