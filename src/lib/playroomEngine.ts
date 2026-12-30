import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {Expression, SfxType} from '../types';
import {getThemeById} from './catalog';

export interface PlayroomSnapshot {
  phase: 'idle' | 'playing' | 'finished';
  timeLeft: number;
  playerScore: number;
  buddyScore: number;
  playerWaffles: number;
  playerPickles: number;
  winner: 'player' | 'buddy' | 'tie' | null;
  statusLine: string;
}

export interface PlayroomOptions {
  container: HTMLElement;
  buddyName: string;
  buddyColor: string;
  equippedHat: string;
  themeId: string;
  sfxEnabled: boolean;
  onSnapshot: (snap: PlayroomSnapshot) => void;
  onReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  onFinish: (result: {
    winner: 'player' | 'buddy' | 'tie';
    playerScore: number;
    buddyScore: number;
    playerWaffles: number;
    playerPickles: number;
    coinsEarned: number;
  }) => void;
}

interface Collectible {
  group: THREE.Group;
  kind: 'waffle' | 'pickle';
  active: boolean;
  respawnTimer: number;
  baseY: number;
  phase: number;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  orbitAngle: number;
  orbitRadius: number;
  orbitCenterX: number;
  orbitCenterZ: number;
}

interface JumpPad {
  group: THREE.Group;
  padMesh: THREE.Mesh;
  x: number;
  z: number;
  bounceAnim: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bodyMesh: THREE.Mesh;
  handL: THREE.Mesh;
  handR: THREE.Mesh;
  footL: THREE.Mesh;
  footR: THREE.Mesh;
  hatMount: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  walkPhase: number;
  squash: number;
  grounded: boolean;
}

const ARENA_RADIUS = 12.2;
const MATCH_DURATION = 45;
const GRAVITY = -26;
const JUMP_VEL = 11.4;
const PAD_JUMP_VEL = 17.8;

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const raw = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|Software|WARP|Subzero/i.test(raw);
  } catch {
    return false;
  }
}

function createGrassTexture(grassHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(grassHex);
  const darker = base.clone().multiplyScalar(0.9);
  const lighter = base.clone().lerp(new THREE.Color(0xffffff), 0.14);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 512, 512);

  // Soft lawn stripes
  ctx.fillStyle = `#${darker.getHexString()}`;
  for (let i = 0; i < 16; i += 2) {
    ctx.fillRect(i * 32, 0, 32, 512);
  }

  // Cheerful tiny grass tufts & tiny daisies
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 220; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? `#${lighter.getHexString()}` : `#${darker.getHexString()}`;
    ctx.beginPath();
    ctx.arc(x, y, 2.5 + rand() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 42; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = i % 3 === 0 ? '#FFE873' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createWaffleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#E89D1F';
  ctx.fillRect(0, 0, 256, 256);

  // Waffle grid pockets
  const step = 32;
  for (let y = 8; y < 256; y += step) {
    for (let x = 8; x < 256; x += step) {
      ctx.fillStyle = '#B86E08';
      ctx.beginPath();
      ctx.roundRect(x, y, 20, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#F7C948';
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 3, 20, 20, 4);
      ctx.strokeStyle = '#FFDE69';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildHatMesh(hatId: string): THREE.Group {
  const g = new THREE.Group();
  if (hatId === 'none') return g;

  if (hatId === 'crown') {
    const gold = new THREE.MeshStandardMaterial({color: 0xffc107, metalness: 0.72, roughness: 0.22});
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.26, 20), gold);
    band.position.y = 0.13;
    band.castShadow = true;
    g.add(band);
    const gemColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf472b6, 0xef4444];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 6), gold);
      tip.position.set(Math.sin(a) * 0.34, 0.35, Math.cos(a) * 0.34);
      tip.castShadow = true;
      g.add(tip);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 10),
        new THREE.MeshStandardMaterial({
          color: gemColors[i],
          emissive: gemColors[i],
          emissiveIntensity: 0.35,
          roughness: 0.15,
        }),
      );
      gem.position.set(Math.sin(a) * 0.41, 0.13, Math.cos(a) * 0.41);
      g.add(gem);
    }
    return g;
  }

  if (hatId === 'party') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.78, 18),
      new THREE.MeshStandardMaterial({color: 0xff4f8b, roughness: 0.38}),
    );
    cone.position.y = 0.36;
    cone.castShadow = true;
    g.add(cone);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.065, 10, 22),
      new THREE.MeshStandardMaterial({color: 0xffd166, roughness: 0.35}),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    g.add(ring);
    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 14),
      new THREE.MeshStandardMaterial({color: 0xffe066, roughness: 0.5}),
    );
    pom.position.y = 0.76;
    g.add(pom);
    g.rotation.z = -0.18;
    return g;
  }

  if (hatId === 'chef') {
    const white = new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.55});
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.32, 20), white);
    band.position.y = 0.14;
    band.castShadow = true;
    g.add(band);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), white);
      puff.position.set(Math.sin(a) * 0.21, 0.44, Math.cos(a) * 0.21);
      puff.castShadow = true;
      g.add(puff);
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), white);
    top.position.y = 0.52;
    g.add(top);
    return g;
  }

  if (hatId === 'cowboy') {
    const brown = new THREE.MeshStandardMaterial({color: 0x9c5519, roughness: 0.65});
    const bandMat = new THREE.MeshStandardMaterial({color: 0x452208, roughness: 0.5});
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.08, 24), brown);
    brim.scale.set(1.08, 1, 0.92);
    brim.position.y = 0.03;
    brim.castShadow = true;
    g.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.46, 18), brown);
    crown.position.y = 0.26;
    crown.castShadow = true;
    g.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.43, 0.1, 18), bandMat);
    band.position.y = 0.11;
    g.add(band);
    return g;
  }

  if (hatId === 'wizard') {
    const purple = new THREE.MeshStandardMaterial({color: 0x6d28d9, roughness: 0.4});
    const gold = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      metalness: 0.55,
      roughness: 0.25,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.06, 24), purple);
    brim.position.y = 0.02;
    brim.castShadow = true;
    g.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.02, 18), purple);
    cone.position.y = 0.5;
    cone.rotation.z = 0.12;
    cone.castShadow = true;
    g.add(cone);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gold);
    star.position.set(0.15, 0.52, 0.28);
    g.add(star);
    return g;
  }

  if (hatId === 'halo') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.075, 14, 32),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.65,
        metalness: 0.5,
        roughness: 0.15,
      }),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.32;
    g.add(halo);
    return g;
  }

  if (hatId === 'shades') {
    const frame = new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.25, metalness: 0.4});
    const lens = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      metalness: 0.85,
      roughness: 0.1,
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.08), frame);
    bar.position.set(0, -0.58, 0.66);
    g.add(bar);
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.07), lens);
    lensL.position.set(-0.24, -0.62, 0.69);
    g.add(lensL);
    const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.07), lens);
    lensR.position.set(0.24, -0.62, 0.69);
    g.add(lensR);
    return g;
  }

  return g;
}

