import * as THREE from 'three';
import {GLTFLoader, type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {clone as cloneSkeleton} from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {CoopPose, Expression, SfxType} from '../types';
import {buildSmileyCharacter, type HandGesture, type SmileyRig} from './smiley3d';
import {makeNameTagSprite} from './cozyHouse3d';
import {playCartoonSfx, playPopSfx, playSparkleSfx, playWhooshSfx} from './audio';

export type PlayerAvatarKind = 'boy' | 'girl';
export type CameraMode = 'first' | 'third';
export type BuddyMode = 'follow' | 'stay' | 'roam';

export type ToolSlotId =
  | 'hands'
  | 'axe'
  | 'pickaxe'
  | 'sword'
  | 'bow'
  | 'torch'
  | 'raw_meat'
  | 'cooked_meat'
  | 'wall'
  | 'door'
  | 'campfire';

export interface CraftRecipe {
  id:
    | 'axe'
    | 'pickaxe'
    | 'sword'
    | 'bow'
    | 'arrows'
    | 'torch'
    | 'wall'
    | 'door'
    | 'campfire';
  label: string;
  desc: string;
  cost: Partial<Record<'wood' | 'stone' | 'coal', number>>;
  yieldLabel: string;
}

export const CRAFT_RECIPES: CraftRecipe[] = [
  {
    id: 'axe',
    label: 'Wood Axe',
    desc: 'Chops trees 3× faster',
    cost: {wood: 3, stone: 1},
    yieldLabel: 'Axe',
  },
  {
    id: 'pickaxe',
    label: 'Stone Pickaxe',
    desc: 'Mines coal & stone 3× faster',
    cost: {wood: 2, stone: 3},
    yieldLabel: 'Pickaxe',
  },
  {
    id: 'sword',
    label: 'Sword',
    desc: 'High damage vs monsters',
    cost: {wood: 2, stone: 3},
    yieldLabel: 'Sword',
  },
  {
    id: 'bow',
    label: 'Bow & Arrows',
    desc: 'Ranged hunting + 8 arrows',
    cost: {wood: 4, stone: 1},
    yieldLabel: 'Bow + 8',
  },
  {
    id: 'arrows',
    label: 'Arrows',
    desc: 'Craft 6 extra arrows',
    cost: {wood: 2, stone: 1},
    yieldLabel: '×6',
  },
  {
    id: 'torch',
    label: 'Torch',
    desc: 'Bright light at night',
    cost: {wood: 1, coal: 1},
    yieldLabel: 'Torch',
  },
  {
    id: 'wall',
    label: 'Wood Wall',
    desc: 'Place anywhere to build base',
    cost: {wood: 3},
    yieldLabel: '×1 Wall',
  },
  {
    id: 'door',
    label: 'Wood Door',
    desc: 'Open/close shelter doorway',
    cost: {wood: 4},
    yieldLabel: '×1 Door',
  },
  {
    id: 'campfire',
    label: 'Campfire',
    desc: 'Cook meat & warm up anywhere',
    cost: {wood: 4, stone: 2, coal: 2},
    yieldLabel: '×1 Fire',
  },
];

export interface SurvivalInventory {
  wood: number;
  stone: number;
  coal: number;
  rawMeat: number;
  cookedMeat: number;
  arrows: number;
  walls: number;
  doors: number;
  campfires: number;
  hasAxe: boolean;
  hasPickaxe: boolean;
  hasSword: boolean;
  hasBow: boolean;
  hasTorch: boolean;
}

export interface PlayroomSnapshot {
  loadProgress: number;
  isReady: boolean;
  loadError: string | null;
  zone: string;
  cameraMode: CameraMode;
  buddyMode: BuddyMode;
  playerAvatar: PlayerAvatarKind;
  activeSlot: ToolSlotId;
  inventory: SurvivalInventory;
  health: number;
  maxHealth: number;
  hunger: number;
  buddyHealth: number;
  buddyHunger: number;
  dayNumber: number;
  timeOfDay: number; // 0..1 (0.08..0.58 day, 0.58..0.68 dusk, 0.68..0.95 night, 0.95..0.08 dawn)
  isNight: boolean;
  isDusk: boolean;
  campfireLit: boolean;
  campfireFuel: number;
  nearCampfire: boolean;
  nearDoor: boolean;
  nearDoorOpen: boolean;
  nearRemovableStructure: 'wall' | 'door' | null;
  nearTameable: string | null;
  nearTargetLabel: string | null;
  tamedCount: number;
  wallsBuilt: number;
  doorsBuilt: number;
  monstersAlive: number;
  kills: number;
  isDead: boolean;
  buddyDistance: number;
  statusLine: string;
  promptHint: string | null;
  interactKind: 'light' | 'refuel' | 'cook' | 'door' | 'tame' | 'feed' | null;
  buildMode: boolean;
  totalEntities: number;
}

export interface WorldContext {
  zone: string;
  buddyMode: BuddyMode;
  playerAvatar: PlayerAvatarKind;
  playerHolding: string;
  buddyHunger: number;
  playerHunger: number;
  playerHealth: number;
  isNight: boolean;
  dayNumber: number;
  campfireLit: boolean;
  tamedCount: number;
  wallsBuilt: number;
  monstersNearby: number;
  nearbyAnimal: string | null;
  buddyDistanceMeters: number;
  recentEvent: string | null;
  buddyRefusedNote: string | null;
  survivalSummary: string;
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

const WORLD_RADIUS = 88;
const PLAY_RADIUS = 78;
const DAY_DURATION = 190; // ~3.1 min full day/night cycle so night comes excitingly soon!
const WALL_WIDTH = 4.2;
const WALL_HEIGHT = 3.2;

const SLOT_LABELS: Record<ToolSlotId, string> = {
  hands: 'Bare Hands',
  axe: 'Wood Axe',
  pickaxe: 'Stone Pickaxe',
  sword: 'Sword',
  bow: 'Bow',
  torch: 'Torch',
  raw_meat: 'Raw Meat',
  cooked_meat: 'Cooked Meat',
  wall: 'Wood Wall',
  door: 'Wood Door',
  campfire: 'Campfire Kit',
};

const ASSET_URLS = {
  trees: [
    '/models/nature/CommonTree_1.glb',
    '/models/nature/CommonTree_3.glb',
    '/models/nature/PineTree_1.glb',
    '/models/nature/PineTree_3.glb',
    '/models/nature/BirchTree_2.glb',
  ],
  bushes: ['/models/nature/Bush_1.glb', '/models/nature/BushBerries_1.glb'],
  rocks: ['/models/nature/Rock_1.glb', '/models/nature/Rock_Moss_2.glb', '/models/nature/Rock_Moss_4.glb'],
  darkRock: '/models/survival/DarkRock.glb',
  coalOre: '/models/survival/CoalOre.glb',
  stump: '/models/nature/TreeStump_Moss.glb',
  flowers: '/models/nature/Flowers.glb',
  grass: '/models/nature/Grass.glb',
  tent: '/models/camp/Tent.glb',
  bonfireUnlit: '/models/camp/Bonfire_Unlit.glb',
  bonfireLit: '/models/camp/Bonfire_Fire.glb',
  torchLit: '/models/camp/WoodenTorch_Fire.glb',
  wall: '/models/survival/WoodWall.glb',
  door: '/models/survival/WoodDoor.glb',
  meat: '/models/survival/Meat.glb',
  axe: '/models/items/Axe.glb',
  sword: '/models/items/Sword.glb',
  bow: '/models/items/Bow_Wooden.glb',
  arrow: '/models/items/Arrow.glb',
  toonChar: '/models/characters/toon_char.glb',
  animals: [
    {id: 'deer', label: 'Deer', url: '/models/entities/Deer.glb', scale: 2.0, hp: 35, meat: 2, speed: 3.1, runSpeed: 6.2},
    {id: 'stag', label: 'Stag', url: '/models/entities/Stag.glb', scale: 2.35, hp: 50, meat: 3, speed: 2.9, runSpeed: 6.4},
    {id: 'fox', label: 'Fox', url: '/models/entities/Fox.glb', scale: 1.05, hp: 25, meat: 1, speed: 3.5, runSpeed: 7.1},
    {id: 'shiba', label: 'Pup', url: '/models/entities/ShibaInu.glb', scale: 1.0, hp: 30, meat: 1, speed: 3.6, runSpeed: 6.8},
    {id: 'cow', label: 'Cow', url: '/models/entities/Cow.glb', scale: 2.1, hp: 55, meat: 3, speed: 2.0, runSpeed: 4.5},
  ],
  monsters: [
    {id: 'monster', label: 'Night Ghoul', url: '/models/monsters/NightMonster.glb', scale: 2.15, hp: 55, dmg: 14, speed: 3.8},
    {id: 'spider', label: 'Shadow Spider', url: '/models/monsters/Spider.glb', scale: 1.45, hp: 38, dmg: 10, speed: 4.8},
    {id: 'snake', label: 'Viper', url: '/models/monsters/Snake.glb', scale: 1.35, hp: 30, dmg: 9, speed: 4.3},
  ],
};

function getTerrainHeight(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);
  const campFlat = THREE.MathUtils.smoothstep(distFromCenter, 9, 24);
  const wave =
    Math.sin(x * 0.06) * Math.cos(z * 0.055) * 1.4 +
    Math.sin(x * 0.13 + z * 0.11) * 0.45;
  const edgeRise = Math.max(0, distFromCenter - 66) * 0.22;
  return wave * campFlat + edgeRise;
}

/** Paint a super cozy, unmistakable cartoony wood-plank texture onto the wall GLB! */
function createCartoonWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9D6636';
  ctx.fillRect(0, 0, 256, 256);

  const planks = 6;
  const pw = 256 / planks;
  const shades = ['#A96F3C', '#965E30', '#B37844', '#8F582C', '#A66C3A', '#9A6132'];
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    ctx.fillStyle = shades[i % shades.length];
    ctx.fillRect(x + 2, 0, pw - 4, 256);
    // Warm highlight streak
    ctx.fillStyle = 'rgba(255, 224, 178, 0.18)';
    ctx.fillRect(x + 6, 0, 7, 256);
    // Soft cartoon grain lines
    ctx.strokeStyle = 'rgba(72, 38, 14, 0.35)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 3; g++) {
      ctx.beginPath();
      const gx = x + 10 + g * 11;
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 3, 85, gx - 3, 170, gx, 256);
      ctx.stroke();
    }
    // Dark seam between planks
    ctx.fillStyle = '#4B2A12';
    ctx.fillRect(x, 0, 3, 256);
    // Little cartoon nail dots
    ctx.fillStyle = '#3C3530';
    for (const ny of [28, 228]) {
      ctx.beginPath();
      ctx.arc(x + pw * 0.5, ny, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Cross brace bars across top & bottom
  ctx.fillStyle = '#7E4B23';
  ctx.fillRect(0, 18, 256, 18);
  ctx.fillRect(0, 218, 256, 18);
  ctx.strokeStyle = '#3E220D';
  ctx.lineWidth = 3;
  ctx.strokeRect(1, 18, 254, 18);
  ctx.strokeRect(1, 218, 254, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createGrassGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#68A955';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 6 + Math.random() * 18;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(84, 146, 65, 0.25)'
        : i % 3 === 1
          ? 'rgba(130, 191, 90, 0.22)'
          : 'rgba(101, 160, 74, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

/** Build a clean cartoony Stone Pickaxe directly in Three.js for mining coal & stone! */
function buildCartoonPickaxe(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshToonMaterial({color: 0x9b6233});
  const ironMat = new THREE.MeshStandardMaterial({color: 0x8d99a6, roughness: 0.35, metalness: 0.65});
  const tipMat = new THREE.MeshStandardMaterial({color: 0xc2cbd4, roughness: 0.25, metalness: 0.78});
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.88, 8), woodMat);
  handle.position.y = 0.22;
  g.add(handle);
  // Curved dual-sided pickaxe head
  const headCenter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.1), ironMat);
  headCenter.position.y = 0.62;
  g.add(headCenter);
  const armL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), tipMat);
  armL.rotation.z = Math.PI * 0.56;
  armL.position.set(-0.22, 0.58, 0);
  g.add(armL);
  const armR = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), tipMat);
  armR.rotation.z = -Math.PI * 0.56;
  armR.position.set(0.22, 0.58, 0);
  g.add(armR);
  return g;
}

/** Build cute glowing torch held in the player's first-person hand. */
function buildHandheldTorch(): THREE.Group {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.036, 0.62, 8),
    new THREE.MeshToonMaterial({color: 0x7b4c26}),
  );
  stick.position.y = 0.12;
  g.add(stick);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.095, 0.24, 8),
    new THREE.MeshBasicMaterial({color: 0xffa62b}),
  );
  flame.position.y = 0.5;
  flame.name = 'torchFlame';
  g.add(flame);
  const core = new THREE.Mesh(
    new THREE.ConeGeometry(0.05, 0.14, 7),
    new THREE.MeshBasicMaterial({color: 0xfff3a1}),
  );
  core.position.y = 0.47;
  g.add(core);
  return g;
}