function buildCharacter(opts: {
  colorHex: string;
  isPlayer: boolean;
  equippedHat?: string;
}): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(opts.colorHex),
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });

  const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.76, 28, 22), primaryMat);
  bodyMesh.position.y = 1.02;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyGroup.add(bodyMesh);

  // Cute 3D eyes + catchlights + cheeks + smile on +Z front
  const eyeMat = new THREE.MeshStandardMaterial({color: 0x0d2532, roughness: 0.18});
  const shineMat = new THREE.MeshBasicMaterial({color: 0xffffff});
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xff8fab,
    roughness: 0.6,
    transparent: true,
    opacity: 0.65,
  });

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), eyeMat);
    eye.scale.set(0.85, 1.2, 0.55);
    eye.position.set(side * 0.24, 1.14, 0.69);
    bodyGroup.add(eye);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), shineMat);
    shine.position.set(side * 0.24 + 0.03, 1.18, 0.75);
    bodyGroup.add(shine);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), cheekMat);
    cheek.scale.set(1.25, 0.72, 0.3);
    cheek.position.set(side * 0.42, 0.98, 0.63);
    bodyGroup.add(cheek);
  }

  // Cheerful curved smile
  const smileCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.22, 0.92, 0.72),
    new THREE.Vector3(0, 0.78, 0.78),
    new THREE.Vector3(0.22, 0.92, 0.72),
  );
  const smile = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 16, 0.036, 8, false), eyeMat);
  bodyGroup.add(smile);

  if (opts.isPlayer) {
    // Sporty visor headband + tiny backpack to clearly stand out as "YOU"
    const visorBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.71, 0.065, 10, 28),
      new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.35}),
    );
    visorBand.rotation.x = Math.PI / 2 - 0.16;
    visorBand.position.y = 1.32;
    bodyGroup.add(visorBand);

    const bill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.46, 0.06, 16, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      new THREE.MeshStandardMaterial({color: 0x0ea5e9, roughness: 0.3}),
    );
    bill.position.set(0, 1.32, 0.52);
    bill.rotation.x = 0.22;
    bodyGroup.add(bill);

    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.52, 0.28),
      new THREE.MeshStandardMaterial({color: 0xfacc15, roughness: 0.42}),
    );
    pack.position.set(0, 0.96, -0.74);
    pack.castShadow = true;
    bodyGroup.add(pack);
  }

  // Floating goofy hands
  const gloveMat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.35});
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), gloveMat);
  handL.position.set(-0.92, 0.86, 0.12);
  handL.castShadow = true;
  bodyGroup.add(handL);

  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), gloveMat);
  handR.position.set(0.92, 0.86, 0.12);
  handR.castShadow = true;
  bodyGroup.add(handR);

  // Cute rounded sneakers grounded cleanly at y = 0
  const shoeUpperMat = new THREE.MeshStandardMaterial({
    color: opts.isPlayer ? 0x0284c7 : 0x1e293b,
    roughness: 0.42,
  });
  const soleMat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6});

  const makeFoot = (side: number) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), shoeUpperMat);
    f.scale.set(0.95, 0.72, 1.35);
    f.position.set(side * 0.32, 0.18, 0.08);
    f.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.44), soleMat);
    sole.position.set(0, -0.15, 0.02);
    f.add(sole);
    return f;
  };
  const footL = makeFoot(-1);
  const footR = makeFoot(1);
  root.add(footL);
  root.add(footR);

  // Hat mount on top of head
  const hatMount = new THREE.Group();
  hatMount.position.set(0, 1.66, 0);
  if (opts.equippedHat) hatMount.add(buildHatMesh(opts.equippedHat));
  bodyGroup.add(hatMount);

  // Soft contact shadow disk right beneath character
  const shadowDisk = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 24),
    new THREE.MeshBasicMaterial({
      color: 0x0d2532,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  shadowDisk.rotation.x = -Math.PI / 2;
  shadowDisk.position.y = 0.03;
  root.add(shadowDisk);

  return {
    root,
    bodyGroup,
    bodyMesh,
    handL,
    handR,
    footL,
    footR,
    hatMount,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    walkPhase: 0,
    squash: 1,
    grounded: true,
  };
}

function buildTree(x: number, z: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.36, 1.9, 10),
    new THREE.MeshStandardMaterial({color: 0x8b5a2b, roughness: 0.85}),
  );
  trunk.position.y = 0.95;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const greens = [0x38b000, 0x4cc936, 0x70e000];
  const clusters: Array<[number, number, number, number]> = [
    [0, 2.35, 0, 1.05],
    [-0.65, 2.05, 0.3, 0.72],
    [0.62, 2.1, -0.22, 0.75],
    [0.12, 2.95, 0.15, 0.68],
  ];
  clusters.forEach(([cx, cy, cz, r], idx) => {
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      new THREE.MeshStandardMaterial({color: greens[idx % greens.length], roughness: 0.72}),
    );
    puff.position.set(cx, cy, cz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
  });
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  return g;
}

function buildCloud(x: number, y: number, z: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.95, metalness: 0});
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 0, 1.4],
    [-1.2, -0.25, 0.1, 1.0],
    [1.2, -0.22, -0.1, 1.05],
    [0.45, 0.45, 0.2, 0.95],
  ];
  puffs.forEach(([px, py, pz, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.position.set(px, py, pz);
    g.add(m);
  });
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  return g;
}

export class PlayroomEngine {
  private opts: PlayroomOptions;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private skyMat: THREE.ShaderMaterial;
  private waterMesh: THREE.Mesh;
  private grassMat: THREE.MeshStandardMaterial;
  private clouds: THREE.Group[] = [];
  private collectibles: Collectible[] = [];
  private jumpPads: JumpPad[] = [];
  private particles: BurstParticle[] = [];
  private particlePoolMat: THREE.MeshBasicMaterial;
  private waffleTex: THREE.CanvasTexture;
  private grassTex: THREE.CanvasTexture;

  private player: CharacterRig;
  private buddy: CharacterRig;

  private phase: 'idle' | 'playing' | 'finished' = 'idle';
  private timeLeft = MATCH_DURATION;
  private playerScore = 0;
  private buddyScore = 0;
  private playerWaffles = 0;
  private playerPickles = 0;
  private winner: 'player' | 'buddy' | 'tie' | null = null;
  private statusLine = 'Press Start Race to jump in!';
  private lastLeader: 'player' | 'buddy' | 'tie' = 'tie';
  private lastReactionAt = 0;
  private sfxEnabled: boolean;
  private buddyName: string;

  private inputKeys = new Set<string>();
  private touchX = 0;
  private touchZ = 0;
  private wantJump = false;

  private audioCtx: AudioContext | null = null;
  private resizeObs: ResizeObserver;
  private isSoftwareGl: boolean;
  private rafId: number | null = null;
  private softTimerId: number | null = null;
  private disposed = false;
  private lastFrameMs = 0;
  private elapsed = 0;
  private lastSnapAt = 0;

  // Reusable zero-GC math vectors
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _camLook = new THREE.Vector3();