/** Build a cute rounded pair of cartoony first-person hands attached directly to the camera! */
function buildFirstPersonHands(skinColor = 0xffd1ad): {
  root: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  rightHoldSocket: THREE.Group;
} {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshToonMaterial({color: skinColor});
  const outlineMat = new THREE.MeshBasicMaterial({color: 0x1a1e24, side: THREE.BackSide});
  const sleeveMat = new THREE.MeshToonMaterial({color: 0x2f8be6});

  const makeHand = (side: -1 | 1) => {
    const h = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), skinMat);
    palm.scale.set(0.95, 0.82, 1.15);
    h.add(palm);
    const out = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 12), outlineMat);
    out.scale.set(0.95, 0.82, 1.15);
    h.add(out);
    // Cute thumb
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.06, 4, 8), skinMat);
    thumb.position.set(-side * 0.075, 0.02, -0.02);
    thumb.rotation.z = side * 0.55;
    h.add(thumb);
    // Wrist cuff / forearm hint for authentic first-person feel
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.24, 10), sleeveMat);
    cuff.rotation.x = Math.PI * 0.48;
    cuff.position.set(0, -0.05, 0.16);
    cuff.name = 'sleeveMesh';
    h.add(cuff);
    return h;
  };

  const leftHand = makeHand(-1);
  leftHand.position.set(-0.34, -0.31, -0.48);
  leftHand.rotation.set(0.18, 0.28, -0.1);
  root.add(leftHand);

  const rightHand = makeHand(1);
  rightHand.position.set(0.35, -0.31, -0.48);
  rightHand.rotation.set(0.18, -0.28, 0.1);
  root.add(rightHand);

  const rightHoldSocket = new THREE.Group();
  rightHoldSocket.position.set(0.02, 0.06, -0.08);
  rightHand.add(rightHoldSocket);

  return {root, leftHand, rightHand, rightHoldSocket};
}

function makeFloatingHeart(): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({color: 0xff5a8a, transparent: true, opacity: 0.95});
  const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mat);
  mesh.scale.set(1.1, 0.95, 0.55);
  return mesh;
}

interface ResourceNode {
  id: number;
  kind: 'tree' | 'coal' | 'rock';
  x: number;
  z: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  mesh: THREE.Object3D;
  shakeTimer: number;
  alive: boolean;
  respawnAt: number;
}

interface CampfireNode {
  x: number;
  z: number;
  y: number;
  lit: boolean;
  fuel: number; // 0..100
  meshUnlit: THREE.Object3D;
  meshLit: THREE.Object3D;
  light: THREE.PointLight;
}

interface StructureNode {
  id: number;
  kind: 'wall' | 'door';
  x: number;
  z: number;
  y: number;
  yaw: number;
  group: THREE.Group;
  doorPivot?: THREE.Group;
  isOpen?: boolean;
  openProgress?: number; // 0 closed -> 1 open
}

interface WildlifeEntity {
  id: number;
  species: string;
  label: string;
  mesh: THREE.Group;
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
  hp: number;
  maxHp: number;
  meatYield: number;
  state: 'idle' | 'walk' | 'flee' | 'follow';
  timer: number;
  walkSpeed: number;
  runSpeed: number;
  tamed: boolean;
  hitFlash: number;
  heartIcon: THREE.Mesh;
}

interface MonsterEntity {
  id: number;
  label: string;
  mesh: THREE.Group;
  mixer: THREE.AnimationMixer;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  attackAction: THREE.AnimationAction | null;
  activeAction: THREE.AnimationAction | null;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  dmg: number;
  speed: number;
  attackCd: number;
  hitFlash: number;
}

interface FlyingArrow {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

interface FloatingParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class PlayroomEngine {
  private container: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture | null = null;
  private woodTex: THREE.CanvasTexture;
  private groundTex: THREE.CanvasTexture;
  private rafId = 0;
  private disposed = false;
  private isSoftwareGl = false;
  private lastTs = 0;
  private elapsed = 0;
  private snapAccum = 0;

  private buddyName: string;
  private buddyColor: string;
  private equippedHat: string;
  private playerAvatar: PlayerAvatarKind;
  private sfxEnabled: boolean;
  private onSnapshot: (snap: PlayroomSnapshot) => void;
  private onReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  private onCoins?: (amount: number, reason: string) => void;
  private onLocalPose?: (pose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    bx: number;
    by: number;
    bz: number;
    byaw: number;
  }) => void;
  private coopPoseAccum = 0;
  private coopPartnerPose: CoopPose | null = null;
  private coopPlayerGroup: THREE.Group | null = null;
  private coopPlayerTag: THREE.Sprite | null = null;
  private coopBuddyRig: SmileyRig | null = null;
  private coopBuddyTag: THREE.Sprite | null = null;
  private coopPartnerKey = '';

  // Camera & First-Person Hands
  private cameraMode: CameraMode = 'first';
  private fpRig: ReturnType<typeof buildFirstPersonHands>;
  private fpItemGroup = new THREE.Group();
  private fpTorchLight: THREE.PointLight;
  private camYaw = 0;
  private camPitch = -0.04;
  private looking = false;
  private lookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;
  private pointerDownPos = {x: 0, y: 0};
  private pointerMoved = false;

  // Third-person rigged animated toon_char.glb (18 embedded clips!)
  private thirdCharGroup: THREE.Group | null = null;
  private thirdCharMixer: THREE.AnimationMixer | null = null;
  private thirdActions = new Map<string, THREE.AnimationAction>();
  private thirdActiveAction: THREE.AnimationAction | null = null;

  // Smiley Buddy
  private buddy: SmileyRig;
  private bx = 2.8;
  private bz = 4.2;
  private by = 0;
  private bvy = 0;
  private byaw = Math.PI;
  private bMode: BuddyMode = 'follow';
  private buddyHealth = 100;
  private buddyHunger = 92;
  private buddyAskFoodCd = 18;
  private bCheerTimer = 0;
  private bJustRefused = false;
  private bRefusedClearAt = 0;
  private buddyRefusedNote: string | null = null;

  // Player state
  private px = 0;
  private pz = 8.2;
  private py = 0;
  private pvy = 0;
  private pGrounded = true;
  private walkPhase = 0;
  private swingTimer = 0;
  private swingCooldown = 0;
  private hurtCd = 0;
  private health = 100;
  private maxHealth = 100;
  private hunger = 100;
  private isDead = false;
  private activeSlot: ToolSlotId = 'hands';
  private buildMode = false;
  private inventory: SurvivalInventory = {
    wood: 0,
    stone: 0,
    coal: 0,
    rawMeat: 0,
    cookedMeat: 0,
    arrows: 0,
    walls: 0,
    doors: 0,
    campfires: 0,
    hasAxe: false,
    hasPickaxe: false,
    hasSword: false,
    hasBow: false,
    hasTorch: false,
  };
  private kills = 0;

  // Day/Night & Lighting
  private dayNumber = 1;
  private timeOfDay = 0.22; // Bright crisp morning start!
  private lastNightAnnounced = -1;
  private lastDuskAnnounced = -1;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private skyMat: THREE.ShaderMaterial;
  private fog: THREE.FogExp2;
  private sunOrb: THREE.Mesh;
  private moonOrb: THREE.Mesh;
  private starPoints: THREE.Points;

  // Entities & World
  private templates = new Map<string, GLTF>();
  private resources: ResourceNode[] = [];
  private campfires: CampfireNode[] = [];
  private structures: StructureNode[] = [];
  private animals: WildlifeEntity[] = [];
  private monsters: MonsterEntity[] = [];
  private arrows: FlyingArrow[] = [];
  private particles: FloatingParticle[] = [];
  private coalZones: Array<{x: number; z: number; label: string}> = [];
  private ghostWall: THREE.Group;
  private ghostValid = true;
  private nextId = 1;

  // Input
  private keys = new Set<string>();
  private touchX = 0;
  private touchZ = 0;

  // UI Status
  private loadProgress = 0;
  private isReady = false;
  private loadError: string | null = null;
  private statusLine = 'Chop trees, mine coal in dark rocky areas, light the campfire & build a shelter!';
  private lastEvent: string | null = null;
  private totalEntities = 0;

  // Bound listeners for cleanup
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onContextLostBound: (e: Event) => void;

  constructor(opts: PlayroomOptions) {
    this.container = opts.container;
    this.buddyName = opts.buddyName;
    this.buddyColor = opts.buddyColor;
    this.equippedHat = opts.equippedHat;
    this.playerAvatar = opts.playerAvatar;
    this.sfxEnabled = opts.sfxEnabled;
    this.onSnapshot = opts.onSnapshot;
    this.onReaction = opts.onReaction;
    this.onCoins = opts.onCoins;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.userSelect = 'none';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xc2e4f8, 0.0085);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(68, w / Math.max(1, h), 0.1, 240);
    this.scene.add(this.camera);

    // First-person cartoon hands attached directly to camera!
    this.fpRig = buildFirstPersonHands();
    this.fpRig.rightHoldSocket.add(this.fpItemGroup);
    this.camera.add(this.fpRig.root);
    this.fpTorchLight = new THREE.PointLight(0xffa942, 0, 16, 1.5);
    this.fpTorchLight.position.set(0.35, -0.1, -0.6);
    this.camera.add(this.fpTorchLight);
    this.updatePlayerSleeveColor();