  constructor(opts: PlayroomOptions) {
    this.opts = opts;
    this.sfxEnabled = opts.sfxEnabled;
    this.buddyName = opts.buddyName || 'Smiley';

    const theme = getThemeById(opts.themeId);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(theme.fogColor, 26, 78);

    const w = Math.max(1, opts.container.clientWidth);
    const h = Math.max(1, opts.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 160);
    this.camera.position.set(0, 8.5, 16.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.isSoftwareGl = detectSoftwareGl(this.renderer.getContext());
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    opts.container.appendChild(this.renderer.domElement);

    // Subtle studio PBR environment
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.62;

    // Sky dome gradient matching active theme
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: {value: new THREE.Color(theme.skyTop)},
        bottomColor: {value: new THREE.Color(theme.skyBottom)},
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
          float h = clamp(normalize(vWorldPos).y * 1.1 + 0.15, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.72)), 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(95, 24, 16), this.skyMat));

    // Lighting
    const hemi = new THREE.HemisphereLight(0xdff4ff, 0x62a84a, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff5d6, 2.1);
    sun.position.set(14, 22, 12);
    sun.castShadow = true;
    const smSize = this.isSoftwareGl ? 512 : 1024;
    sun.shadow.mapSize.set(smSize, smSize);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 60;
    const d = 16;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);

    // Island Terrain
    this.grassTex = createGrassTexture(theme.grassColor);
    this.grassMat = new THREE.MeshStandardMaterial({
      map: this.grassTex,
      roughness: 0.86,
      metalness: 0,
    });
    const islandTop = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS + 0.8, ARENA_RADIUS + 1.4, 1.1, 48),
      this.grassMat,
    );
    islandTop.position.y = -0.55;
    islandTop.receiveShadow = true;
    this.scene.add(islandTop);

    // Sandy beach ring collar
    const sand = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS + 2.2, ARENA_RADIUS + 3.6, 1.4, 48),
      new THREE.MeshStandardMaterial({color: 0xf4dca5, roughness: 0.92}),
    );
    sand.position.y = -1.25;
    sand.receiveShadow = true;
    this.scene.add(sand);

    // Center friendly stone plaza circle
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.06, 32),
      new THREE.MeshStandardMaterial({color: 0xfef3c7, roughness: 0.7}),
    );
    plaza.position.y = 0.02;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Surrounding sparkling water extending out to fog horizon
    this.waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180, 16, 16),
      new THREE.MeshStandardMaterial({
        color: theme.waterColor,
        roughness: 0.16,
        metalness: 0.25,
      }),
    );
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = -1.35;
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Distant scenic hills around the horizon
    const distantMat = new THREE.MeshStandardMaterial({color: 0x7bc96f, roughness: 0.95});
    const distantSpots: Array<[number, number, number, number]> = [
      [-28, -1, -24, 9],
      [26, -1, -28, 11],
      [-34, -1, 14, 7.5],
      [33, -1, 16, 8.5],
      [0, -1, -38, 12],
    ];
    distantSpots.forEach(([dx, dy, dz, r]) => {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), distantMat);
      mound.scale.set(1.5, 0.65, 1.2);
      mound.position.set(dx, dy, dz);
      this.scene.add(mound);
    });

    // Cute low wooden fence posts gently defining arena edge
    const postMat = new THREE.MeshStandardMaterial({color: 0xd4a373, roughness: 0.8});
    const postCount = 24;
    for (let i = 0; i < postCount; i++) {
      if (i % 6 === 0) continue; // scenic openings
      const a = (i / postCount) * Math.PI * 2;
      const px = Math.sin(a) * (ARENA_RADIUS + 0.55);
      const pz = Math.cos(a) * (ARENA_RADIUS + 0.55);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), postMat);
      post.position.set(px, 0.36, pz);
      post.rotation.y = a;
      post.castShadow = true;
      this.scene.add(post);
    }

    // Perimeter composite trees (outside playable ring)
    const treeAngles = [0.35, 1.15, 2.05, 2.85, 3.65, 4.45, 5.45];
    treeAngles.forEach((a, i) => {
      const rad = ARENA_RADIUS + 1.55;
      this.scene.add(buildTree(Math.sin(a) * rad, Math.cos(a) * rad, 0.85 + (i % 3) * 0.18));
    });

    // Fluffy floating clouds
    const cloudCoords: Array<[number, number, number, number]> = [
      [-14, 11.5, -18, 1.1],
      [15, 12.8, -16, 1.25],
      [2, 14, -26, 1.5],
      [-20, 10.5, 4, 0.95],
      [21, 11.2, 6, 1.05],
    ];
    cloudCoords.forEach(([cx, cy, cz, s]) => {
      const c = buildCloud(cx, cy, cz, s);
      this.clouds.push(c);
      this.scene.add(c);
    });

    // 3 bouncy spring jump pads
    const padCoords: Array<[number, number]> = [
      [0, -6.5],
      [-6.8, 3.5],
      [6.8, 3.5],
    ];
    padCoords.forEach(([px, pz]) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.32, 1.5, 0.22, 24),
        new THREE.MeshStandardMaterial({color: 0x334155, metalness: 0.45, roughness: 0.35}),
      );
      base.position.y = 0.11;
      base.receiveShadow = true;
      g.add(base);

      const padMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.04, 1.08, 0.18, 24),
        new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x0891b2,
          emissiveIntensity: 0.45,
          roughness: 0.22,
        }),
      );
      padMesh.position.y = 0.24;
      g.add(padMesh);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.06, 10, 24),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xfacc15,
          emissiveIntensity: 0.65,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.35;
      g.add(ring);

      g.position.set(px, 0, pz);
      this.scene.add(g);
      this.jumpPads.push({group: g, padMesh, x: px, z: pz, bounceAnim: 0});
    });

    // Waffle texture & particle material
    this.waffleTex = createWaffleTexture();
    this.particlePoolMat = new THREE.MeshBasicMaterial({color: 0xffd166});

    // Build Characters (avoid same color clash)
    const playerColor =
      opts.buddyColor.toLowerCase() === '#ff5d73' ? '#14C998' : '#FF5D73';
    this.player = buildCharacter({colorHex: playerColor, isPlayer: true});
    this.buddy = buildCharacter({
      colorHex: opts.buddyColor,
      isPlayer: false,
      equippedHat: opts.equippedHat,
    });
    this.scene.add(this.player.root);
    this.scene.add(this.buddy.root);

    this.resetPositions();
    this.spawnCollectibles();

    // Events
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(opts.container);

    this.lastFrameMs = performance.now();
    this.emitSnapshot(true);
    this.scheduleNextTick();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      if (this.phase === 'playing') e.preventDefault();
    }
    this.inputKeys.add(k);
    if (k === ' ') this.wantJump = true;
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.inputKeys.delete(e.key.toLowerCase());
  }

  public setTouchInput(dx: number, dz: number): void {
    this.touchX = Math.max(-1, Math.min(1, dx));
    this.touchZ = Math.max(-1, Math.min(1, dz));
  }

  public triggerJump(): void {
    this.ensureAudio();
    this.wantJump = true;
  }

  public updateAppearance(opts: {
    buddyName: string;
    buddyColor: string;
    equippedHat: string;
    themeId: string;
    sfxEnabled: boolean;
  }): void {
    this.buddyName = opts.buddyName || 'Smiley';
    this.sfxEnabled = opts.sfxEnabled;

    const mat = this.buddy.bodyMesh.material as THREE.MeshPhysicalMaterial;
    mat.color.set(opts.buddyColor);

    // Swap player accent if color matches
    const playerMat = this.player.bodyMesh.material as THREE.MeshPhysicalMaterial;
    playerMat.color.set(opts.buddyColor.toLowerCase() === '#ff5d73' ? '#14C998' : '#FF5D73');

    // Rebuild hat cleanly
    while (this.buddy.hatMount.children.length > 0) {
      const child = this.buddy.hatMount.children.pop()!;
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
          const m = (obj as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
    }
    if (opts.equippedHat) {
      this.buddy.hatMount.add(buildHatMesh(opts.equippedHat));
    }

    // Update sky, fog, grass, water colors
    const theme = getThemeById(opts.themeId);
    this.skyMat.uniforms.topColor.value.setHex(theme.skyTop);
    this.skyMat.uniforms.bottomColor.value.setHex(theme.skyBottom);
    (this.scene.fog as THREE.Fog).color.setHex(theme.fogColor);
    const oldTex = this.grassTex;
    this.grassTex = createGrassTexture(theme.grassColor);
    this.grassMat.map = this.grassTex;
    this.grassMat.needsUpdate = true;
    oldTex.dispose();
    (this.waterMesh.material as THREE.MeshStandardMaterial).color.setHex(theme.waterColor);
  }

  public startRace(): void {
    this.ensureAudio();
    this.phase = 'playing';
    this.timeLeft = MATCH_DURATION;
    this.playerScore = 0;
    this.buddyScore = 0;
    this.playerWaffles = 0;
    this.playerPickles = 0;
    this.winner = null;
    this.lastLeader = 'tie';
    this.statusLine = 'GO! Grab golden waffles & jump for flying pickles!';
    this.resetPositions();
    for (const c of this.collectibles) {
      c.active = true;
      c.respawnTimer = 0;
      c.group.visible = true;
    }
    this.playSfx('start');
    this.maybeReact(
      `Race time! First one to snag the most golden waffles and flying pickles wins! Ready? GO!`,
      'excited',
      'boing',
      true,
    );
    this.emitSnapshot(true);
  }

  private resetPositions(): void {
    this.player.x = -2.2;
    this.player.z = 2.6;
    this.player.y = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = 0;
    this.player.grounded = true;
    this.player.root.position.set(-2.2, 0, 2.6);

    this.buddy.x = 2.2;
    this.buddy.z = 2.6;
    this.buddy.y = 0;
    this.buddy.vx = 0;
    this.buddy.vy = 0;
    this.buddy.vz = 0;
    this.buddy.yaw = 0;
    this.buddy.grounded = true;
    this.buddy.root.position.set(2.2, 0, 2.6);
  }

  private spawnCollectibles(): void {
    // 10 golden waffles around the island
    const waffleSpots: Array<[number, number]> = [
      [0, -1.6],
      [-4.8, -3.4],
      [4.8, -3.4],
      [-8.4, -0.5],
      [8.4, -0.5],
      [-5.2, 6.2],
      [5.2, 6.2],
      [0, 8.2],
      [-3.5, -8.5],
      [3.5, -8.5],
    ];
    const waffleSideMat = new THREE.MeshStandardMaterial({
      color: 0xf4a226,
      metalness: 0.35,
      roughness: 0.32,
    });
    const waffleTopMat = new THREE.MeshStandardMaterial({
      map: this.waffleTex,
      metalness: 0.25,
      roughness: 0.3,
    });
    const butterMat = new THREE.MeshStandardMaterial({
      color: 0xfff59d,
      roughness: 0.25,
      emissive: 0xfde047,
      emissiveIntensity: 0.15,
    });
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });

    waffleSpots.forEach(([x, z], i) => {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.2, 20),
        [waffleSideMat, waffleTopMat, waffleTopMat],
      );
      disc.rotation.x = Math.PI / 2;
      disc.castShadow = true;
      g.add(disc);
      const butter = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), butterMat);
      butter.position.set(0, 0, 0.14);
      butter.rotation.z = 0.4;
      g.add(butter);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.74, 0.88, 24), auraMat);
      g.add(ring);

      g.position.set(x, 1.35, z);
      this.scene.add(g);
      this.collectibles.push({
        group: g,
        kind: 'waffle',
        active: true,
        respawnTimer: 0,
        baseY: 1.35,
        phase: i * 0.7,
        orbitAngle: 0,
        orbitRadius: 0,
        orbitCenterX: x,
        orbitCenterZ: z,
      });
    });

    // 4 swooping FLYING PICKLES (2 points each!) reachable via Jump / Jump Pads
    const pickleSpots: Array<[number, number, number]> = [
      [0, -6.5, 4.3],
      [-6.8, 3.5, 4.3],
      [6.8, 3.5, 4.3],
      [0, 1.0, 3.1],
    ];
    const pickleMat = new THREE.MeshStandardMaterial({
      color: 0x65a30d,
      roughness: 0.42,
      emissive: 0x365314,
      emissiveIntensity: 0.18,
    });
    const bumpMat = new THREE.MeshStandardMaterial({color: 0x4d7c0f, roughness: 0.55});
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });

    pickleSpots.forEach(([x, z, y], i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.72, 6, 12), pickleMat);
      body.rotation.z = Math.PI / 2;
      body.castShadow = true;
      g.add(body);
      for (let b = -1; b <= 1; b++) {
        const bump = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), bumpMat);
        bump.position.set(b * 0.26, 0.22, 0.18);
        g.add(bump);
      }
      const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.42), wingMat);
      wingL.position.set(0, 0.24, -0.32);
      g.add(wingL);
      const wingR = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.42), wingMat);
      wingR.position.set(0, 0.24, 0.32);
      g.add(wingR);

      g.position.set(x, y, z);
      this.scene.add(g);
      this.collectibles.push({
        group: g,
        kind: 'pickle',
        active: true,
        respawnTimer: 0,
        baseY: y,
        phase: i * 1.4,
        wingL,
        wingR,
        orbitAngle: i * 1.5,
        orbitRadius: i === 3 ? 3.2 : 1.15,
        orbitCenterX: x,
        orbitCenterZ: z,
      });
    });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number): void {
    const geo = new THREE.SphereGeometry(0.14, 8, 8);
    for (let i = 0; i < 8; i++) {
      const mat = this.particlePoolMat.clone();
      mat.color.setHex(colorHex);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 2.8 + Math.random() * 3.2;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 3.2 + Math.random() * 3.4,
        vz: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.48,
      });
    }
  }

  private ensureAudio(): void {
    if (!this.sfxEnabled) return;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  private playSfx(kind: 'jump' | 'spring' | 'waffle' | 'pickle' | 'start' | 'win' | 'lose'): void {
    if (!this.sfxEnabled) return;
    this.ensureAudio();
    const ctx = this.audioCtx;
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'jump') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'spring') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.28);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.31);
    } else if (kind === 'waffle') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (kind === 'pickle') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.06);
      osc.frequency.setValueAtTime(1046.5, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === 'start') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554.37, now + 0.09);
      osc.frequency.setValueAtTime(659.25, now + 0.18);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now);
      osc.stop(now + 0.38);
    } else if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(783.99, now + 0.2);
      osc.frequency.setValueAtTime(1046.5, now + 0.3);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.start(now);
      osc.stop(now + 0.6);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.32);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.37);
    }
  }

  private maybeReact(text: string, expression: Expression, sfx: SfxType, force = false): void {
    const now = performance.now();
    if (!force && now - this.lastReactionAt < 7500) return;
    this.lastReactionAt = now;
    this.statusLine = text;
    this.opts.onReaction(text, expression, sfx);
  }

  private stepCharacterPhysics(rig: CharacterRig, moveX: number, moveZ: number, jump: boolean, speed: number, dt: number): void {
    const mag = Math.hypot(moveX, moveZ);
    const nx = mag > 0.01 ? moveX / Math.max(1, mag) : 0;
    const nz = mag > 0.01 ? moveZ / Math.max(1, mag) : 0;

    rig.vx += (nx * speed - rig.vx) * Math.min(1, dt * 11);
    rig.vz += (nz * speed - rig.vz) * Math.min(1, dt * 11);

    if (jump && rig.grounded) {
      rig.vy = JUMP_VEL;
      rig.grounded = false;
      rig.squash = 1.24;
      if (rig === this.player) this.playSfx('jump');
    }

    rig.vy += GRAVITY * dt;
    rig.x += rig.vx * dt;
    rig.y += rig.vy * dt;
    rig.z += rig.vz * dt;

    // Keep safely on the island
    const dist = Math.hypot(rig.x, rig.z);
    if (dist > ARENA_RADIUS - 0.5) {
      const s = (ARENA_RADIUS - 0.5) / dist;
      rig.x *= s;
      rig.z *= s;
    }

    if (rig.y <= 0) {
      if (!rig.grounded && rig.vy < -5) rig.squash = 0.78;
      rig.y = 0;
      rig.vy = 0;
      rig.grounded = true;
    }

    // Bounce pad check
    for (const pad of this.jumpPads) {
      if (rig.grounded && Math.hypot(rig.x - pad.x, rig.z - pad.z) < 1.25) {
        rig.vy = PAD_JUMP_VEL;
        rig.grounded = false;
        rig.squash = 1.32;
        pad.bounceAnim = 1;
        if (rig === this.player) this.playSfx('spring');
      }
    }

    // Face movement direction smoothly
    const hSpeed = Math.hypot(rig.vx, rig.vz);
    if (hSpeed > 0.4) {
      const targetYaw = Math.atan2(rig.vx, rig.vz);
      let diff = targetYaw - rig.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.yaw += diff * Math.min(1, dt * 12);
    }

    // Squash & stretch recovery
    rig.squash += (1 - rig.squash) * Math.min(1, dt * 10);
    const inv = 1 / Math.sqrt(Math.max(0.5, rig.squash));
    rig.bodyGroup.scale.set(inv, rig.squash, inv);

    // Running limb pump & bouncy bob
    if (hSpeed > 0.35 && rig.grounded) {
      rig.walkPhase += dt * (8 + hSpeed * 0.9);
      rig.bodyGroup.position.y = Math.abs(Math.sin(rig.walkPhase)) * 0.16;
      rig.handL.position.z = Math.sin(rig.walkPhase) * 0.32;
      rig.handR.position.z = -Math.sin(rig.walkPhase) * 0.32;
      rig.footL.position.z = -Math.sin(rig.walkPhase) * 0.24;
      rig.footR.position.z = Math.sin(rig.walkPhase) * 0.24;
      rig.footL.position.y = 0.18 + Math.max(0, -Math.sin(rig.walkPhase)) * 0.1;
      rig.footR.position.y = 0.18 + Math.max(0, Math.sin(rig.walkPhase)) * 0.1;
    } else {
      rig.bodyGroup.position.y += (Math.sin(this.elapsed * 3.5) * 0.045 - rig.bodyGroup.position.y) * Math.min(1, dt * 8);
      rig.handL.position.z *= 0.86;
      rig.handR.position.z *= 0.86;
      rig.footL.position.z *= 0.86;
      rig.footR.position.z *= 0.86;
      rig.footL.position.y = 0.18;
      rig.footR.position.y = 0.18;
    }

    rig.root.position.set(rig.x, rig.y, rig.z);
    rig.root.rotation.y = rig.yaw;
  }

  private stepBuddyAi(dt: number): void {
    // Pick nearest active waffle (or nearby pickle if reachable)
    let target: Collectible | null = null;
    let bestScore = Infinity;
    for (const c of this.collectibles) {
      if (!c.active) continue;
      if (c.kind === 'pickle' && c.baseY > 3.6) continue; // Buddy mostly races ground waffles
      const d = Math.hypot(c.group.position.x - this.buddy.x, c.group.position.z - this.buddy.z);
      const weighted = c.kind === 'pickle' ? d * 0.85 : d;
      if (weighted < bestScore) {
        bestScore = weighted;
        target = c;
      }
    }

    let mx = 0;
    let mz = 0;
    let jump = false;
    if (target) {
      mx = target.group.position.x - this.buddy.x;
      mz = target.group.position.z - this.buddy.z;
      if (target.kind === 'pickle' && bestScore < 2.2) jump = true;
      else if (Math.random() < dt * 0.5) jump = true;
    }
    this.stepCharacterPhysics(this.buddy, mx, mz, jump, 6.2, dt);
  }

  private checkCollectibles(): void {
    for (const c of this.collectibles) {
      if (!c.active) continue;
      const cx = c.group.position.x;
      const cy = c.group.position.y;
      const cz = c.group.position.z;

      const pDist = Math.hypot(this.player.x - cx, this.player.y + 0.9 - cy, this.player.z - cz);
      const bDist = Math.hypot(this.buddy.x - cx, this.buddy.y + 0.9 - cy, this.buddy.z - cz);

      if (pDist < 1.38) {
        c.active = false;
        c.respawnTimer = c.kind === 'pickle' ? 5.2 : 3.8;
        c.group.visible = false;
        const pts = c.kind === 'pickle' ? 2 : 1;
        this.playerScore += pts;
        if (c.kind === 'pickle') {
          this.playerPickles += 1;
          this.spawnBurst(cx, cy, cz, 0x84cc16);
          this.playSfx('pickle');
          this.maybeReact('Whoa! You grabbed a flying pickle! No fair!', 'shocked', 'gasp');
        } else {
          this.playerWaffles += 1;
          this.spawnBurst(cx, cy, cz, 0xffd166);
          this.playSfx('waffle');
        }
        this.checkLeadChange();
        this.emitSnapshot(true);
      } else if (bDist < 1.32) {
        c.active = false;
        c.respawnTimer = c.kind === 'pickle' ? 5.2 : 3.8;
        c.group.visible = false;
        const pts = c.kind === 'pickle' ? 2 : 1;
        this.buddyScore += pts;
        this.spawnBurst(cx, cy, cz, c.kind === 'pickle' ? 0x84cc16 : 0xffd166);
        if (c.kind === 'pickle') {
          this.maybeReact('BOOM! Flying pickle is mine! Crunchy victory!', 'excited', 'cheer');
        }
        this.checkLeadChange();
        this.emitSnapshot(true);
      }
    }
  }

  private checkLeadChange(): void {
    const leader: 'player' | 'buddy' | 'tie' =
      this.playerScore > this.buddyScore
        ? 'player'
        : this.buddyScore > this.playerScore
          ? 'buddy'
          : 'tie';
    if (leader !== this.lastLeader && leader !== 'tie') {
      if (leader === 'player') {
        this.maybeReact('Hey! You took the lead! Watch out, turbo mode engaged!', 'shocked', 'grump');
      } else {
        this.maybeReact(`Haha! ${this.buddyName} takes the lead! Eat my syrup dust!`, 'happy', 'cheer');
      }
    }
    this.lastLeader = leader;
  }

  private emitSnapshot(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastSnapAt < 120) return;
    this.lastSnapAt = now;
    this.opts.onSnapshot({
      phase: this.phase,
      timeLeft: Math.max(0, Math.ceil(this.timeLeft)),
      playerScore: this.playerScore,
      buddyScore: this.buddyScore,
      playerWaffles: this.playerWaffles,
      playerPickles: this.playerPickles,
      winner: this.winner,
      statusLine: this.statusLine,
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.softTimerId = window.setTimeout(() => this.tick(), 33);
    } else {
      this.rafId = window.requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    this.elapsed += dt;

    // Gentle clouds & water bob
    this.clouds.forEach((c, i) => {
      c.position.x += Math.sin(this.elapsed * 0.14 + i) * dt * 0.35;
    });
    this.waterMesh.position.y = -1.35 + Math.sin(this.elapsed * 1.6) * 0.06;

    // Jump pads animation
    for (const pad of this.jumpPads) {
      if (pad.bounceAnim > 0) {
        pad.bounceAnim = Math.max(0, pad.bounceAnim - dt * 3.5);
        pad.padMesh.position.y = 0.24 + Math.sin(pad.bounceAnim * Math.PI) * 0.32;
      }
    }

    // Collectibles spin, hover & wings flap
    for (const c of this.collectibles) {
      if (!c.active) {
        if (this.phase === 'playing') {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.active = true;
            c.group.visible = true;
          }
        }
        continue;
      }
      if (c.kind === 'waffle') {
        c.group.rotation.y += dt * 2.2;
        c.group.position.y = c.baseY + Math.sin(this.elapsed * 3.2 + c.phase) * 0.2;
      } else {
        c.orbitAngle += dt * 1.2;
        c.group.position.set(
          c.orbitCenterX + Math.cos(c.orbitAngle) * c.orbitRadius,
          c.baseY + Math.sin(this.elapsed * 3.8 + c.phase) * 0.28,
          c.orbitCenterZ + Math.sin(c.orbitAngle) * c.orbitRadius,
        );
        c.group.rotation.y = -c.orbitAngle + Math.PI / 2;
        const flap = Math.sin(this.elapsed * 18 + c.phase) * 0.55;
        if (c.wingL) c.wingL.rotation.x = flap;
        if (c.wingR) c.wingR.rotation.x = -flap;
      }
    }

    // Update burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const s = Math.max(0.01, 1 - p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    if (this.phase === 'playing') {
      // Player input (keyboard + touch joystick)
      let ix = this.touchX;
      let iz = this.touchZ;
      if (this.inputKeys.has('w') || this.inputKeys.has('arrowup')) iz -= 1;
      if (this.inputKeys.has('s') || this.inputKeys.has('arrowdown')) iz += 1;
      if (this.inputKeys.has('a') || this.inputKeys.has('arrowleft')) ix -= 1;
      if (this.inputKeys.has('d') || this.inputKeys.has('arrowright')) ix += 1;

      const doJump = this.wantJump;
      this.wantJump = false;

      this.stepCharacterPhysics(this.player, ix, iz, doJump, 8.6, dt);
      this.stepBuddyAi(dt);
      this.checkCollectibles();

      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.phase = 'finished';
        this.winner =
          this.playerScore > this.buddyScore
            ? 'player'
            : this.buddyScore > this.playerScore
              ? 'buddy'
              : 'tie';
        const coinsEarned =
          15 +
          this.playerWaffles * 2 +
          this.playerPickles * 4 +
          (this.winner === 'player' ? 25 : this.winner === 'tie' ? 10 : 0);

        if (this.winner === 'player') {
          this.playSfx('win');
          this.maybeReact(
            `WHOA! You beat me ${this.playerScore} to ${this.buddyScore}! Okay, I demand a rematch!`,
            'shocked',
            'cheer',
            true,
          );
        } else if (this.winner === 'buddy') {
          this.playSfx('lose');
          this.maybeReact(
            `YEEHAW! I win ${this.buddyScore} to ${this.playerScore}! Who’s the waffle champion now?`,
            'excited',
            'cheer',
            true,
          );
        } else {
          this.playSfx('win');
          this.maybeReact(
            `A TIE at ${this.playerScore}?! Best friends think alike! Run it back!`,
            'happy',
            'boing',
            true,
          );
        }

        this.opts.onFinish({
          winner: this.winner,
          playerScore: this.playerScore,
          buddyScore: this.buddyScore,
          playerWaffles: this.playerWaffles,
          playerPickles: this.playerPickles,
          coinsEarned,
        });
        this.emitSnapshot(true);
      } else {
        this.emitSnapshot(false);
      }
    } else {
      // Lively idle showcase animation!
      const idleOrbit = this.elapsed * 0.45;
      this.buddy.bodyGroup.position.y = Math.abs(Math.sin(this.elapsed * 3.8)) * 0.22;
      this.buddy.root.rotation.y = Math.sin(idleOrbit) * 0.5;
      this.player.bodyGroup.position.y = Math.abs(Math.sin(this.elapsed * 3.4 + 1.2)) * 0.14;
      this.player.root.rotation.y = -Math.sin(idleOrbit) * 0.35;
    }

    // Smooth camera follow
    if (this.phase === 'playing') {
      this._v1.set(this.player.x * 0.72, 7.6 + Math.max(0, this.player.y * 0.35), this.player.z * 0.68 + 12.2);
      this._camLook.set(this.player.x * 0.85, 1.3 + Math.max(0, this.player.y * 0.35), this.player.z * 0.85);
    } else {
      this._v1.set(Math.sin(this.elapsed * 0.22) * 4.5, 6.2, 13.8);
      this._camLook.set(0, 1.5, 0.8);
    }
    this.camera.position.lerp(this._v1, Math.min(1, dt * 5));
    this._v2.copy(this._camLook);
    this.camera.lookAt(this._v2);

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.opts.container.clientWidth);
    const h = Math.max(1, this.opts.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    if (this.softTimerId !== null) window.clearTimeout(this.softTimerId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.resizeObs.disconnect();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
        else m.material?.dispose();
      }
    });
    this.waffleTex.dispose();
    this.grassTex.dispose();
    this.envRT.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