    // Environment reflections
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envTex;
      pmrem.dispose();
    } catch {
      // Optional
    }

    // Dynamic Day/Night sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: {value: new THREE.Color(0x4ba6e8)},
        bottomColor: {value: new THREE.Color(0xdcf3ff)},
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.15 + 0.1, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.72)), 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 20, 14), this.skyMat));

    this.sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(7, 16, 12),
      new THREE.MeshBasicMaterial({color: 0xfff2a8}),
    );
    this.scene.add(this.sunOrb);
    this.moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 12),
      new THREE.MeshBasicMaterial({color: 0xdceeff}),
    );
    this.scene.add(this.moonOrb);

    // Twinkling night stars
    const starCount = 240;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(0.15 + Math.random() * 0.85);
      const r = 175;
      starPos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      starPos[i * 3 + 1] = Math.cos(ph) * r;
      starPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({color: 0xffffff, size: 1.6, transparent: true, opacity: 0}),
    );
    this.scene.add(this.starPoints);

    // Lights
    this.hemiLight = new THREE.HemisphereLight(0xd8f1ff, 0x4c7c3e, 1.05);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.45);
    this.sunLight.position.set(28, 42, 22);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -45;
    this.sunLight.shadow.camera.right = 45;
    this.sunLight.shadow.camera.top = 45;
    this.sunLight.shadow.camera.bottom = -45;
    this.scene.add(this.sunLight);

    // Terrain
    this.woodTex = createCartoonWoodTexture();
    this.groundTex = createGrassGroundTexture();
    const gGeo = new THREE.PlaneGeometry(WORLD_RADIUS * 2.2, WORLD_RADIUS * 2.2, 64, 64);
    gGeo.rotateX(-Math.PI / 2);
    const gPos = gGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < gPos.count; i++) {
      const x = gPos.getX(i);
      const z = gPos.getZ(i);
      gPos.setY(i, getTerrainHeight(x, z));
    }
    gGeo.computeVertexNormals();
    const ground = new THREE.Mesh(
      gGeo,
      new THREE.MeshToonMaterial({map: this.groundTex}),
    );
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Build Smiley Buddy (toon-outlined 3D sphere, undistorted 2D face, floating hands!)
    this.buddy = buildSmileyCharacter(this.buddyColor, this.equippedHat);
    this.buddy.root.scale.setScalar(0.88);
    this.scene.add(this.buddy.root);

    // Placement ghost for building wooden walls & doors anywhere
    this.ghostWall = new THREE.Group();
    const ghostMesh = new THREE.Mesh(
      new THREE.BoxGeometry(WALL_WIDTH, WALL_HEIGHT, 0.55),
      new THREE.MeshBasicMaterial({color: 0x35e082, transparent: true, opacity: 0.45, depthWrite: false}),
    );
    ghostMesh.position.y = WALL_HEIGHT / 2;
    this.ghostWall.add(ghostMesh);
    this.ghostWall.visible = false;
    this.scene.add(this.ghostWall);

    // Bind events
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.keys.delete(e.code);
    this.onResizeBound = () => this.handleResize();
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.loadError = 'Graphics paused briefly — tap reload to jump back in!';
      this.emitSnapshot();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);

    this.emitSnapshot();
    void this.loadWorld();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private updatePlayerSleeveColor() {
    const color = this.playerAvatar === 'girl' ? 0xf25c92 : 0x2f8be6;
    this.fpRig.root.traverse((obj) => {
      if (obj.name === 'sleeveMesh' && (obj as THREE.Mesh).isMesh) {
        ((obj as THREE.Mesh).material as THREE.MeshToonMaterial).color.setHex(color);
      }
    });
    if (this.thirdCharGroup) {
      this.thirdCharGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m && m.name === 'Main') {
            m.color.setHex(color);
          }
        }
      });
    }
  }

  private async loadWorld() {
    const loader = new GLTFLoader();
    const urls: string[] = [
      ...ASSET_URLS.trees,
      ...ASSET_URLS.bushes,
      ...ASSET_URLS.rocks,
      ASSET_URLS.darkRock,
      ASSET_URLS.coalOre,
      ASSET_URLS.stump,
      ASSET_URLS.flowers,
      ASSET_URLS.grass,
      ASSET_URLS.tent,
      ASSET_URLS.bonfireUnlit,
      ASSET_URLS.bonfireLit,
      ASSET_URLS.torchLit,
      ASSET_URLS.wall,
      ASSET_URLS.door,
      ASSET_URLS.meat,
      ASSET_URLS.axe,
      ASSET_URLS.sword,
      ASSET_URLS.bow,
      ASSET_URLS.arrow,
      ASSET_URLS.toonChar,
      ...ASSET_URLS.animals.map((a) => a.url),
      ...ASSET_URLS.monsters.map((m) => m.url),
    ];

    let done = 0;
    const loadOne = (url: string) =>
      new Promise<GLTF | null>((resolve) => {
        loader.load(
          url,
          (g) => {
            done += 1;
            this.loadProgress = Math.round((done / urls.length) * 100);
            this.emitSnapshot();
            this.templates.set(url, g);
            resolve(g);
          },
          undefined,
          () => {
            done += 1;
            this.loadProgress = Math.round((done / urls.length) * 100);
            this.emitSnapshot();
            resolve(null);
          },
        );
      });

    await Promise.all(urls.map(loadOne));
    if (this.disposed) return;

    this.mountThirdPersonChar();
    this.buildCampsite();
    this.scatterForestAndCoalZones();
    this.spawnAnimals();
    this.rebuildFirstPersonItem();

    this.isReady = true;
    this.loadProgress = 100;
    this.totalEntities =
      this.resources.length + this.animals.length + this.campfires.length;
    this.emitSnapshot();
  }

  private mountThirdPersonChar() {
    const gltf = this.templates.get(ASSET_URLS.toonChar);
    if (!gltf) return;
    const cloned = cloneSkeleton(gltf.scene);
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const sz = new THREE.Vector3();
    const ct = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(ct);
    const s = 2.0 / Math.max(0.001, sz.y);
    cloned.scale.multiplyScalar(s);
    cloned.position.set(-ct.x * s, -box.min.y * s, -ct.z * s);
    cloned.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        const m = c as THREE.Mesh;
        m.castShadow = !this.isSoftwareGl;
        if (m.material) {
          m.material = (m.material as THREE.Material).clone();
        }
        if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
          m.frustumCulled = false;
        }
      }
    });

    const wrap = new THREE.Group();
    wrap.add(cloned);
    wrap.visible = this.cameraMode === 'third';
    this.scene.add(wrap);
    this.thirdCharGroup = wrap;
    this.updatePlayerSleeveColor();

    // Real embedded skeletal animations from toon_char.glb!
    const mixer = new THREE.AnimationMixer(cloned);
    this.thirdCharMixer = mixer;
    for (const clip of gltf.animations) {
      const short = clip.name.split('|').pop() || clip.name;
      this.thirdActions.set(short, mixer.clipAction(clip));
    }
    this.playThirdAnim('Idle');
  }

  private playThirdAnim(name: string, fade = 0.18) {
    const next = this.thirdActions.get(name);
    if (!next || next === this.thirdActiveAction) return;
    next.reset().fadeIn(fade).play();
    if (this.thirdActiveAction) this.thirdActiveAction.fadeOut(fade);
    this.thirdActiveAction = next;
  }

  private normalizeClone(src: THREE.Object3D, targetMax: number): THREE.Group {
    const wrap = new THREE.Group();
    const clone = src.clone(true);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const sz = new THREE.Vector3();
    const ct = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(ct);
    const maxDim = Math.max(0.001, sz.x, sz.y, sz.z);
    const s = targetMax / maxDim;
    clone.scale.multiplyScalar(s);
    clone.position.set(-ct.x * s, -box.min.y * s, -ct.z * s);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.castShadow = !this.isSoftwareGl;
        m.receiveShadow = true;
      }
    });
    wrap.add(clone);
    return wrap;
  }

  private buildCampsite() {
    // Cozy starter tent
    const tentGltf = this.templates.get(ASSET_URLS.tent);
    if (tentGltf) {
      const tent = this.normalizeClone(tentGltf.scene, 6.2);
      tent.position.set(-5.8, getTerrainHeight(-5.8, -4.5), -4.5);
      tent.rotation.y = 0.6;
      this.scene.add(tent);
    }
    // Starter UNLIT campfire in the center — player must gather Wood & Coal to light it!
    this.placeCampfire(0, 0, false);

    // Subtle ground dirt circle around camp
    const campPad = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 24),
      new THREE.MeshToonMaterial({color: 0x8f7454}),
    );
    campPad.rotation.x = -Math.PI / 2;
    campPad.position.y = getTerrainHeight(0, 0) + 0.04;
    campPad.receiveShadow = true;
    this.scene.add(campPad);
  }

  private placeCampfire(x: number, z: number, startLit: boolean) {
    const y = getTerrainHeight(x, z);
    const unlitGltf = this.templates.get(ASSET_URLS.bonfireUnlit);
    const litGltf = this.templates.get(ASSET_URLS.bonfireLit);
    const meshUnlit = unlitGltf
      ? this.normalizeClone(unlitGltf.scene, 2.2)
      : new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.35, 8), new THREE.MeshToonMaterial({color: 0x3b3532}));
    const meshLit = litGltf
      ? this.normalizeClone(litGltf.scene, 2.45)
      : new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.4, 8), new THREE.MeshBasicMaterial({color: 0xff8c24}));

    meshUnlit.position.set(x, y, z);
    meshLit.position.set(x, y, z);
    meshUnlit.visible = !startLit;
    meshLit.visible = startLit;
    this.scene.add(meshUnlit);
    this.scene.add(meshLit);

    const light = new THREE.PointLight(0xff9b36, startLit ? 14 : 0, 26, 1.4);
    light.position.set(x, y + 1.5, z);
    this.scene.add(light);

    this.campfires.push({
      x,
      z,
      y,
      lit: startLit,
      fuel: startLit ? 85 : 0,
      meshUnlit,
      meshLit,
      light,
    });
  }

  private scatterForestAndCoalZones() {
    // 3 distinct Dark Stony Coal Caves / Quarry zones around the forest!
    this.coalZones = [
      {x: 34, z: -26, label: 'East Coal Rocks'},
      {x: -36, z: -20, label: 'West Coal Ridge'},
      {x: 10, z: 40, label: 'South Stone Quarry'},
    ];

    for (const cz of this.coalZones) {
      // Dark rocky ground patch so player immediately recognizes coal areas!
      const patch = new THREE.Mesh(
        new THREE.CircleGeometry(12.5, 22),
        new THREE.MeshToonMaterial({color: 0x3d4048}),
      );
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(cz.x, getTerrainHeight(cz.x, cz.z) + 0.08, cz.z);
      patch.receiveShadow = true;
      this.scene.add(patch);

      // Large dark backdrop boulders framing the stony zone
      const darkGltf = this.templates.get(ASSET_URLS.darkRock);
      if (darkGltf) {
        for (let b = 0; b < 5; b++) {
          const ang = (b / 5) * Math.PI * 2 + Math.random() * 0.4;
          const bx = cz.x + Math.cos(ang) * (8 + Math.random() * 3.5);
          const bz = cz.z + Math.sin(ang) * (8 + Math.random() * 3.5);
          const boulder = this.normalizeClone(darkGltf.scene, 4.5 + Math.random() * 2.5);
          boulder.position.set(bx, getTerrainHeight(bx, bz) - 0.3, bz);
          boulder.rotation.y = Math.random() * Math.PI * 2;
          boulder.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
              if (m?.color) m.color.setHex(0x3a3e46);
            }
          });
          this.scene.add(boulder);
        }
      }

      // Mineable shimmering Coal Ore veins right inside the dark stony zone!
      const oreGltf = this.templates.get(ASSET_URLS.coalOre);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.3;
        const r = 2.5 + Math.random() * 6.2;
        const ox = cz.x + Math.cos(ang) * r;
        const oz = cz.z + Math.sin(ang) * r;
        const oy = getTerrainHeight(ox, oz);
        const mesh = oreGltf
          ? this.normalizeClone(oreGltf.scene, 2.2 + Math.random() * 0.7)
          : new THREE.Mesh(
              new THREE.DodecahedronGeometry(1.05, 0),
              new THREE.MeshStandardMaterial({color: 0x22262e, roughness: 0.35, metalness: 0.4}),
            );
        mesh.position.set(ox, oy, oz);
        mesh.rotation.y = Math.random() * Math.PI * 2;
        // Tint crystals glossy obsidian coal with subtle silver-blue rim so it pops in dark areas!
        mesh.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
            mat.color.setHex(mat.name === 'Pink' ? 0x191d24 : 0x525761);
            mat.roughness = mat.name === 'Pink' ? 0.25 : 0.78;
            mat.metalness = mat.name === 'Pink' ? 0.5 : 0.1;
            if (mat.name === 'Pink') {
              mat.emissive.setHex(0x1e2c3a);
              mat.emissiveIntensity = 0.55;
            }
            (o as THREE.Mesh).material = mat;
          }
        });
        this.scene.add(mesh);
        this.resources.push({
          id: this.nextId++,
          kind: 'coal',
          x: ox,
          z: oz,
          y: oy,
          hp: 45,
          maxHp: 45,
          radius: 1.5,
          mesh,
          shakeTimer: 0,
          alive: true,
          respawnAt: 0,
        });
      }
    }

    // Forest choppable Trees (plenty around camp so player can immediately start gathering Wood!)
    const treeUrls = ASSET_URLS.trees.filter((u) => this.templates.has(u));
    const treeCount = 72;
    for (let i = 0; i < treeCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 58;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      // Keep coal zones clear of trees
      if (this.coalZones.some((cz) => Math.hypot(tx - cz.x, tz - cz.z) < 13.5)) continue;
      if (this.resources.some((r) => Math.hypot(tx - r.x, tz - r.z) < 4.4)) continue;
      const ty = getTerrainHeight(tx, tz);
      const url = treeUrls[Math.floor(Math.random() * treeUrls.length)];
      const gltf = url ? this.templates.get(url) : null;
      const mesh = gltf
        ? this.normalizeClone(gltf.scene, 7.6 + Math.random() * 3.8)
        : new THREE.Mesh(new THREE.ConeGeometry(2, 6, 7), new THREE.MeshToonMaterial({color: 0x3b7e3c}));
      mesh.position.set(tx, ty, tz);
      mesh.rotation.y = Math.random() * Math.PI * 2;
      this.scene.add(mesh);
      this.resources.push({
        id: this.nextId++,
        kind: 'tree',
        x: tx,
        z: tz,
        y: ty,
        hp: 36,
        maxHp: 36,
        radius: 1.35,
        mesh,
        shakeTimer: 0,
        alive: true,
        respawnAt: 0,
      });
    }

    // Scattered Stone rocks (mineable for Stone — right near camp too so crafting Pickaxe/Axe is fast!)
    const rockUrls = ASSET_URLS.rocks.filter((u) => this.templates.has(u));
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = i < 6 ? 11 + Math.random() * 8 : 16 + Math.random() * 50;
      const rx = Math.cos(ang) * dist;
      const rz = Math.sin(ang) * dist;
      if (this.resources.some((r) => Math.hypot(rx - r.x, rz - r.z) < 3.6)) continue;
      const ry = getTerrainHeight(rx, rz);
      const url = rockUrls[Math.floor(Math.random() * rockUrls.length)];
      const gltf = url ? this.templates.get(url) : null;
      const mesh = gltf
        ? this.normalizeClone(gltf.scene, 2.0 + Math.random() * 1.1)
        : new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshToonMaterial({color: 0x7c858f}));
      mesh.position.set(rx, ry, rz);
      mesh.rotation.y = Math.random() * Math.PI * 2;
      this.scene.add(mesh);
      this.resources.push({
        id: this.nextId++,
        kind: 'rock',
        x: rx,
        z: rz,
        y: ry,
        hp: 36,
        maxHp: 36,
        radius: 1.35,
        mesh,
        shakeTimer: 0,
        alive: true,
        respawnAt: 0,
      });
    }

    // Cozy ambient flowers, bushes & grass tufts (zero collisions!)
    const flowerGltf = this.templates.get(ASSET_URLS.flowers);
    const bushGltf = this.templates.get(ASSET_URLS.bushes[1]);
    if (flowerGltf) {
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 9 + Math.random() * 44;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        const m = this.normalizeClone(flowerGltf.scene, 1.3);
        m.position.set(x, getTerrainHeight(x, z), z);
        this.scene.add(m);
      }
    }
    if (bushGltf) {
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 14 + Math.random() * 44;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        if (this.coalZones.some((cz) => Math.hypot(x - cz.x, z - cz.z) < 12)) continue;
        const m = this.normalizeClone(bushGltf.scene, 1.75);
        m.position.set(x, getTerrainHeight(x, z), z);
        this.scene.add(m);
      }
    }
  }

  private spawnAnimals() {
    const plan = [
      {id: 'deer', x: -12, z: 14},
      {id: 'deer', x: 18, z: 10},
      {id: 'deer', x: -24, z: -8},
      {id: 'stag', x: 20, z: -18},
      {id: 'fox', x: -14, z: -22},
      {id: 'fox', x: 12, z: 24},
      {id: 'shiba', x: -8, z: 16},
      {id: 'shiba', x: 10, z: -10},
      {id: 'cow', x: -20, z: 18},
      {id: 'cow', x: 26, z: 2},
    ];
    for (const p of plan) {
      this.spawnOneAnimal(p.id, p.x, p.z);
    }
  }

  private spawnOneAnimal(specId: string, x: number, z: number) {
    const spec = ASSET_URLS.animals.find((a) => a.id === specId) || ASSET_URLS.animals[0];
    const gltf = this.templates.get(spec.url);
    if (!gltf) return;
    const mesh = cloneSkeleton(gltf.scene) as THREE.Group;
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    const sz = new THREE.Vector3();
    const ct = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(ct);
    const scale = spec.scale / Math.max(0.001, Math.max(sz.x, sz.y, sz.z));
    mesh.scale.multiplyScalar(scale);
    mesh.position.set(x, getTerrainHeight(x, z) - box.min.y * scale, z);
    mesh.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.castShadow = !this.isSoftwareGl;
        if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
      }
    });

    const heartIcon = makeFloatingHeart();
    heartIcon.position.set(0, sz.y * 1.15, 0);
    heartIcon.visible = false;
    mesh.add(heartIcon);

    this.scene.add(mesh);
    const mixer = new THREE.AnimationMixer(mesh);
    const findClip = (re: RegExp) => gltf.animations.find((c) => re.test(c.name));
    const idleClip = findClip(/idle/i) || gltf.animations[0];
    const walkClip = findClip(/walk/i) || idleClip;
    const runClip = findClip(/gallop|run/i) || walkClip;
    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const runAction = runClip ? mixer.clipAction(runClip) : null;
    idleAction?.play();

    this.animals.push({
      id: this.nextId++,
      species: spec.id,
      label: spec.label,
      mesh,
      mixer,
      idleAction,
      walkAction,
      runAction,
      activeAction: idleAction,
      x,
      z,
      yaw: Math.random() * Math.PI * 2,
      targetX: x,
      targetZ: z,
      hp: spec.hp,
      maxHp: spec.hp,
      meatYield: spec.meat,
      state: 'idle',
      timer: 1 + Math.random() * 4,
      walkSpeed: spec.speed,
      runSpeed: spec.runSpeed,
      tamed: false,
      hitFlash: 0,
      heartIcon,
    });
  }

  private spawnNightMonster() {
    if (this.monsters.length >= 6) return;
    const spec = ASSET_URLS.monsters[Math.floor(Math.random() * ASSET_URLS.monsters.length)];
    const gltf = this.templates.get(spec.url);
    if (!gltf) return;
    const ang = Math.random() * Math.PI * 2;
    const dist = 26 + Math.random() * 18;
    const x = THREE.MathUtils.clamp(this.px + Math.cos(ang) * dist, -PLAY_RADIUS + 4, PLAY_RADIUS - 4);
    const z = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * dist, -PLAY_RADIUS + 4, PLAY_RADIUS - 4);

    const mesh = cloneSkeleton(gltf.scene) as THREE.Group;
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const scale = spec.scale / Math.max(0.001, Math.max(sz.x, sz.y, sz.z));
    mesh.scale.multiplyScalar(scale);
    mesh.position.set(x, getTerrainHeight(x, z) - box.min.y * scale, z);
    mesh.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
      }
    });
    this.scene.add(mesh);

    const mixer = new THREE.AnimationMixer(mesh);
    const findClip = (re: RegExp) => gltf.animations.find((c) => re.test(c.name));
    const idleClip = findClip(/idle/i) || gltf.animations[0];
    const walkClip = findClip(/walk/i) || idleClip;
    const attackClip = findClip(/attack|bite/i) || walkClip;
    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const attackAction = attackClip ? mixer.clipAction(attackClip) : null;
    walkAction?.play();

    this.monsters.push({
      id: this.nextId++,
      label: spec.label,
      mesh,
      mixer,
      idleAction,
      walkAction,
      attackAction,
      activeAction: walkAction,
      x,
      z,
      yaw: 0,
      hp: spec.hp,
      dmg: spec.dmg,
      speed: spec.speed,
      attackCd: 1.0,
      hitFlash: 0,
    });
  }

  private setAnim(
    mixerTarget: {activeAction: THREE.AnimationAction | null},
    next: THREE.AnimationAction | null,
  ) {
    if (!next || next === mixerTarget.activeAction) return;
    next.reset().fadeIn(0.2).play();
    if (mixerTarget.activeAction) mixerTarget.activeAction.fadeOut(0.2);
    mixerTarget.activeAction = next;
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count = 8) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, 0.16),
        new THREE.MeshBasicMaterial({color}),
      );
      m.position.set(x, y, z);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          2.5 + Math.random() * 4.5,
          (Math.random() - 0.5) * 6,
        ),
        life: 0.65,
        maxLife: 0.65,
      });
    }
  }

  private rebuildFirstPersonItem() {
    while (this.fpItemGroup.children.length > 0) {
      this.fpItemGroup.remove(this.fpItemGroup.children[0]);
    }
    this.fpTorchLight.intensity = 0;

    const slot = this.activeSlot;
    if (slot === 'hands') return;

    if (slot === 'pickaxe') {
      const p = buildCartoonPickaxe();
      p.scale.setScalar(0.55);
      p.rotation.set(0.25, -Math.PI * 0.48, -0.1);
      p.position.set(0.02, -0.06, -0.1);
      this.fpItemGroup.add(p);
    } else if (slot === 'torch') {
      const t = buildHandheldTorch();
      t.scale.setScalar(0.62);
      t.position.set(0.02, -0.08, -0.12);
      this.fpItemGroup.add(t);
      this.fpTorchLight.intensity = 10;
    } else if (slot === 'axe') {
      const g = this.templates.get(ASSET_URLS.axe);
      if (g) {
        const m = this.normalizeClone(g.scene, 0.68);
        m.rotation.set(0.15, Math.PI * 0.52, -0.12);
        m.position.set(0.02, -0.08, -0.12);
        this.fpItemGroup.add(m);
      }
    } else if (slot === 'sword') {
      const g = this.templates.get(ASSET_URLS.sword);
      if (g) {
        const m = this.normalizeClone(g.scene, 0.85);
        m.rotation.set(0.22, 0, -0.15);
        m.position.set(0.02, -0.04, -0.12);
        this.fpItemGroup.add(m);
      }
    } else if (slot === 'bow') {
      const g = this.templates.get(ASSET_URLS.bow);
      if (g) {
        const m = this.normalizeClone(g.scene, 0.72);
        m.rotation.set(0.05, Math.PI * 0.5, 0.25);
        m.position.set(-0.08, 0.02, -0.18);
        this.fpItemGroup.add(m);
      }
    } else if (slot === 'raw_meat' || slot === 'cooked_meat') {
      const g = this.templates.get(ASSET_URLS.meat);
      if (g) {
        const m = this.normalizeClone(g.scene, 0.36);
        m.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
            if (mat.name === 'Brown' || !mat.name) {
              mat.color.setHex(slot === 'raw_meat' ? 0xe06a6e : 0xa65a24);
            }
            (o as THREE.Mesh).material = mat;
          }
        });
        m.rotation.set(0.5, 0.4, -0.35);
        m.position.set(0, 0.02, -0.06);
        this.fpItemGroup.add(m);
      }
    } else if (slot === 'wall' || slot === 'door' || slot === 'campfire') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.18, 0.06),
        new THREE.MeshToonMaterial({
          map: slot === 'campfire' ? undefined : this.woodTex,
          color: slot === 'campfire' ? 0xff9234 : slot === 'door' ? 0x875126 : 0xffffff,
        }),
      );
      box.position.set(0.02, 0.02, -0.06);
      box.rotation.set(0.2, -0.4, 0.08);
      this.fpItemGroup.add(box);
    }
  }

  private createStructureMesh(kind: 'wall' | 'door'): {group: THREE.Group; doorPivot?: THREE.Group} {
    const group = new THREE.Group();
    if (kind === 'wall') {
      const wallGltf = this.templates.get(ASSET_URLS.wall);
      const wallMat = new THREE.MeshToonMaterial({map: this.woodTex});
      if (wallGltf) {
        const raw = wallGltf.scene.clone(true);
        raw.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(raw);
        const sz = new THREE.Vector3();
        const ct = new THREE.Vector3();
        box.getSize(sz);
        box.getCenter(ct);
        raw.scale.set(
          WALL_WIDTH / Math.max(0.001, sz.x),
          WALL_HEIGHT / Math.max(0.001, sz.y),
          0.55 / Math.max(0.001, sz.z),
        );
        raw.position.set(
          -ct.x * raw.scale.x,
          -box.min.y * raw.scale.y,
          -ct.z * raw.scale.z,
        );
        raw.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const m = o as THREE.Mesh;
            m.material = wallMat;
            m.castShadow = !this.isSoftwareGl;
            m.receiveShadow = true;
          }
        });
        group.add(raw);
      } else {
        const m = new THREE.Mesh(new THREE.BoxGeometry(WALL_WIDTH, WALL_HEIGHT, 0.55), wallMat);
        m.position.y = WALL_HEIGHT / 2;
        group.add(m);
      }
      // Cute timber cap along top for cozy cartoon silhouette!
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(WALL_WIDTH + 0.16, 0.22, 0.72),
        new THREE.MeshToonMaterial({color: 0x6f401b}),
      );
      cap.position.y = WALL_HEIGHT + 0.05;
      group.add(cap);
      return {group};
    }

    // Wooden Doorway + hinged animated cartoony WoodDoor.glb!
    const frameMat = new THREE.MeshToonMaterial({color: 0x6b3e1b});
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.15, WALL_HEIGHT, 0.62), new THREE.MeshToonMaterial({map: this.woodTex}));
    pillarL.position.set(-1.52, WALL_HEIGHT / 2, 0);
    group.add(pillarL);
    const pillarR = pillarL.clone();
    pillarR.position.x = 1.52;
    group.add(pillarR);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(WALL_WIDTH + 0.1, 0.62, 0.68), frameMat);
    lintel.position.set(0, WALL_HEIGHT - 0.22, 0);
    group.add(lintel);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.92, 0, 0);
    const doorGltf = this.templates.get(ASSET_URLS.door);
    if (doorGltf) {
      const dm = doorGltf.scene.clone(true);
      dm.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(dm);
      const sz = new THREE.Vector3();
      const ct = new THREE.Vector3();
      box.getSize(sz);
      box.getCenter(ct);
      dm.scale.set(
        1.85 / Math.max(0.001, sz.x),
        (WALL_HEIGHT - 0.5) / Math.max(0.001, sz.y),
        0.24 / Math.max(0.001, sz.z),
      );
      dm.position.set(0.92 - ct.x * dm.scale.x, -box.min.y * dm.scale.y, -ct.z * dm.scale.z);
      doorPivot.add(dm);
    } else {
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, WALL_HEIGHT - 0.52, 0.22),
        new THREE.MeshToonMaterial({color: 0x8d5225}),
      );
      leaf.position.set(0.92, (WALL_HEIGHT - 0.52) / 2, 0);
      doorPivot.add(leaf);
    }
    group.add(doorPivot);
    return {group, doorPivot};
  }

  private getForwardDir(out = new THREE.Vector3()): THREE.Vector3 {
    out.set(-Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), -Math.cos(this.camYaw) * Math.cos(this.camPitch));
    return out.normalize();
  }

  private computePlacementSpot(): {x: number; z: number; y: number; yaw: number; valid: boolean} {
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    // Gentle 2.1m grid + 90-degree angle snapping so walls connect effortlessly into square shelters!
    const rawX = this.px + fwdX * 5.2;
    const rawZ = this.pz + fwdZ * 5.2;
    const x = Math.round(rawX / 2.1) * 2.1;
    const z = Math.round(rawZ / 2.1) * 2.1;
    const yaw = Math.round(this.camYaw / (Math.PI / 2)) * (Math.PI / 2);
    const y = getTerrainHeight(x, z);
    const tooClose = this.structures.some((s) => Math.hypot(s.x - x, s.z - z) < 2.2);
    return {x, z, y, yaw, valid: !tooClose && Math.hypot(x, z) < PLAY_RADIUS - 3};
  }

  public tryPlaceStructure(): boolean {
    const slot = this.activeSlot;
    if (slot === 'campfire' && this.inventory.campfires > 0) {
      const p = this.computePlacementSpot();
      if (!p.valid) return false;
      this.inventory.campfires -= 1;
      this.placeCampfire(p.x, p.z, true);
      if (this.sfxEnabled) playSparkleSfx();
      this.statusLine = 'Placed a blazing campfire in your base!';
      this.lastEvent = 'Placed a new campfire';
      if (this.inventory.campfires <= 0) this.selectSlot('hands');
      this.emitSnapshot();
      return true;
    }

    const kind: 'wall' | 'door' | null =
      slot === 'wall' && this.inventory.walls > 0
        ? 'wall'
        : slot === 'door' && this.inventory.doors > 0
          ? 'door'
          : null;
    if (!kind) return false;

    const p = this.computePlacementSpot();
    if (!p.valid) {
      this.statusLine = 'Too close to another wall—aim slightly to the side!';
      this.emitSnapshot();
      return false;
    }

    const built = this.createStructureMesh(kind);
    built.group.position.set(p.x, p.y, p.z);
    built.group.rotation.y = p.yaw;
    this.scene.add(built.group);
    this.structures.push({
      id: this.nextId++,
      kind,
      x: p.x,
      z: p.z,
      y: p.y,
      yaw: p.yaw,
      group: built.group,
      doorPivot: built.doorPivot,
      isOpen: false,
      openProgress: 0,
    });
    if (kind === 'wall') this.inventory.walls -= 1;
    else this.inventory.doors -= 1;

    if (this.sfxEnabled) playPopSfx();
    this.spawnBurst(p.x, p.y + 1.5, p.z, 0xb8814a, 9);
    this.onCoins?.(5, kind === 'door' ? 'Built Wood Door' : 'Built Wood Wall');
    this.statusLine =
      kind === 'door'
        ? 'Placed a Wood Door! Press E near it to open or close.'
        : 'Placed a Wood Wall! Monsters cannot walk through walls.';
    this.lastEvent = `Built a wooden ${kind}`;
    const total = this.structures.length;
    if (total === 1) {
      this.onReaction(
        `WHOA, look at that shelter coming together! Build a few more walls and a door before nightfall!`,
        'excited',
        'cheer',
      );
    }
    if ((kind === 'wall' && this.inventory.walls <= 0) || (kind === 'door' && this.inventory.doors <= 0)) {
      this.buildMode = false;
      this.selectSlot('hands');
    }
    this.emitSnapshot();
    return true;
  }

  public craft(recipeId: CraftRecipe['id']): boolean {
    const r = CRAFT_RECIPES.find((x) => x.id === recipeId);
    if (!r) return false;
    const inv = this.inventory;
    if (
      (r.cost.wood || 0) > inv.wood ||
      (r.cost.stone || 0) > inv.stone ||
      (r.cost.coal || 0) > inv.coal
    ) {
      this.statusLine = 'Need more resources to craft that!';
      this.emitSnapshot();
      return false;
    }
    inv.wood -= r.cost.wood || 0;
    inv.stone -= r.cost.stone || 0;
    inv.coal -= r.cost.coal || 0;

    if (recipeId === 'axe') {
      inv.hasAxe = true;
      this.selectSlot('axe');
    } else if (recipeId === 'pickaxe') {
      inv.hasPickaxe = true;
      this.selectSlot('pickaxe');
    } else if (recipeId === 'sword') {
      inv.hasSword = true;
      this.selectSlot('sword');
    } else if (recipeId === 'bow') {
      inv.hasBow = true;
      inv.arrows += 8;
      this.selectSlot('bow');
    } else if (recipeId === 'arrows') {
      inv.arrows += 6;
    } else if (recipeId === 'torch') {
      inv.hasTorch = true;
      this.selectSlot('torch');
    } else if (recipeId === 'wall') {
      inv.walls += 1;
      this.selectSlot('wall');
    } else if (recipeId === 'door') {
      inv.doors += 1;
      this.selectSlot('door');
    } else if (recipeId === 'campfire') {
      inv.campfires += 1;
      this.selectSlot('campfire');
    }

    if (this.sfxEnabled) playSparkleSfx();
    this.onCoins?.(8, `Crafted ${r.label}`);
    this.statusLine = `Crafted ${r.label}!`;
    this.lastEvent = `Crafted a ${r.label}`;
    this.bCheerTimer = 1.1;
    this.emitSnapshot();
    return true;
  }

  public selectSlot(slot: ToolSlotId) {
    this.activeSlot = slot;
    this.buildMode = slot === 'wall' || slot === 'door' || slot === 'campfire';
    this.rebuildFirstPersonItem();
    this.emitSnapshot();
  }

  public toggleCameraMode() {
    this.cameraMode = this.cameraMode === 'first' ? 'third' : 'first';
    this.fpRig.root.visible = this.cameraMode === 'first';
    if (this.thirdCharGroup) {
      this.thirdCharGroup.visible = this.cameraMode === 'third';
    }
    this.statusLine =
      this.cameraMode === 'first'
        ? 'First-person mode: see your hands & tools!'
        : 'Third-person mode: animated cartoon adventurer!';
    this.emitSnapshot();
  }

  public triggerPrimaryAction() {
    if (this.isDead) {
      this.respawn();
      return;
    }
    if (this.buildMode) {
      this.tryPlaceStructure();
      return;
    }
    if (this.activeSlot === 'raw_meat' && this.inventory.rawMeat > 0) {
      this.eatMeat('raw');
      return;
    }
    if (this.activeSlot === 'cooked_meat' && this.inventory.cookedMeat > 0) {
      this.eatMeat('cooked');
      return;
    }
    if (this.swingCooldown > 0) return;

    this.swingTimer = 0.34;
    this.swingCooldown = 0.38;
    if (this.thirdCharGroup && this.cameraMode === 'third') {
      this.playThirdAnim('Punch', 0.08);
    }

    if (this.activeSlot === 'bow' && this.inventory.hasBow && this.inventory.arrows > 0) {
      this.fireArrow();
      return;
    }

    const fwd = this.getForwardDir();
    // 1. Check Night Monsters in melee range
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      const dx = m.x - this.px;
      const dz = m.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.6) {
        const dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.01, dist);
        if (dot > 0.25 || dist < 2.1) {
          const dmg =
            this.activeSlot === 'sword'
              ? 30
              : this.activeSlot === 'axe'
                ? 22
                : this.activeSlot === 'pickaxe'
                  ? 16
                  : 10;
          this.damageMonster(i, dmg);
          return;
        }
      }
    }

    // 2. Check Wild Animals for hunting!
    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i];
      if (a.tamed) continue;
      const dx = a.x - this.px;
      const dz = a.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5) {
        const dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.01, dist);
        if (dot > 0.2 || dist < 2.0) {
          const dmg =
            this.activeSlot === 'sword'
              ? 28
              : this.activeSlot === 'axe'
                ? 20
                : 11;
          this.damageAnimal(i, dmg);
          return;
        }
      }
    }

    // 3. Check Trees / Coal Ore / Stone Rocks!
    let best: ResourceNode | null = null;
    let bestD = 5.4;
    for (const r of this.resources) {
      if (!r.alive) continue;
      const dx = r.x - this.px;
      const dz = r.z - this.pz;
      const d = Math.hypot(dx, dz);
      if (d < bestD) {
        const dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.01, d);
        if (dot > 0.28 || d < 2.4) {
          bestD = d;
          best = r;
        }
      }
    }

    if (best) {
      let dmg = 9;
      if (best.kind === 'tree' && this.activeSlot === 'axe') dmg = 26;
      if ((best.kind === 'coal' || best.kind === 'rock') && this.activeSlot === 'pickaxe') dmg = 26;
      best.hp -= dmg;
      best.shakeTimer = 0.22;
      this.spawnBurst(
        best.x,
        best.y + (best.kind === 'tree' ? 2.1 : 1.0),
        best.z,
        best.kind === 'tree' ? 0x8b5a2b : best.kind === 'coal' ? 0x20252d : 0x9aa2ab,
        6,
      );
      if (this.sfxEnabled) playPopSfx();
      if (best.hp <= 0) {
        best.alive = false;
        best.mesh.visible = false;
        best.respawnAt = this.elapsed + 55;
        if (best.kind === 'tree') {
          const yieldAmt = this.activeSlot === 'axe' ? 3 : 2;
          this.inventory.wood += yieldAmt;
          this.statusLine = `+${yieldAmt} Wood! (Total: ${this.inventory.wood})`;
          this.lastEvent = `Chopped down a tree for ${yieldAmt} wood`;
        } else if (best.kind === 'coal') {
          const coalAmt = this.activeSlot === 'pickaxe' ? 3 : 1;
          const stoneAmt = this.activeSlot === 'pickaxe' ? 2 : 1;
          this.inventory.coal += coalAmt;
          this.inventory.stone += stoneAmt;
          this.statusLine = `+${coalAmt} Coal & +${stoneAmt} Stone!`;
          this.lastEvent = `Mined ${coalAmt} coal and ${stoneAmt} stone`;
        } else {
          const stoneAmt = this.activeSlot === 'pickaxe' ? 3 : 2;
          this.inventory.stone += stoneAmt;
          this.statusLine = `+${stoneAmt} Stone!`;
          this.lastEvent = `Mined ${stoneAmt} stone`;
        }
        this.onCoins?.(4, 'Gathered resource');
        this.emitSnapshot();
      } else {
        this.statusLine =
          best.kind === 'tree'
            ? this.activeSlot === 'axe'
              ? 'Chopping tree with Axe...'
              : 'Tip: Craft a Wood Axe to chop 3× faster!'
            : this.activeSlot === 'pickaxe'
              ? `Mining ${best.kind} with Pickaxe...`
              : `Tip: Craft a Pickaxe to mine ${best.kind} 3× faster!`;
        this.emitSnapshot();
      }
      return;
    }

    if (this.sfxEnabled) playWhooshSfx();
  }

  private damageAnimal(idx: number, dmg: number) {
    const a = this.animals[idx];
    a.hp -= dmg;
    a.hitFlash = 0.25;
    a.state = 'flee';
    a.timer = 4.0;
    const dx = a.x - this.px;
    const dz = a.z - this.pz;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    a.targetX = THREE.MathUtils.clamp(a.x + (dx / len) * 20, -PLAY_RADIUS + 6, PLAY_RADIUS - 6);
    a.targetZ = THREE.MathUtils.clamp(a.z + (dz / len) * 20, -PLAY_RADIUS + 6, PLAY_RADIUS - 6);
    this.setAnim(a, a.runAction);
    this.spawnBurst(a.x, getTerrainHeight(a.x, a.z) + 1.0, a.z, 0xe05c5c, 6);
    if (this.sfxEnabled) playPopSfx();

    if (a.hp <= 0) {
      this.scene.remove(a.mesh);
      this.animals.splice(idx, 1);
      this.inventory.rawMeat += a.meatYield;
      this.statusLine = `Got +${a.meatYield} Raw Meat! Cook it at a LIT campfire!`;
      this.lastEvent = `Hunted a ${a.label} for ${a.meatYield} raw meat`;
      this.onCoins?.(8, `Hunted ${a.label}`);
      // Respawn a replacement wildlife animal in the far forest so world stays alive!
      const ra = Math.random() * Math.PI * 2;
      this.spawnOneAnimal(a.species, Math.cos(ra) * 44, Math.sin(ra) * 44);
      this.emitSnapshot();
    }
  }

  private damageMonster(idx: number, dmg: number) {
    const m = this.monsters[idx];
    m.hp -= dmg;
    m.hitFlash = 0.22;
    this.spawnBurst(m.x, getTerrainHeight(m.x, m.z) + 1.2, m.z, 0x9b5de5, 7);
    if (this.sfxEnabled) playCartoonSfx('boing');
    if (m.hp <= 0) {
      this.scene.remove(m.mesh);
      this.monsters.splice(idx, 1);
      this.kills += 1;
      this.onCoins?.(15, `Defeated ${m.label}!`);
      this.statusLine = `Defeated ${m.label}! +15 coins!`;
      this.lastEvent = `Defeated a ${m.label}`;
      this.bCheerTimer = 1.0;
      this.emitSnapshot();
    }
  }

  private fireArrow() {
    this.inventory.arrows -= 1;
    const fwd = this.getForwardDir();
    const gltf = this.templates.get(ASSET_URLS.arrow);
    const mesh = gltf
      ? this.normalizeClone(gltf.scene, 1.35)
      : new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), new THREE.MeshBasicMaterial({color: 0xd9a05b}));
    const start = this.camera.position.clone().addScaledVector(fwd, 0.9);
    mesh.position.copy(start);
    mesh.lookAt(start.clone().add(fwd));
    this.scene.add(mesh);
    this.arrows.push({mesh, pos: start, vel: fwd.clone().multiplyScalar(38), life: 3.2});
    if (this.sfxEnabled) playWhooshSfx();
    this.emitSnapshot();
  }

  private eatMeat(kind: 'raw' | 'cooked') {
    if (kind === 'cooked' && this.inventory.cookedMeat > 0) {
      this.inventory.cookedMeat -= 1;
      this.hunger = Math.min(100, this.hunger + 42);
      this.health = Math.min(this.maxHealth, this.health + 24);
      this.statusLine = 'Yum! Sizzling Cooked Meat restored +42 Hunger & +24 HP!';
      if (this.sfxEnabled) playSparkleSfx();
      if (this.inventory.cookedMeat <= 0) this.selectSlot('hands');
    } else if (kind === 'raw' && this.inventory.rawMeat > 0) {
      this.inventory.rawMeat -= 1;
      this.hunger = Math.min(100, this.hunger + 16);
      this.health = Math.min(this.maxHealth, this.health + 4);
      this.statusLine = 'Ate Raw Meat (+16 Hunger). Cooking it at a lit campfire is WAY better!';
      if (this.sfxEnabled) playPopSfx();
      if (this.inventory.rawMeat <= 0) this.selectSlot('hands');
    }
    this.emitSnapshot();
  }

  public feedSmiley() {
    if (this.inventory.cookedMeat > 0) {
      this.inventory.cookedMeat -= 1;
      this.buddyHunger = Math.min(100, this.buddyHunger + 50);
      this.buddyHealth = Math.min(100, this.buddyHealth + 25);
      this.bCheerTimer = 1.4;
      this.bvy = 7.5;
      this.statusLine = `Fed ${this.buddyName} Cooked Meat!`;
      this.onReaction(`OM NOM NOM! That cooked meat was AMAZING—best chef ever!!`, 'excited', 'cheer');
    } else if (this.inventory.rawMeat > 0) {
      this.inventory.rawMeat -= 1;
      this.buddyHunger = Math.min(100, this.buddyHunger + 24);
      this.bCheerTimer = 1.0;
      this.statusLine = `Fed ${this.buddyName} Raw Meat.`;
      this.onReaction(`Mmm a little chewy, next time let's sizzle it on the campfire!`, 'happy', 'boing');
    } else {
      this.statusLine = 'Hunt an animal first to get Meat for Smiley!';
    }
    this.emitSnapshot();
  }

  public triggerInteract() {
    // 1. Open/close nearby Wooden Door!
    const door = this.findNearestDoor(4.8);
    if (door) {
      door.isOpen = !door.isOpen;
      if (this.sfxEnabled) playWhooshSfx();
      this.statusLine = door.isOpen ? 'Door opened! Walk or bring pets inside.' : 'Door closed! Shelter sealed!';
      this.lastEvent = door.isOpen ? 'Opened shelter door' : 'Closed shelter door';
      this.emitSnapshot();
      return;
    }

    // 2. Campfire: Light with Wood+Coal, Cook Raw Meat, or Refuel!
    const fire = this.findNearestCampfire(5.6);
    if (fire) {
      if (!fire.lit) {
        if (this.inventory.wood >= 1 && this.inventory.coal >= 1) {
          this.inventory.wood -= 1;
          this.inventory.coal -= 1;
          fire.lit = true;
          fire.fuel = 100;
          fire.meshUnlit.visible = false;
          fire.meshLit.visible = true;
          fire.light.intensity = 15;
          if (this.sfxEnabled) playSparkleSfx();
          this.spawnBurst(fire.x, fire.y + 1.0, fire.z, 0xffaa33, 12);
          this.onCoins?.(12, 'Lit the Campfire!');
          this.statusLine = 'CAMPFIRE LIT! Press E again with Raw Meat to cook it!';
          this.lastEvent = 'Lit the campfire with coal and wood!';
          this.onReaction(`YESS! Warm cozy campfire! Now we can cook meat and keep monsters back!`, 'excited', 'cheer');
        } else {
          this.statusLine = 'Need 1 Wood + 1 Coal (from dark rocky areas!) to light the campfire!';
        }
        this.emitSnapshot();
        return;
      }
      if (this.inventory.rawMeat > 0) {
        this.inventory.rawMeat -= 1;
        this.inventory.cookedMeat += 1;
        if (this.sfxEnabled) playSparkleSfx();
        this.spawnBurst(fire.x, fire.y + 1.2, fire.z, 0xffc857, 8);
        this.statusLine = `Sizzled 1 Cooked Meat! (Total: ${this.inventory.cookedMeat})`;
        this.lastEvent = 'Cooked meat over the campfire';
        this.onCoins?.(6, 'Cooked Meat');
        this.emitSnapshot();
        return;
      }
      if (this.inventory.coal > 0 || this.inventory.wood > 0) {
        if (this.inventory.coal > 0) this.inventory.coal -= 1;
        else this.inventory.wood -= 1;
        fire.fuel = Math.min(100, fire.fuel + 45);
        this.statusLine = 'Added fuel to the campfire!';
        if (this.sfxEnabled) playPopSfx();
        this.emitSnapshot();
        return;
      }
    }

    // 3. Tame nearby wild animal with Raw or Cooked Meat!
    const wild = this.findNearestTameable(5.2);
    if (wild && (this.inventory.rawMeat > 0 || this.inventory.cookedMeat > 0)) {
      if (this.inventory.rawMeat > 0) this.inventory.rawMeat -= 1;
      else this.inventory.cookedMeat -= 1;
      wild.tamed = true;
      wild.state = 'follow';
      wild.heartIcon.visible = true;
      this.spawnBurst(wild.x, getTerrainHeight(wild.x, wild.z) + 1.3, wild.z, 0xff5a8a, 10);
      if (this.sfxEnabled) playSparkleSfx();
      this.onCoins?.(15, `Tamed a ${wild.label}!`);
      this.statusLine = `TAMED a ${wild.label}!! It will follow you right into your base!`;
      this.lastEvent = `Tamed a wild ${wild.label}!`;
      this.onReaction(`AWWW we tamed a ${wild.label}!! Bring it inside our shelter!`, 'excited', 'cheer');
      this.emitSnapshot();
      return;
    }

    // 4. Feed Smiley if standing right next to him & he's hungry!
    if (Math.hypot(this.bx - this.px, this.bz - this.pz) < 4.5 && (this.inventory.cookedMeat > 0 || this.inventory.rawMeat > 0)) {
      this.feedSmiley();
    }
  }

  public triggerJump() {
    if (this.pGrounded) {
      this.pvy = 10.6;
      this.pGrounded = false;
      if (this.cameraMode === 'third') this.playThirdAnim('Jump', 0.08);
    }
  }

  public commandBuddy(cmd: 'follow' | 'stay' | 'take') {
    if (cmd === 'stay') {
      this.bMode = 'stay';
      this.statusLine = `${this.buddyName} will guard this spot!`;
    } else {
      this.bMode = 'follow';
      this.statusLine = `${this.buddyName} is following you!`;
    }
    this.emitSnapshot();
  }

  public triggerDrop(_userAsked = false) {
    // Feed Smiley when dropping food!
    this.feedSmiley();
  }

  public respawn() {
    this.isDead = false;
    this.health = 100;
    this.hunger = 90;
    this.buddyHealth = 100;
    this.buddyHunger = 90;
    this.px = 0;
    this.pz = 8.2;
    this.bx = 2.8;
    this.bz = 4.2;
    this.timeOfDay = 0.2;
    this.statusLine = 'Respawned at camp! Stay warm and fed!';
    this.emitSnapshot();
  }

  public skipToNight() {
    this.timeOfDay = 0.69;
    this.statusLine = 'Nightfall! Monsters are stirring—get inside your shelter!';
    this.emitSnapshot();
  }

  public setTouchMove(x: number, z: number) {
    this.touchX = x;
    this.touchZ = z;
  }

  public updateAppearance(opts: {buddyName: string; buddyColor: string; equippedHat: string; sfxEnabled: boolean; playerAvatar: PlayerAvatarKind}) {
    this.buddyName = opts.buddyName;
    this.buddyColor = opts.buddyColor;
    this.equippedHat = opts.equippedHat;
    this.sfxEnabled = opts.sfxEnabled;
    this.playerAvatar = opts.playerAvatar;
    this.buddy.setColor(opts.buddyColor);
    this.buddy.setHat(opts.equippedHat);
    this.updatePlayerSleeveColor();
  }

  private findNearestCampfire(maxD: number): CampfireNode | null {
    let best: CampfireNode | null = null;
    let dBest = maxD;
    for (const c of this.campfires) {
      const d = Math.hypot(c.x - this.px, c.z - this.pz);
      if (d < dBest) {
        dBest = d;
        best = c;
      }
    }
    return best;
  }

  private findNearestDoor(maxD: number): StructureNode | null {
    let best: StructureNode | null = null;
    let dBest = maxD;
    for (const s of this.structures) {
      if (s.kind !== 'door') continue;
      const d = Math.hypot(s.x - this.px, s.z - this.pz);
      if (d < dBest) {
        dBest = d;
        best = s;
      }
    }
    return best;
  }

  private findNearestRemovableStructure(maxD = 6.2): StructureNode | null {
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    let bestLooked: StructureNode | null = null;
    let bestLookedScore = Infinity;
    let bestClose: StructureNode | null = null;
    let bestCloseDist = 4.2;

    for (const s of this.structures) {
      const dx = s.x - this.px;
      const dz = s.z - this.pz;
      const d = Math.hypot(dx, dz);
      if (d > maxD) continue;
      const dot = d > 0.001 ? (dx * fwdX + dz * fwdZ) / d : 1;
      if (dot > 0.25) {
        const score = d - dot * 1.6;
        if (score < bestLookedScore) {
          bestLookedScore = score;
          bestLooked = s;
        }
      }
      if (d < bestCloseDist) {
        bestCloseDist = d;
        bestClose = s;
      }
    }
    return bestLooked || bestClose;
  }

  public removeNearestStructure(): boolean {
    if (this.isDead) return false;
    const s = this.findNearestRemovableStructure(6.2);
    if (!s) return false;
    this.scene.remove(s.group);
    this.structures = this.structures.filter((item) => item.id !== s.id);
    if (s.kind === 'wall') {
      this.inventory.walls += 1;
      this.statusLine = 'Removed Wood Wall — returned to your inventory!';
      this.lastEvent = 'player deleted a wood wall and got it back';
    } else {
      this.inventory.doors += 1;
      this.statusLine = 'Removed Wood Door — returned to your inventory!';
      this.lastEvent = 'player deleted a wood door and got it back';
    }
    this.spawnBurst(s.x, s.y + 1.4, s.z, 0xc88d55, 14);
    if (this.sfxEnabled) playPopSfx();
    this.swingTimer = 0.34;
    this.emitSnapshot();
    return true;
  }

  private findNearestTameable(maxD: number): WildlifeEntity | null {
    let best: WildlifeEntity | null = null;
    let dBest = maxD;
    for (const a of this.animals) {
      if (a.tamed) continue;
      const d = Math.hypot(a.x - this.px, a.z - this.pz);
      if (d < dBest) {
        dBest = d;
        best = a;
      }
    }
    return best;
  }

  private blockedByStructure(x: number, z: number, radius: number, blockOpenDoors = false): boolean {
    for (const s of this.structures) {
      if (s.kind === 'door' && s.isOpen && !blockOpenDoors) continue;
      // Transform point into wall-local coords
      const dx = x - s.x;
      const dz = z - s.z;
      const cos = Math.cos(-s.yaw);
      const sin = Math.sin(-s.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < WALL_WIDTH * 0.5 + radius && Math.abs(lz) < 0.4 + radius) {
        return true;
      }
    }
    return false;
  }

  public getWorldContext(): WorldContext {
    const isNight = this.isNightNow();
    const tamedCount = this.animals.filter((a) => a.tamed).length;
    const nearA = this.animals.find((a) => Math.hypot(a.x - this.px, a.z - this.pz) < 10);
    const inCoal = this.coalZones.find((cz) => Math.hypot(cz.x - this.px, cz.z - this.pz) < 16);
    const zone = inCoal ? inCoal.label : Math.hypot(this.px, this.pz) < 14 ? 'Camp Clearing' : 'Wild Forest';
    return {
      zone,
      buddyMode: this.bMode,
      playerAvatar: this.playerAvatar,
      playerHolding: SLOT_LABELS[this.activeSlot],
      buddyHunger: Math.round(this.buddyHunger),
      playerHunger: Math.round(this.hunger),
      playerHealth: Math.round(this.health),
      isNight,
      dayNumber: this.dayNumber,
      campfireLit: this.campfires.some((c) => c.lit),
      tamedCount,
      wallsBuilt: this.structures.filter((s) => s.kind === 'wall').length,
      monstersNearby: this.monsters.length,
      nearbyAnimal: nearA ? `${nearA.label}${nearA.tamed ? ' (tamed pet!)' : ''}` : null,
      buddyDistanceMeters: Math.round(Math.hypot(this.bx - this.px, this.bz - this.pz)),
      recentEvent: this.lastEvent,
      buddyRefusedNote: this.buddyRefusedNote,
      survivalSummary: `Day ${this.dayNumber} (${isNight ? 'NIGHT' : 'DAY'}), HP ${Math.round(this.health)}, Hunger ${Math.round(this.hunger)}, Smiley Hunger ${Math.round(this.buddyHunger)}, Wood ${this.inventory.wood}, Stone ${this.inventory.stone}, Coal ${this.inventory.coal}, RawMeat ${this.inventory.rawMeat}, CookedMeat ${this.inventory.cookedMeat}, Walls ${this.structures.length}, TamedPets ${tamedCount}, Campfire ${this.campfires.some((c) => c.lit) ? 'LIT' : 'UNLIT'}`,
    };
  }

  private isNightNow(): boolean {
    return this.timeOfDay > 0.66 || this.timeOfDay < 0.08;
  }

  private isDuskNow(): boolean {
    return this.timeOfDay > 0.56 && this.timeOfDay <= 0.66;
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    this.keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'KeyF') {
      this.feedSmiley();
    } else if (e.code === 'KeyV') {
      this.toggleCameraMode();
    } else if (e.code === 'KeyB') {
      if (this.inventory.walls > 0) this.selectSlot('wall');
      else if (this.inventory.doors > 0) this.selectSlot('door');
    } else if (e.code === 'KeyX' || e.code === 'Delete' || e.code === 'Backspace') {
      this.removeNearestStructure();
    } else if (e.code === 'Digit1') this.selectSlot('hands');
    else if (e.code === 'Digit2' && this.inventory.hasAxe) this.selectSlot('axe');
    else if (e.code === 'Digit3' && this.inventory.hasPickaxe) this.selectSlot('pickaxe');
    else if (e.code === 'Digit4' && this.inventory.hasSword) this.selectSlot('sword');
    else if (e.code === 'Digit5' && this.inventory.hasBow) this.selectSlot('bow');
    else if (e.code === 'Digit6' && this.inventory.hasTorch) this.selectSlot('torch');
    else if (e.code === 'Digit7' && this.inventory.cookedMeat > 0) this.selectSlot('cooked_meat');
    else if (e.code === 'Digit8' && this.inventory.walls > 0) this.selectSlot('wall');
    else if (e.code === 'Digit9' && this.inventory.doors > 0) this.selectSlot('door');
  }

  private handlePointerDown(e: PointerEvent) {
    // Ignore secondary look fingers while one finger is already steering the camera
    if (this.lookPointerId !== null) return;
    this.looking = true;
    this.lookPointerId = e.pointerId;
    this.pointerMoved = false;
    this.lastLookX = e.clientX;
    this.lastLookY = e.clientY;
    this.pointerDownPos = {x: e.clientX, y: e.clientY};
  }

  private handlePointerMove(e: PointerEvent) {
    if (!this.looking || e.pointerId !== this.lookPointerId) return;
    const dx = e.clientX - this.lastLookX;
    const dy = e.clientY - this.lastLookY;
    this.lastLookX = e.clientX;
    this.lastLookY = e.clientY;
    if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 8) {
      this.pointerMoved = true;
    }
    const isTouch = e.pointerType === 'touch';
    const sensX = isTouch ? 0.0068 : 0.0055;
    const sensY = isTouch ? 0.0052 : 0.0045;
    this.camYaw -= dx * sensX;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch - dy * sensY, -1.1, 0.95);
  }

  private handlePointerUp(e: PointerEvent) {
    if (e.pointerId !== this.lookPointerId) return;
    if (this.looking && !this.pointerMoved && e.type !== 'pointercancel') {
      this.triggerPrimaryAction();
    }
    this.looking = false;
    this.lookPointerId = null;
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private emitSnapshot() {
    const fire = this.findNearestCampfire(5.6);
    const door = this.findNearestDoor(4.8);
    const removable = this.findNearestRemovableStructure(6.2);
    const tameable = this.findNearestTameable(5.2);
    const inCoal = this.coalZones.find((cz) => Math.hypot(cz.x - this.px, cz.z - this.pz) < 16);
    const zone = inCoal ? inCoal.label : Math.hypot(this.px, this.pz) < 14 ? 'Camp Clearing' : 'Wild Forest';

    let promptHint: string | null = null;
    let interactKind: PlayroomSnapshot['interactKind'] = null;
    if (door) {
      promptHint = door.isOpen ? 'Close Door (E)' : 'Open Door (E)';
      interactKind = 'door';
    } else if (fire && !fire.lit) {
      promptHint =
        this.inventory.wood >= 1 && this.inventory.coal >= 1
          ? 'Light Campfire (E)'
          : 'Need 1 Wood + 1 Coal';
      interactKind = 'light';
    } else if (fire && fire.lit && this.inventory.rawMeat > 0) {
      promptHint = 'Cook Meat (E)';
      interactKind = 'cook';
    } else if (fire && fire.lit && (this.inventory.coal > 0 || this.inventory.wood > 0)) {
      promptHint = 'Refuel Fire (E)';
      interactKind = 'refuel';
    } else if (tameable && (this.inventory.rawMeat > 0 || this.inventory.cookedMeat > 0)) {
      promptHint = `Tame ${tameable.label} (E)`;
      interactKind = 'tame';
    } else if (
      Math.hypot(this.bx - this.px, this.bz - this.pz) < 4.5 &&
      (this.inventory.cookedMeat > 0 || this.inventory.rawMeat > 0)
    ) {
      promptHint = `Feed ${this.buddyName} (F)`;
      interactKind = 'feed';
    }

    this.onSnapshot({
      loadProgress: this.loadProgress,
      isReady: this.isReady,
      loadError: this.loadError,
      zone,
      cameraMode: this.cameraMode,
      buddyMode: this.bMode,
      playerAvatar: this.playerAvatar,
      activeSlot: this.activeSlot,
      inventory: {...this.inventory},
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      hunger: Math.round(this.hunger),
      buddyHealth: Math.round(this.buddyHealth),
      buddyHunger: Math.round(this.buddyHunger),
      dayNumber: this.dayNumber,
      timeOfDay: this.timeOfDay,
      isNight: this.isNightNow(),
      isDusk: this.isDuskNow(),
      campfireLit: this.campfires.some((c) => c.lit),
      campfireFuel: Math.round(this.campfires[0]?.fuel ?? 0),
      nearCampfire: Boolean(fire),
      nearDoor: Boolean(door),
      nearDoorOpen: Boolean(door?.isOpen),
      nearRemovableStructure: removable?.kind ?? null,
      nearTameable: tameable?.label ?? null,
      nearTargetLabel: null,
      tamedCount: this.animals.filter((a) => a.tamed).length,
      wallsBuilt: this.structures.filter((s) => s.kind === 'wall').length,
      doorsBuilt: this.structures.filter((s) => s.kind === 'door').length,
      monstersAlive: this.monsters.length,
      kills: this.kills,
      isDead: this.isDead,
      buddyDistance: Math.round(Math.hypot(this.bx - this.px, this.bz - this.pz)),
      statusLine: this.statusLine,
      promptHint,
      interactKind,
      buildMode: this.buildMode,
      totalEntities: this.totalEntities,
    });
  }

  private updateDayNight(dt: number) {
    this.timeOfDay += dt / DAY_DURATION;
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.dayNumber += 1;
      this.onCoins?.(20, `Survived to Day ${this.dayNumber}!`);
      this.onReaction(`WOOHOO!! We survived to Day ${this.dayNumber}!`, 'excited', 'cheer');
    }

    const sunAngle = (this.timeOfDay - 0.08) * Math.PI * 1.7;
    const elev = Math.sin(sunAngle); // >0 daytime, <0 nighttime
    this.sunOrb.position.set(Math.cos(sunAngle) * 140, elev * 120, -60);
    this.moonOrb.position.set(-Math.cos(sunAngle) * 140, -elev * 110, 60);
    const nightAmt = THREE.MathUtils.clamp((-elev + 0.15) * 1.6, 0, 1);
    const duskAmt = THREE.MathUtils.clamp(1 - Math.abs(elev - 0.08) * 3.8, 0, 1);

    const topCol = new THREE.Color(0x4ba6e8).lerp(new THREE.Color(0x131d3d), nightAmt).lerp(new THREE.Color(0xc9654b), duskAmt * 0.45);
    const botCol = new THREE.Color(0xdcf3ff).lerp(new THREE.Color(0x1c2848), nightAmt).lerp(new THREE.Color(0xffb067), duskAmt * 0.55);
    this.skyMat.uniforms.topColor.value.copy(topCol);
    this.skyMat.uniforms.bottomColor.value.copy(botCol);
    this.fog.color.copy(botCol);
    this.fog.density = 0.007 + nightAmt * 0.011;
    this.sunLight.intensity = 0.18 + Math.max(0, elev) * 1.45;
    this.hemiLight.intensity = 0.25 + Math.max(0, elev) * 0.9;
    (this.starPoints.material as THREE.PointsMaterial).opacity = nightAmt * 0.95;

    if (this.isDuskNow() && this.lastDuskAnnounced !== this.dayNumber) {
      this.lastDuskAnnounced = this.dayNumber;
      this.statusLine = 'Sunset! Finish building walls & light your campfire before monsters arrive!';
      this.onReaction(`Uh oh, the sun is setting! Let's light our campfire and get behind some wooden walls!`, 'shocked', 'gasp');
    }
    if (this.isNightNow()) {
      if (this.lastNightAnnounced !== this.dayNumber) {
        this.lastNightAnnounced = this.dayNumber;
        this.statusLine = 'NIGHTTIME! Hide inside your shelter or fight off the monsters!';
      }
      if (Math.random() < dt * 0.28) this.spawnNightMonster();
    } else if (this.monsters.length > 0) {
      // Dissolve remaining night monsters at Dawn!
      for (const m of this.monsters) {
        this.spawnBurst(m.x, getTerrainHeight(m.x, m.z) + 1.0, m.z, 0xffe47a, 8);
        this.scene.remove(m.mesh);
      }
      this.monsters = [];
    }
  }

  private tick(dt: number) {
    this.elapsed += dt;
    this.swingCooldown = Math.max(0, this.swingCooldown - dt);
    this.hurtCd = Math.max(0, this.hurtCd - dt);
    this.bCheerTimer = Math.max(0, this.bCheerTimer - dt);
    if (this.elapsed > this.bRefusedClearAt) this.buddyRefusedNote = null;

    this.updateDayNight(dt);

    // Hunger & health survival loop (both player AND Smiley!)
    if (!this.isDead) {
      this.hunger = Math.max(0, this.hunger - dt * 0.52);
      if (this.hunger <= 0) this.health = Math.max(0, this.health - dt * 2.4);
      const nearLitFire = this.campfires.some((c) => c.lit && Math.hypot(c.x - this.px, c.z - this.pz) < 12);
      if (nearLitFire && this.hunger > 40) this.health = Math.min(this.maxHealth, this.health + dt * 1.4);
      if (this.health <= 0) {
        this.isDead = true;
        this.statusLine = 'You fainted! Tap Respawn to try again!';
        this.emitSnapshot();
      }
    }

    this.buddyHunger = Math.max(0, this.buddyHunger - dt * 0.36);
    this.buddyAskFoodCd -= dt;
    if (this.buddyHunger < 35 && this.buddyAskFoodCd <= 0) {
      this.buddyAskFoodCd = 28;
      if (this.inventory.cookedMeat > 0 || this.inventory.rawMeat > 0) {
        this.onReaction(`Hey... my tummy is rumbling super loud! Can I have some meat? (Press F!)`, 'sad', 'sigh');
      } else {
        this.onReaction(`I'm getting hungry! Let's hunt an animal and cook some meat on the campfire!`, 'sad', 'sigh');
      }
    }
    // If Smiley stays hungry, he slowly self-forages a tiny snack if standing near a lit fire!
    if (this.buddyHunger < 15 && this.campfires.some((c) => c.lit && Math.hypot(c.x - this.bx, c.z - this.bz) < 6)) {
      this.buddyHunger = 45;
      this.onReaction(`I cooked myself a sneaky campfire marshmallow snack!`, 'happy', 'boing');
    }

    // Player movement
    let ix = this.touchX;
    let iz = this.touchZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
    const mag = Math.hypot(ix, iz);
    const moving = mag > 0.05 && !this.isDead;
    const sprinting = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    if (moving) {
      const nx = ix / Math.max(1, mag);
      const nz = iz / Math.max(1, mag);
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const moveX = -sin * -nz + cos * nx;
      const moveZ = -cos * -nz - sin * nx;
      const spd = sprinting ? 12.2 : 8.6;
      const nextX = THREE.MathUtils.clamp(this.px + moveX * spd * dt, -PLAY_RADIUS, PLAY_RADIUS);
      const nextZ = THREE.MathUtils.clamp(this.pz + moveZ * spd * dt, -PLAY_RADIUS, PLAY_RADIUS);
      if (!this.blockedByStructure(nextX, this.pz, 0.55)) this.px = nextX;
      if (!this.blockedByStructure(this.px, nextZ, 0.55)) this.pz = nextZ;
      this.walkPhase += dt * (sprinting ? 11 : 8);
    }

    const gy = getTerrainHeight(this.px, this.pz);
    this.pvy -= 26 * dt;
    this.py += this.pvy * dt;
    if (this.py <= gy) {
      this.py = gy;
      this.pvy = 0;
      this.pGrounded = true;
    }

    // Update Camera (First-Person OR Third-Person!)
    if (this.cameraMode === 'first') {
      const bobY = moving && this.pGrounded ? Math.sin(this.walkPhase) * 0.065 : 0;
      this.camera.position.set(this.px, this.py + 1.72 + bobY, this.pz);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.camPitch, this.camYaw, 0);
    } else {
      const backX = Math.sin(this.camYaw) * 6.5;
      const backZ = Math.cos(this.camYaw) * 6.5;
      this.camera.position.set(this.px + backX, this.py + 3.4 - this.camPitch * 2.2, this.pz + backZ);
      this.camera.lookAt(this.px, this.py + 1.4, this.pz);
      if (this.thirdCharGroup) {
        this.thirdCharGroup.position.set(this.px, this.py, this.pz);
        this.thirdCharGroup.rotation.y = this.camYaw + Math.PI;
        if (this.swingTimer <= 0) {
          this.playThirdAnim(!this.pGrounded ? 'Jump' : moving ? (sprinting ? 'Run' : 'Walk') : 'Idle');
        }
        this.thirdCharMixer?.update(dt);
      }
    }

    // Animate literal visible FIRST-PERSON HANDS + held tool swing!
    if (this.cameraMode === 'first') {
      const swayX = moving ? Math.cos(this.walkPhase * 0.5) * 0.025 : Math.sin(this.elapsed * 1.8) * 0.006;
      const swayY = moving ? Math.abs(Math.sin(this.walkPhase)) * 0.032 : Math.cos(this.elapsed * 1.8) * 0.008;
      let swingRot = 0;
      let swingPush = 0;
      if (this.swingTimer > 0) {
        this.swingTimer = Math.max(0, this.swingTimer - dt);
        const t = 1 - this.swingTimer / 0.34;
        swingRot = Math.sin(t * Math.PI) * 1.15;
        swingPush = Math.sin(t * Math.PI) * 0.14;
      }
      this.fpRig.leftHand.position.set(-0.34 + swayX * 0.8, -0.31 - swayY, -0.48);
      this.fpRig.rightHand.position.set(0.35 - swayX, -0.31 + swayY - swingPush * 0.35, -0.48 - swingPush);
      this.fpRig.rightHand.rotation.set(0.18 - swingRot * 0.95, -0.28 + swingRot * 0.4, 0.1 + swingRot * 0.5);
    }

    // Placement ghost
    if (this.buildMode) {
      const p = this.computePlacementSpot();
      this.ghostValid = p.valid;
      this.ghostWall.visible = true;
      this.ghostWall.position.set(p.x, p.y, p.z);
      this.ghostWall.rotation.y = p.yaw;
      const gm = this.ghostWall.children[0] as THREE.Mesh;
      (gm.material as THREE.MeshBasicMaterial).color.setHex(p.valid ? 0x35e082 : 0xff5252);
    } else {
      this.ghostWall.visible = false;
    }

    // Campfire flicker & fuel burn
    for (const c of this.campfires) {
      if (c.lit) {
        c.fuel = Math.max(0, c.fuel - dt * 0.32);
        c.light.intensity = 13 + Math.sin(this.elapsed * 12 + c.x) * 2.5;
        if (c.fuel <= 0) {
          c.lit = false;
          c.meshLit.visible = false;
          c.meshUnlit.visible = true;
          c.light.intensity = 0;
        }
      }
    }

    // Animate door hinges smoothly!
    for (const s of this.structures) {
      if (s.kind === 'door' && s.doorPivot) {
        const target = s.isOpen ? 1 : 0;
        s.openProgress = THREE.MathUtils.damp(s.openProgress ?? 0, target, 9, dt);
        s.doorPivot.rotation.y = -s.openProgress * Math.PI * 0.58;
      }
    }

    // Resource shake & respawn
    for (const r of this.resources) {
      if (!r.alive && this.elapsed >= r.respawnAt) {
        r.alive = true;
        r.hp = r.maxHp;
        r.mesh.visible = true;
      } else if (r.alive && r.shakeTimer > 0) {
        r.shakeTimer = Math.max(0, r.shakeTimer - dt);
        r.mesh.rotation.z = Math.sin(this.elapsed * 45) * 0.08 * (r.shakeTimer / 0.22);
      } else if (r.alive) {
        r.mesh.rotation.z = 0;
      }
    }

    // Update Smiley Buddy (follows into shelter, bounces, reacts with floating hands!)
    const distToP = Math.hypot(this.px - this.bx, this.pz - this.bz);
    if (this.bMode === 'follow' && distToP > 4.2) {
      const spd = Math.min(7.5, 4.4 + (distToP - 4.2) * 0.45);
      const dx = (this.px - this.bx) / distToP;
      const dz = (this.pz - this.bz) / distToP;
      const nx = this.bx + dx * spd * dt;
      const nz = this.bz + dz * spd * dt;
      if (!this.blockedByStructure(nx, this.bz, 0.7)) this.bx = nx;
      if (!this.blockedByStructure(this.bx, nz, 0.7)) this.bz = nz;
      this.byaw = Math.atan2(this.px - this.bx, this.pz - this.bz);
    } else {
      this.byaw = Math.atan2(this.px - this.bx, this.pz - this.bz);
    }
    const bgy = getTerrainHeight(this.bx, this.bz) + 1.05;
    this.bvy -= 22 * dt;
    this.by += this.bvy * dt;
    if (this.by < bgy) {
      this.by = bgy;
      this.bvy = 0;
    }
    this.buddy.root.position.set(this.bx, this.by + Math.sin(this.elapsed * 3.1) * 0.14, this.bz);
    this.buddy.root.rotation.y = this.byaw;
    const bExpr: Expression =
      this.bCheerTimer > 0 ? 'excited' : this.buddyHunger < 30 ? 'sad' : this.isNightNow() ? 'shocked' : 'happy';
    const bGest: HandGesture = this.bCheerTimer > 0 ? 'cheer' : this.isNightNow() ? 'shocked' : 'idle';
    this.buddy.updateFace({expression: bExpr, elapsed: this.elapsed, speaking: false});
    this.buddy.updateHands({dt, elapsed: this.elapsed, gesture: bGest, speaking: false, bodyVelX: 0, bodyVelY: 0, bodyVelZ: 0});

    // Real-time Co-op Partner Character + Partner's Custom Smiley!
    this.coopPoseAccum += dt;
    if (this.onLocalPose && this.coopPoseAccum >= 0.12) {
      this.coopPoseAccum = 0;
      this.onLocalPose({
        x: Math.round(this.px * 100) / 100,
        y: Math.round(this.py * 100) / 100,
        z: Math.round(this.pz * 100) / 100,
        yaw: Math.round(this.camYaw * 100) / 100,
        bx: Math.round(this.bx * 100) / 100,
        by: Math.round(this.by * 100) / 100,
        bz: Math.round(this.bz * 100) / 100,
        byaw: Math.round(this.byaw * 100) / 100,
      });
    }
    if (this.coopPartnerPose && this.coopPlayerGroup && this.coopBuddyRig) {
      const cp = this.coopPartnerPose;
      this.coopPlayerGroup.position.lerp(new THREE.Vector3(cp.x, cp.y, cp.z), Math.min(1, dt * 10));
      this.coopPlayerGroup.rotation.y = cp.yaw;
      this.coopBuddyRig.root.position.lerp(
        new THREE.Vector3(cp.bx, cp.by + Math.sin(this.elapsed * 3.2) * 0.14, cp.bz),
        Math.min(1, dt * 10),
      );
      this.coopBuddyRig.root.rotation.y = cp.byaw;
      this.coopBuddyRig.updateFace({expression: 'excited', elapsed: this.elapsed, speaking: false});
      this.coopBuddyRig.updateHands({
        dt,
        elapsed: this.elapsed,
        gesture: 'wave',
        speaking: false,
        bodyVelX: 0,
        bodyVelY: 0,
        bodyVelZ: 0,
      });
    }

    // Update Animals (zero player collisions! Tamed animals follow you right inside your base!)
    for (const a of this.animals) {
      a.mixer.update(dt);
      a.timer -= dt;
      if (a.tamed) {
        a.heartIcon.rotation.y = this.elapsed * 2.5;
        a.heartIcon.position.y = 2.0 + Math.sin(this.elapsed * 4) * 0.15;
        const d = Math.hypot(this.px - a.x, this.pz - a.z);
        if (d > 5.0) {
          const dx = (this.px - a.x) / d;
          const dz = (this.pz - a.z) / d;
          a.x += dx * a.runSpeed * 0.72 * dt;
          a.z += dz * a.runSpeed * 0.72 * dt;
          a.yaw = Math.atan2(dx, dz);
          this.setAnim(a, a.walkAction);
        } else {
          this.setAnim(a, a.idleAction);
        }
      } else {
        const dT = Math.hypot(a.targetX - a.x, a.targetZ - a.z);
        if (a.timer <= 0 || dT < 1.2) {
          a.state = Math.random() < 0.4 ? 'idle' : 'walk';
          a.timer = 2.5 + Math.random() * 4.5;
          if (a.state === 'walk') {
            const ang = Math.random() * Math.PI * 2;
            const r = 8 + Math.random() * 14;
            a.targetX = THREE.MathUtils.clamp(a.x + Math.cos(ang) * r, -PLAY_RADIUS + 6, PLAY_RADIUS - 6);
            a.targetZ = THREE.MathUtils.clamp(a.z + Math.sin(ang) * r, -PLAY_RADIUS + 6, PLAY_RADIUS - 6);
            this.setAnim(a, a.walkAction);
          } else {
            this.setAnim(a, a.idleAction);
          }
        }
        if ((a.state === 'walk' || a.state === 'flee') && dT > 0.5) {
          const spd = a.state === 'flee' ? a.runSpeed : a.walkSpeed;
          const dx = (a.targetX - a.x) / dT;
          const dz = (a.targetZ - a.z) / dT;
          a.x += dx * spd * dt;
          a.z += dz * spd * dt;
          a.yaw = Math.atan2(dx, dz);
        }
      }
      a.mesh.position.set(a.x, getTerrainHeight(a.x, a.z), a.z);
      a.mesh.rotation.y = a.yaw;
    }

    // Update Night Monsters (blocked by placed wooden walls & closed doors!)
    for (const m of this.monsters) {
      m.mixer.update(dt);
      m.attackCd = Math.max(0, m.attackCd - dt);
      const dx = this.px - m.x;
      const dz = this.pz - m.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.8) {
        const nx = m.x + (dx / d) * m.speed * dt;
        const nz = m.z + (dz / d) * m.speed * dt;
        const hitX = this.blockedByStructure(nx, m.z, 0.72, true);
        const hitZ = this.blockedByStructure(m.x, nz, 0.72, true);
        if (!hitX) m.x = nx;
        if (!hitZ) m.z = nz;
        m.yaw = Math.atan2(dx, dz);
        this.setAnim(m, m.walkAction);
      } else if (m.attackCd <= 0 && !this.isDead) {
        m.attackCd = 1.45;
        this.setAnim(m, m.attackAction);
        this.health = Math.max(0, this.health - m.dmg);
        if (this.sfxEnabled) playCartoonSfx('grump');
        this.statusLine = `Ouch! ${m.label} hit you! (-${m.dmg} HP)`;
      }
      m.mesh.position.set(m.x, getTerrainHeight(m.x, m.z), m.z);
      m.mesh.rotation.y = m.yaw;
    }

    // Update arrows
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      ar.life -= dt;
      ar.vel.y -= 11 * dt;
      ar.pos.addScaledVector(ar.vel, dt);
      ar.mesh.position.copy(ar.pos);
      ar.mesh.lookAt(ar.pos.clone().add(ar.vel));

      let hit = false;
      for (let j = this.monsters.length - 1; j >= 0; j--) {
        const m = this.monsters[j];
        if (Math.hypot(ar.pos.x - m.x, ar.pos.z - m.z) < 1.35) {
          this.damageMonster(j, 34);
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (let j = this.animals.length - 1; j >= 0; j--) {
          const a = this.animals[j];
          if (a.tamed) continue;
          if (Math.hypot(ar.pos.x - a.x, ar.pos.z - a.z) < 1.35) {
            this.damageAnimal(j, 32);
            hit = true;
            break;
          }
        }
      }
      if (hit || ar.life <= 0 || ar.pos.y < getTerrainHeight(ar.pos.x, ar.pos.z)) {
        this.scene.remove(ar.mesh);
        this.arrows.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    this.snapAccum += dt;
    if (this.snapAccum >= 0.25) {
      this.snapAccum = 0;
      this.emitSnapshot();
    }
  }

  private loop(ts: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.tick(dt);
    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) {
      this.rafId = window.setTimeout(() => this.loop(performance.now()), 55);
    } else {
      this.rafId = requestAnimationFrame((next) => this.loop(next));
    }
  }

  public setLocalPoseListener(
    cb:
      | ((pose: {
          x: number;
          y: number;
          z: number;
          yaw: number;
          bx: number;
          by: number;
          bz: number;
          byaw: number;
        }) => void)
      | null,
  ) {
    this.onLocalPose = cb || undefined;
  }

  public setCoopFriend(pose: CoopPose | null) {
    this.coopPartnerPose = pose;
    if (!pose) {
      if (this.coopPlayerGroup) {
        this.scene.remove(this.coopPlayerGroup);
        this.coopPlayerGroup = null;
      }
      if (this.coopBuddyRig) {
        this.scene.remove(this.coopBuddyRig.root);
        this.coopBuddyRig.dispose();
        this.coopBuddyRig = null;
      }
      if (this.coopPlayerTag) {
        this.coopPlayerTag.material.map?.dispose();
        this.coopPlayerTag.material.dispose();
        this.coopPlayerTag = null;
      }
      if (this.coopBuddyTag) {
        this.coopBuddyTag.material.map?.dispose();
        this.coopBuddyTag.material.dispose();
        this.coopBuddyTag = null;
      }
      this.coopPartnerKey = '';
      return;
    }

    const key = `${pose.userId}|${pose.buddyColor}|${pose.playerAvatar}|${pose.customAccessory?.id || ''}`;
    if (key !== this.coopPartnerKey) {
      this.setCoopFriend(null);
      this.coopPartnerPose = pose;
      this.coopPartnerKey = key;

      // Build crisp visible friend character avatar (visible even in first-person!)
      const pg = new THREE.Group();
      const shirtColor = pose.playerAvatar === 'girl' ? 0xf25c92 : 0x2f8be6;
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.32, 0.72, 6, 12),
        new THREE.MeshStandardMaterial({color: shirtColor, roughness: 0.6}),
      );
      body.position.y = 0.85;
      body.castShadow = true;
      pg.add(body);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 14, 12),
        new THREE.MeshStandardMaterial({color: 0xffd7b5, roughness: 0.7}),
      );
      head.position.y = 1.65;
      head.castShadow = true;
      pg.add(head);
      const tag = makeNameTagSprite(pose.username, false, true);
      tag.position.set(0, 2.25, 0);
      pg.add(tag);
      this.coopPlayerTag = tag;
      pg.position.set(pose.x, pose.y, pose.z);
      this.scene.add(pg);
      this.coopPlayerGroup = pg;

      // Build friend's custom Smiley with their exact color & 3D accessory!
      const brig = buildSmileyCharacter(pose.buddyColor, 'none');
      brig.root.scale.setScalar(0.86);
      if (pose.customAccessory) brig.setCustomAccessory(pose.customAccessory);
      const btag = makeNameTagSprite(pose.buddyName, false, true);
      btag.position.set(0, 2.0, 0);
      brig.root.add(btag);
      this.coopBuddyTag = btag;
      brig.root.position.set(pose.bx, pose.by, pose.bz);
      this.scene.add(brig.root);
      this.coopBuddyRig = brig;
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.setCoopFriend(null);
    this.buddy.dispose();
    this.woodTex.dispose();
    this.groundTex.dispose();
    this.envTex?.dispose();
    this.renderer.dispose();
  }
}
