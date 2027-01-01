import * as THREE from 'three';
import type {BodyMotion, CustomAccessory, Expression} from '../types';
import {buildCustomAccessoryGroup, disposeCustomAccessoryGroup} from './customAccessory3d';

export type HandGesture =
  | 'idle'
  | 'wave'
  | 'point'
  | 'clap'
  | 'cheer'
  | 'shocked'
  | 'shrug'
  | 'sleep'
  | 'clipboard'
  | 'magnifying'
  | 'holdRight'
  | 'holdBoth'
  | 'flail'
  | 'mic'
  | 'chinRub';

export interface SmileyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  /** Kept as empty hidden groups for backwards compatibility with PlayroomEngine (zero legs/feet rendered!). */
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  /** Independent Rec Room-style floating hands (zero connecting arms!). */
  leftHandPivot: THREE.Group;
  rightHandPivot: THREE.Group;
  leftHandAttach: THREE.Group;
  rightHandAttach: THREE.Group;
  weaponSocket: THREE.Group;
  hatMount: THREE.Group;
  customAccessoryMount: THREE.Group;
  faceMount: THREE.Group;
  hitSphere: THREE.Mesh;
  setColor: (hex: string) => void;
  setHat: (hatId: string) => void;
  setCustomAccessory: (acc: CustomAccessory | null) => void;
  setGesture: (gesture: HandGesture) => void;
  updateFace: (opts: {
    expression: Expression;
    elapsed: number;
    speaking: boolean;
    audioLevel?: number;
    lookX?: number;
    lookY?: number;
    dizzy?: boolean;
    blinkPhase?: number;
  }) => void;
  updateHands: (opts: {
    dt: number;
    elapsed: number;
    gesture: HandGesture;
    motion?: BodyMotion;
    motionProgress?: number;
    speaking: boolean;
    audioLevel?: number;
    lookX?: number;
    lookY?: number;
    bodyVelX: number;
    bodyVelY: number;
    bodyVelZ: number;
  }) => {
    bodyOffsetX: number;
    bodyOffsetY: number;
    bodyOffsetZ: number;
    bodyRotX: number;
    bodyRotY: number;
    bodyRotZ: number;
    squashY: number;
  };
  dispose: () => void;
}

const OUTLINE_COLOR = '#0D1F2D';

/** Crisp 4-band toon gradient map so Smiley looks smooth, rounded, and illustrated. */
let cachedToonGradient: THREE.DataTexture | null = null;
function getToonGradient(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  const data = new Uint8Array([
    142, 142, 142, 255,
    192, 192, 192, 255,
    236, 236, 236, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

function addOutlineHull(
  mesh: THREE.Mesh,
  thickness = 1.055,
  color = OUTLINE_COLOR,
): THREE.Mesh {
  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const hull = new THREE.Mesh(mesh.geometry, outlineMat);
  hull.scale.setScalar(thickness);
  hull.renderOrder = -1;
  hull.userData.isOutline = true;
  mesh.add(hull);
  return hull;
}

/** Smooth rounded black-outlined cartoon hats matching every item in HAT_CATALOG */
export function buildCartoonHat(hatId: string): THREE.Group {
  const g = new THREE.Group();
  const grad = getToonGradient();

  if (hatId === 'party') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.94, 24),
      new THREE.MeshToonMaterial({color: '#FF5D8F', gradientMap: grad}),
    );
    cone.position.y = 0.44;
    cone.castShadow = true;
    addOutlineHull(cone, 1.06);
    const stripeMat = new THREE.MeshToonMaterial({color: '#FFD166', gradientMap: grad});
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 10, 24), stripeMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.03;
    const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.038, 8, 20), stripeMat);
    midBand.rotation.x = Math.PI / 2;
    midBand.position.y = 0.42;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), stripeMat);
    pom.position.y = 0.93;
    addOutlineHull(pom, 1.12);
    g.add(cone, band, midBand, pom);
    g.rotation.z = -0.14;
    g.position.set(0.08, -0.02, 0.02);
  } else if (hatId === 'chef') {
    const whiteMat = new THREE.MeshToonMaterial({color: '#FFFFFF', gradientMap: grad});
    const trimMat = new THREE.MeshToonMaterial({color: '#DCE6EE', gradientMap: grad});
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.5, 0.3, 24), whiteMat);
    band.position.y = 0.12;
    band.castShadow = true;
    addOutlineHull(band, 1.055);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.035, 8, 24), trimMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.01;
    g.add(band, ribbon);

    const puffs: Array<[number, number, number, number]> = [
      [0, 0.48, 0, 0.39],
      [0.32, 0.43, 0.18, 0.29],
      [-0.32, 0.43, 0.18, 0.29],
      [0.28, 0.42, -0.22, 0.28],
      [-0.28, 0.42, -0.22, 0.28],
      [0, 0.46, 0.32, 0.28],
      [0, 0.46, -0.3, 0.27],
    ];
    for (const [px, py, pz, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), whiteMat);
      puff.position.set(px, py, pz);
      puff.castShadow = true;
      addOutlineHull(puff, 1.07);
      g.add(puff);
    }
    g.position.set(0, -0.05, 0);
  } else if (hatId === 'crown') {
    const gold = new THREE.MeshToonMaterial({color: '#FFC933', gradientMap: grad});
    const ruby = new THREE.MeshBasicMaterial({color: '#EF4444'});
    const sapph = new THREE.MeshBasicMaterial({color: '#0EA5E9'});
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.44, 0.3, 20), gold);
    band.position.y = 0.13;
    band.castShadow = true;
    addOutlineHull(band, 1.06);
    g.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 6), gold);
      spike.position.set(Math.cos(a) * 0.43, 0.39, Math.sin(a) * 0.43);
      addOutlineHull(spike, 1.1);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), gold);
      pearl.position.set(Math.cos(a) * 0.43, 0.55, Math.sin(a) * 0.43);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), i % 2 === 0 ? ruby : sapph);
      gem.position.set(Math.cos(a) * 0.47, 0.13, Math.sin(a) * 0.47);
      g.add(spike, pearl, gem);
    }
    g.position.y = -0.02;
  } else if (hatId === 'wizard') {
    const purple = new THREE.MeshToonMaterial({color: '#7C3AED', gradientMap: grad});
    const gold = new THREE.MeshToonMaterial({color: '#FACC15', gradientMap: grad});
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.085, 28), purple);
    brim.position.y = 0.02;
    brim.castShadow = true;
    addOutlineHull(brim, 1.045);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.47, 1.2, 24), purple);
    cone.position.y = 0.6;
    cone.rotation.z = -0.1;
    cone.castShadow = true;
    addOutlineHull(cone, 1.055);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 24), gold);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.12;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), gold);
    star.position.set(0.02, 0.52, 0.34);
    addOutlineHull(star, 1.12);
    g.add(brim, cone, ribbon, star);
    g.position.y = -0.06;
  } else if (hatId === 'cowboy') {
    const leather = new THREE.MeshToonMaterial({color: '#A05B28', gradientMap: grad});
    const bandMat = new THREE.MeshToonMaterial({color: '#4A2B15', gradientMap: grad});
    const gold = new THREE.MeshToonMaterial({color: '#FACC15', gradientMap: grad});
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.94, 0.08, 28), leather);
    brim.scale.set(1.08, 1, 0.94);
    brim.position.y = 0.01;
    brim.castShadow = true;
    addOutlineHull(brim, 1.045);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.49, 0.52, 20), leather);
    crown.position.y = 0.29;
    crown.castShadow = true;
    addOutlineHull(crown, 1.055);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 8, 24), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.1;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.13, 0.06), gold);
    buckle.position.set(0, 0.1, 0.49);
    addOutlineHull(buckle, 1.12);
    g.add(brim, crown, band, buckle);
    g.position.y = -0.04;
  } else if (hatId === 'halo') {
    const haloMat = new THREE.MeshBasicMaterial({color: '#FDE047'});
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.065, 14, 36), haloMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.42;
    ring.name = 'haloRing';
    addOutlineHull(ring, 1.09, '#9A6700');
    g.add(ring);
  } else if (hatId === 'shades') {
    const frameMat = new THREE.MeshBasicMaterial({color: '#0D1F2D'});
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: '#111827',
      roughness: 0.08,
      metalness: 0.65,
      clearcoat: 1.0,
    });
    const highlightMat = new THREE.MeshBasicMaterial({
      color: '#7DD3FC',
      transparent: true,
      opacity: 0.55,
    });
    const sunglasses = new THREE.Group();
    for (const s of [-1, 1]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.09), frameMat);
      frame.position.set(s * 0.29, 0, 0);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.105), lensMat);
      lens.position.set(s * 0.29, 0, 0.008);
      const shine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.115), highlightMat);
      shine.position.set(s * 0.29 - 0.1, 0, 0.01);
      shine.rotation.z = -0.35;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.68), frameMat);
      arm.position.set(s * 0.56, 0.05, -0.3);
      arm.rotation.y = -s * 0.2;
      sunglasses.add(frame, lens, shine, arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.09), frameMat);
    bridge.position.set(0, 0.06, 0);
    sunglasses.add(bridge);
    sunglasses.position.set(0, -0.68, 0.87);
    g.add(sunglasses);
  }

  return g;
}

/**
 * Create a front spherical cap whose UVs come from orthogonal planar projection
 * onto the XY plane facing +Z. That keeps the original 2D animated Smiley face
 * razor-sharp with ZERO stretching, squashing, or polar distortion when rotating!
 */
function buildPlanarProjectedFaceCap(radius: number, maxAngle = 1.04): THREE.BufferGeometry {
  const segU = 36;
  const segV = 36;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const maxXY = Math.sin(maxAngle);

  for (let iy = 0; iy <= segV; iy++) {
    const v = iy / segV; // 0 bottom -> 1 top
    const ny = (v * 2 - 1) * maxXY;
    for (let ix = 0; ix <= segU; ix++) {
      const u = ix / segU; // 0 left -> 1 right
      const nx = (u * 2 - 1) * maxXY;
      const lenSq = nx * nx + ny * ny;
      let px = nx;
      let py = ny;
      let pz = 0;
      if (lenSq > 0.96) {
        const s = Math.sqrt(0.96 / lenSq);
        px *= s;
        py *= s;
        pz = Math.sqrt(0.04);
      } else {
        pz = Math.sqrt(1 - lenSq);
      }
      positions.push(px * radius, py * radius, pz * radius);
      normals.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  const row = segU + 1;
  for (let iy = 0; iy < segV; iy++) {
    for (let ix = 0; ix < segU; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Draw Smiley's iconic original 2D face onto the crisp 512x512 transparent canvas. */
function drawSmileyFaceCanvas(
  ctx: CanvasRenderingContext2D,
  opts: {
    expression: Expression;
    elapsed: number;
    speaking: boolean;
    audioLevel: number;
    lookX: number;
    lookY: number;
    dizzy: boolean;
    bodyHex: string;
  },
): void {
  const W = 512;
  const H = 512;
  ctx.clearRect(0, 0, W, H);

  const ink = '#0B3547';
  const white = '#FFFFFF';
  const eyeRing = '#0C526B';

  // Soft glossy upper-left bubble shine matching original Smiley PNG art!
  ctx.save();
  ctx.translate(118, 118);
  ctx.rotate(-0.72);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const blinkCycle = opts.elapsed % 4.1;
  const isBlinking =
    !opts.dizzy &&
    opts.expression !== 'shocked' &&
    opts.expression !== 'sigh' &&
    blinkCycle > 3.88 &&
    blinkCycle < 4.04;

  const lx = THREE.MathUtils.clamp(opts.lookX, -1, 1);
  const ly = THREE.MathUtils.clamp(opts.lookY, -1, 1);
  const pupShiftX = lx * 14;
  const pupShiftY = -ly * 11;

  // --- EYES (faithful to original happy/excited/idle/sad/shocked/sigh PNGs) ---
  if (opts.expression === 'sigh') {
    // Closed curved sighing eyes with crisp white stroke + ink shadow
    for (const side of [-1, 1]) {
      const ex = 256 + side * 98;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(ex, 224, 48, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.strokeStyle = white;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(ex, 224, 48, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.restore();
    }
    // Cute cartoon puff cloud near mouth
    const puffOff = (opts.elapsed * 32) % 36;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = eyeRing;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(138 - puffOff, 324, 24, 0, Math.PI * 2);
    ctx.arc(112 - puffOff, 336, 18, 0, Math.PI * 2);
    ctx.arc(118 - puffOff, 306, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (opts.dizzy) {
    // Hilarious spinning spiral dizzy eyes when dragged/flung hard!
    for (const side of [-1, 1]) {
      const ex = 256 + side * 92;
      const ey = 236;
      ctx.save();
      ctx.fillStyle = white;
      ctx.strokeStyle = eyeRing;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 68, 76, side * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.translate(ex, ey);
      ctx.rotate(opts.elapsed * 7 * side);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.25) {
        const r = a * 2.8;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  } else if (isBlinking) {
    for (const side of [-1, 1]) {
      const ex = 256 + side * 94;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(ex - 54, 240);
      ctx.quadraticCurveTo(ex, 260, ex + 54, 240);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Big friendly original oval eyes
    for (const side of [-1, 1]) {
      const ex = 256 + side * 94;
      const ey = opts.expression === 'shocked' ? 236 : opts.expression === 'sad' ? 248 : 240;
      const rx = opts.expression === 'shocked' ? 74 : 70;
      const ry = opts.expression === 'shocked' ? 88 : 84;

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(side * 0.18);

      ctx.fillStyle = white;
      ctx.strokeStyle = eyeRing;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clip pupil cleanly inside sclera
      ctx.clip();

      // Big expressive navy pupil
      const prx = opts.expression === 'shocked' ? 30 : 38;
      const pry = opts.expression === 'shocked' ? 38 : 48;
      const px = -side * 10 + pupShiftX;
      const py = 4 + pupShiftY;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(px, py, prx, pry, -side * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Bright white eye sparkle
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.arc(px - 10, py - 15, opts.expression === 'shocked' ? 11 : 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 12, py + 12, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Playful sad lower eyelid push
      if (opts.expression === 'sad') {
        ctx.save();
        ctx.strokeStyle = eyeRing;
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 42, ey + 72);
        ctx.quadraticCurveTo(ex, ey + 56, ex + 42, ey + 72);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // --- EYEBROWS ---
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 19;
  ctx.lineCap = 'round';
  if (opts.expression === 'excited' || opts.expression === 'shocked') {
    const lift = opts.expression === 'shocked' ? -24 : -10;
    for (const side of [-1, 1]) {
      const bx = 256 + side * 98;
      ctx.beginPath();
      ctx.moveTo(bx - 42, 134 + lift);
      ctx.quadraticCurveTo(bx, 102 + lift, bx + 42, 130 + lift);
      ctx.stroke();
    }
  } else if (opts.expression === 'sad') {
    for (const side of [-1, 1]) {
      const bx = 256 + side * 96;
      ctx.beginPath();
      ctx.moveTo(bx - side * 46, 138);
      ctx.quadraticCurveTo(bx, 152, bx + side * 44, 174);
      ctx.stroke();
    }
  } else if (opts.expression === 'mad') {
    for (const side of [-1, 1]) {
      const bx = 256 + side * 96;
      ctx.beginPath();
      ctx.moveTo(bx - side * 48, 176);
      ctx.lineTo(bx + side * 48, 138);
      ctx.stroke();
    }
  } else if (opts.dizzy) {
    for (const side of [-1, 1]) {
      const bx = 256 + side * 96;
      ctx.beginPath();
      ctx.moveTo(bx - 40, 128 + side * 12);
      ctx.lineTo(bx + 40, 120 - side * 12);
      ctx.stroke();
    }
  }
  ctx.restore();

  // --- Rosy cheeks on happy/excited ---
  if (opts.expression === 'happy' || opts.expression === 'excited') {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 118, 168, 0.34)';
    ctx.beginPath();
    ctx.ellipse(122, 326, 36, 20, 0.14, 0, Math.PI * 2);
    ctx.ellipse(390, 326, 36, 20, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- MOUTH ---
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const openAmount = opts.speaking
    ? 0.45 + Math.min(1, opts.audioLevel || Math.abs(Math.sin(opts.elapsed * 15))) * 0.55
    : 0;

  if (opts.expression === 'shocked' || opts.dizzy) {
    // Classic shocked "O" mouth with crisp white ring
    const ry = opts.dizzy ? 28 + Math.sin(opts.elapsed * 12) * 8 : 42;
    ctx.fillStyle = ink;
    ctx.strokeStyle = white;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(256, 378, 36, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.expression === 'sigh') {
    ctx.fillStyle = ink;
    ctx.strokeStyle = white;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.ellipse(256, 326, 28, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.speaking && openAmount > 0.2) {
    // Animated talking mouth with tongue!
    const mw = 54 + openAmount * 14;
    const mh = 22 + openAmount * 36;
    ctx.fillStyle = '#2B0E18';
    ctx.strokeStyle = white;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(256, 374, mw, mh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#FF6F91';
    ctx.beginPath();
    ctx.ellipse(256, 396 + mh * 0.25, mw * 0.62, mh * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(256, 374, mw, mh, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (opts.expression === 'sad') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(202, 386);
    ctx.quadraticCurveTo(229, 360, 256, 374);
    ctx.quadraticCurveTo(283, 360, 310, 386);
    ctx.stroke();
  } else if (opts.expression === 'mad') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(200, 390);
    ctx.quadraticCurveTo(256, 354, 312, 390);
    ctx.stroke();
  } else {
    // Iconic wide friendly Smiley grin with subtle white under-shine
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(256, 318, 76, 0.72, Math.PI - 0.72);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 19;
    ctx.beginPath();
    ctx.arc(256, 312, 76, 0.72, Math.PI - 0.72);
    ctx.stroke();
  }
  ctx.restore();
}

/** Smooth Rec Room-style floating hand (NO arms!). */
function makeFloatingHand(
  xSign: number,
  handMat: THREE.MeshToonMaterial,
  cuffMat: THREE.MeshToonMaterial,
): {pivot: THREE.Group; attach: THREE.Group} {
  const pivot = new THREE.Group();
  pivot.position.set(xSign * 1.28, -0.18, 0.28);

  // Main rounded mitt palm
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 18), handMat);
  palm.scale.set(0.95, 1.05, 0.74);
  palm.castShadow = true;
  addOutlineHull(palm, 1.095);

  // Cute puffy thumb pointing inward
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.12, 8, 14), handMat);
  thumb.position.set(-xSign * 0.2, 0.08, 0.06);
  thumb.rotation.z = xSign * 0.72;
  addOutlineHull(thumb, 1.13);

  // Subtle rounded glove back/finger bump
  const fingers = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), handMat);
  fingers.scale.set(1.05, 0.65, 0.72);
  fingers.position.set(0, 0.14, 0.02);
  addOutlineHull(fingers, 1.1);

  // Minimal floating cuff accent (matches Smiley's color!)
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.042, 10, 20), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, -0.16, -0.02);
  addOutlineHull(cuff, 1.16);

  const attach = new THREE.Group();
  attach.position.set(0, 0.05, 0.18);

  pivot.add(palm, thumb, fingers, cuff, attach);
  return {pivot, attach};
}

export function buildSmileyCharacter(initialColor: string, hatId: string): SmileyRig {
  const root = new THREE.Group();
  const grad = getToonGradient();

  let currentColor = initialColor || '#00D2E2';

  const bodyMat = new THREE.MeshToonMaterial({
    color: currentColor,
    gradientMap: grad,
  });

  const cuffMat = new THREE.MeshToonMaterial({
    color: currentColor,
    gradientMap: grad,
  });

  const handMat = new THREE.MeshToonMaterial({
    color: '#FFFFFF',
    gradientMap: grad,
  });

  // Hidden dummy feet kept ONLY so PlayroomEngine doesn't throw if it accesses them
  const leftFoot = new THREE.Group();
  const rightFoot = new THREE.Group();
  leftFoot.visible = false;
  rightFoot.visible = false;

  // Main floating body sphere (centered at y = 0 in local space for true zero-gravity physics!)
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const headRadius = 0.92;
  const head = new THREE.Mesh(new THREE.SphereGeometry(headRadius, 56, 40), bodyMat);
  head.castShadow = true;
  head.receiveShadow = true;
  addOutlineHull(head, 1.055, OUTLINE_COLOR);
  bodyPivot.add(head);

  // Generous invisible hit sphere for easy finger grabbing on iPad & iPhone!
  const hitSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.22, 14, 12),
    new THREE.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false}),
  );
  hitSphere.userData.isSmileyHit = true;
  bodyPivot.add(hitSphere);

  // Crisp 2D animated face projected orthogonally onto a front spherical cap
  // => Zero stretching, zero squashing, zero polar distortion!
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 512;
  const faceCtx = faceCanvas.getContext('2d')!;
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.needsUpdate = true;

  const faceMount = new THREE.Group();
  bodyPivot.add(faceMount);

  const faceCap = new THREE.Mesh(
    buildPlanarProjectedFaceCap(headRadius + 0.012, 1.04),
    new THREE.MeshBasicMaterial({
      map: faceTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  faceMount.add(faceCap);

  // Initial face paint
  drawSmileyFaceCanvas(faceCtx, {
    expression: 'happy',
    elapsed: 0,
    speaking: false,
    audioLevel: 0,
    lookX: 0,
    lookY: 0,
    dizzy: false,
    bodyHex: currentColor,
  });

  // Two independent Rec Room-style FLOATING HANDS (no connecting arms!)
  const leftHand = makeFloatingHand(-1, handMat, cuffMat);
  const rightHand = makeFloatingHand(1, handMat, cuffMat);
  root.add(leftHand.pivot, rightHand.pivot);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0.04, 0.05, 0.16);
  rightHand.attach.add(weaponSocket);

  // Hat mount seated snugly on top of the spherical head
  const hatMount = new THREE.Group();
  hatMount.position.y = 0.8;
  bodyPivot.add(hatMount);
  let hatMesh = buildCartoonHat(hatId);
  hatMount.add(hatMesh);

  // User-designed custom 3D accessory mount (positioned relative to body center!)
  const customAccessoryMount = new THREE.Group();
  bodyPivot.add(customAccessoryMount);
  let customAccMesh: THREE.Group | null = null;

  let activeGesture: HandGesture = 'idle';

  // Smooth spring velocities for independent floating hands
  const lhPos = new THREE.Vector3(-1.3, -0.18, 0.28);
  const rhPos = new THREE.Vector3(1.3, -0.18, 0.28);
  const lhVel = new THREE.Vector3();
  const rhVel = new THREE.Vector3();

  let lastFaceDraw = -1;

  const setColor = (hex: string) => {
    currentColor = hex || '#00D2E2';
    bodyMat.color.set(currentColor);
    cuffMat.color.set(currentColor);
  };

  const setHat = (nextHat: string) => {
    hatMount.remove(hatMesh);
    hatMesh = buildCartoonHat(nextHat);
    hatMount.add(hatMesh);
  };

  const setCustomAccessory = (acc: CustomAccessory | null) => {
    if (customAccMesh) {
      customAccessoryMount.remove(customAccMesh);
      disposeCustomAccessoryGroup(customAccMesh);
      customAccMesh = null;
    }
    if (acc && Array.isArray(acc.strokes) && acc.strokes.length > 0) {
      customAccMesh = buildCustomAccessoryGroup(acc, true);
      customAccessoryMount.add(customAccMesh);
    }
  };

  const setGesture = (g: HandGesture) => {
    activeGesture = g;
  };

  const updateFace = ({
    expression,
    elapsed,
    speaking,
    audioLevel = 0,
    lookX = 0,
    lookY = 0,
    dizzy = false,
  }: {
    expression: Expression;
    elapsed: number;
    speaking: boolean;
    audioLevel?: number;
    lookX?: number;
    lookY?: number;
    dizzy?: boolean;
  }) => {
    // Repaint canvas cleanly at ~30fps (silky smooth & light on iPad!)
    if (elapsed - lastFaceDraw >= 0.032 || lastFaceDraw < 0) {
      lastFaceDraw = elapsed;
      drawSmileyFaceCanvas(faceCtx, {
        expression,
        elapsed,
        speaking,
        audioLevel,
        lookX,
        lookY,
        dizzy,
        bodyHex: currentColor,
      });
      faceTex.needsUpdate = true;
    }

    const halo = hatMount.getObjectByName('haloRing');
    if (halo) {
      halo.position.y = 0.42 + Math.sin(elapsed * 3.2) * 0.055;
    }
  };

  const updateHands = ({
    dt,
    elapsed,
    gesture,
    motion = '',
    motionProgress = 0,
    speaking,
    audioLevel = 0,
    lookX = 0,
    lookY = 0,
    bodyVelX,
    bodyVelY,
    bodyVelZ,
  }: {
    dt: number;
    elapsed: number;
    gesture: HandGesture;
    motion?: BodyMotion;
    motionProgress?: number;
    speaking: boolean;
    audioLevel?: number;
    lookX?: number;
    lookY?: number;
    bodyVelX: number;
    bodyVelY: number;
    bodyVelZ: number;
  }) => {
    const g = gesture || activeGesture;
    const mp = THREE.MathUtils.clamp(motionProgress, 0, 1);
    // Smooth bell envelope so AI-directed body/hand poses blend in & out organically!
    const env = motion ? Math.sin(mp * Math.PI) : 0;

    // Subtle organic idle motion (zero robotic repetition)
    const breathe = Math.sin(elapsed * 2.1);
    let ltx = -1.28 + Math.sin(elapsed * 1.45) * 0.14 + Math.cos(elapsed * 0.72) * 0.08 + lookX * 0.18;
    let lty = -0.18 + Math.sin(elapsed * 1.85 + 0.6) * 0.18 + lookY * 0.16;
    let ltz = 0.34 + Math.cos(elapsed * 1.25) * 0.12;

    let rtx = 1.28 + Math.sin(elapsed * 1.52 + 1.4) * 0.14 + Math.cos(elapsed * 0.8) * 0.08 + lookX * 0.18;
    let rty = -0.18 + Math.sin(elapsed * 1.75 + 2.1) * 0.18 + lookY * 0.16;
    let rtz = 0.34 + Math.sin(elapsed * 1.15) * 0.12;

    let lrx = lookY * -0.15;
    let lrz = 0.24 + Math.sin(elapsed * 1.7) * 0.16;
    let rrx = lookY * -0.15;
    let rrz = -0.24 - Math.cos(elapsed * 1.6) * 0.16;

    // Dynamic freeform body targets driven by mood, speaking voice, and AI motion cues!
    let bodyOffsetX = 0;
    let bodyOffsetY = breathe * 0.05;
    let bodyOffsetZ = 0;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let bodyRotZ = 0;
    let squashY = 1 + breathe * 0.015;

    if (speaking) {
      const amp = Math.min(1, Math.max(0.25, audioLevel || Math.abs(Math.sin(elapsed * 9.5))));
      lty += Math.abs(Math.sin(elapsed * 6.8)) * 0.22 * amp;
      rty += Math.abs(Math.cos(elapsed * 6.2)) * 0.28 * amp;
      ltx += Math.sin(elapsed * 4.3) * 0.16;
      rtx += Math.cos(elapsed * 3.9) * 0.18;
      ltz += 0.22 + amp * 0.14;
      rtz += 0.26 + amp * 0.16;
      lrz = 0.32 + Math.sin(elapsed * 7.2) * 0.34 * amp;
      rrz = -0.32 - Math.cos(elapsed * 6.9) * 0.36 * amp;
      bodyOffsetY += Math.abs(Math.sin(elapsed * 5.2)) * 0.08 * amp;
      bodyRotZ += Math.sin(elapsed * 3.4) * 0.08 * amp;
      bodyRotX += Math.cos(elapsed * 4.1) * 0.05 * amp;
      squashY = 1 + Math.sin(elapsed * 10.4) * 0.045 * amp;
    }

    // Apply freeform AI-directed body & hand actions!
    if (motion && env > 0.01) {
      switch (motion) {
        case 'wave_big':
          rtx = 1.42 + Math.sin(elapsed * 12) * 0.32;
          rty = 0.78 + Math.cos(elapsed * 12) * 0.12;
          rtz = 0.55;
          rrz = -0.25 + Math.sin(elapsed * 12) * 0.62;
          ltx = -1.24;
          lty = -0.25;
          bodyRotZ -= 0.14 * env;
          bodyOffsetY += Math.abs(Math.sin(elapsed * 6)) * 0.14 * env;
          break;
        case 'cheer_jump':
          ltx = -1.32 + Math.sin(elapsed * 10) * 0.15;
          rtx = 1.32 - Math.sin(elapsed * 10) * 0.15;
          lty = 1.05 + Math.abs(Math.sin(elapsed * 10)) * 0.26;
          rty = 1.05 + Math.abs(Math.cos(elapsed * 10)) * 0.26;
          ltz = 0.35;
          rtz = 0.35;
          bodyOffsetY += Math.abs(Math.sin(mp * Math.PI * 2.5)) * 0.55;
          squashY = 1 + Math.sin(mp * Math.PI * 5) * 0.12 * env;
          break;
        case 'think_chin':
          rtx = 0.3 + Math.sin(elapsed * 4.8) * 0.08;
          rty = -0.34 + Math.cos(elapsed * 4.8) * 0.05;
          rtz = 1.05;
          rrx = -0.6;
          rrz = 0.42;
          ltx = -0.82;
          lty = -0.52;
          ltz = 0.68;
          bodyRotZ += 0.16 * env;
          bodyRotX -= 0.08 * env;
          break;
        case 'lean_peek':
          bodyOffsetZ += 0.72 * env;
          bodyOffsetX += Math.sin(mp * Math.PI * 2) * 0.28 * env;
          bodyRotX += 0.14 * env;
          ltx = -0.95;
          rtx = 0.95;
          lty = -0.18;
          rty = -0.18;
          ltz = 0.95;
          rtz = 0.95;
          break;
        case 'spin_flip':
          bodyRotY += mp * Math.PI * 2;
          bodyOffsetY += Math.sin(mp * Math.PI) * 0.45;
          ltx = -1.5;
          rtx = 1.5;
          lty = 0.2;
          rty = 0.2;
          squashY = 1 + Math.sin(mp * Math.PI) * 0.1;
          break;
        case 'shrug':
          ltx = -1.42;
          rtx = 1.42;
          lty = 0.38;
          rty = 0.38;
          lrz = 1.05;
          rrz = -1.05;
          bodyRotZ += Math.sin(elapsed * 3) * 0.09 * env;
          bodyOffsetY += 0.12 * env;
          break;
        case 'roast_point':
          rtx = 0.48 + Math.sin(elapsed * 8) * 0.08;
          rty = 0.05 + Math.cos(elapsed * 6) * 0.06;
          rtz = 1.32;
          rrx = -0.45;
          ltx = -1.02;
          lty = -0.25;
          ltz = 0.72;
          lrz = -0.4;
          bodyOffsetZ += 0.32 * env;
          bodyRotY += -0.18 * env;
          bodyRotZ -= 0.1 * env;
          break;
        case 'facepalm':
          rtx = 0.18;
          rty = 0.18;
          rtz = 1.06;
          rrx = 0.3;
          rrz = 0.52;
          ltx = -1.18;
          lty = -0.4;
          bodyRotX += 0.22 * env;
          bodyRotZ += Math.sin(elapsed * 5) * 0.08 * env;
          break;
        case 'stretch_reach':
          ltx = -1.05;
          rtx = 1.05;
          lty = 1.18;
          rty = 1.18;
          ltz = 0.22;
          rtz = 0.22;
          squashY = 1 + 0.14 * env;
          bodyOffsetY += 0.22 * env;
          break;
        case 'silly_wiggle':
          bodyRotZ += Math.sin(elapsed * 14) * 0.26 * env;
          bodyOffsetX += Math.sin(elapsed * 7) * 0.32 * env;
          ltx = -1.35 + Math.sin(elapsed * 13) * 0.32;
          rtx = 1.35 + Math.cos(elapsed * 13) * 0.32;
          lty = 0.3 + Math.cos(elapsed * 11) * 0.36;
          rty = 0.3 + Math.sin(elapsed * 11) * 0.36;
          break;
        case 'sleep_curl':
          ltx = -0.68;
          rtx = 0.68;
          lty = -0.48;
          rty = -0.48;
          ltz = 0.85;
          rtz = 0.85;
          bodyRotZ += 0.26 * env;
          bodyOffsetY -= 0.22 * env;
          squashY = 1 - 0.07 * env;
          break;
        case 'proud_pose':
          ltx = -1.08;
          rtx = 1.08;
          lty = -0.22;
          rty = -0.22;
          ltz = 0.62;
          rtz = 0.62;
          lrz = -0.5;
          rrz = 0.5;
          bodyOffsetY += 0.18 * env;
          bodyRotX -= 0.14 * env;
          squashY = 1 + 0.06 * env;
          break;
        case 'startle_jump':
          ltx = -1.45;
          rtx = 1.45;
          lty = 0.72 + Math.sin(elapsed * 24) * 0.08;
          rty = 0.72 - Math.sin(elapsed * 24) * 0.08;
          ltz = 0.65;
          rtz = 0.65;
          bodyOffsetY += Math.sin(mp * Math.PI) * 0.62;
          bodyOffsetZ -= 0.25 * env;
          squashY = 1 + Math.sin(mp * Math.PI) * 0.13;
          break;
        case 'curious_tilt':
          bodyRotZ += 0.3 * env;
          bodyOffsetX += 0.18 * env;
          rtx = 1.05;
          rty = 0.42;
          rtz = 0.68;
          ltx = -1.24;
          lty = -0.3;
          break;
        case 'bounce_groove':
          bodyOffsetY += Math.abs(Math.sin(elapsed * 7.5)) * 0.28 * env;
          bodyRotZ += Math.sin(elapsed * 3.75) * 0.2 * env;
          ltx = -1.22 + Math.sin(elapsed * 3.75) * 0.25;
          rtx = 1.22 + Math.sin(elapsed * 3.75) * 0.25;
          lty = 0.25 + Math.sin(elapsed * 7.5) * 0.32;
          rty = 0.25 - Math.sin(elapsed * 7.5) * 0.32;
          squashY = 1 - Math.abs(Math.cos(elapsed * 7.5)) * 0.06 * env;
          break;
        case 'salute':
          rtx = 0.62;
          rty = 0.56;
          rtz = 0.88;
          rrz = 0.85;
          ltx = -1.06;
          lty = -0.45;
          ltz = 0.38;
          bodyOffsetY += 0.1 * env;
          bodyRotX -= 0.06 * env;
          break;
        case 'cross_arms':
          ltx = 0.34;
          rtx = -0.34;
          lty = -0.28;
          rty = -0.28;
          ltz = 0.98;
          rtz = 1.08;
          lrz = -1.1;
          rrz = 1.1;
          bodyRotZ -= 0.08 * env;
          break;
        case 'peekaboo':
          if (mp < 0.55) {
            ltx = -0.42;
            rtx = 0.42;
            lty = 0.16;
            rty = 0.16;
            ltz = 1.06;
            rtz = 1.06;
          } else {
            ltx = -1.48;
            rtx = 1.48;
            lty = 0.42;
            rty = 0.42;
            ltz = 0.72;
            rtz = 0.72;
            bodyOffsetZ += 0.48 * env;
          }
          break;
      }
    }

    if (g === 'wave') {
      rtx = 1.36 + Math.sin(elapsed * 10) * 0.24;
      rty = 0.65 + Math.cos(elapsed * 10) * 0.08;
      rtz = 0.45;
      rrz = -0.3 + Math.sin(elapsed * 10) * 0.52;
    } else if (g === 'point') {
      rtx = 0.72;
      rty = 0.12 + Math.sin(elapsed * 4) * 0.05;
      rtz = 1.15;
      rrx = -0.5;
    } else if (g === 'clap') {
      const clap = Math.pow(Math.abs(Math.sin(elapsed * 11)), 1.6);
      ltx = -0.18 - clap * 0.48;
      rtx = 0.18 + clap * 0.48;
      lty = -0.04;
      rty = -0.04;
      ltz = 1.02;
      rtz = 1.02;
      lrz = -0.3;
      rrz = 0.3;
    } else if (g === 'cheer' && !motion) {
      ltx = -1.25 + Math.sin(elapsed * 9) * 0.1;
      rtx = 1.25 - Math.sin(elapsed * 9) * 0.1;
      lty = 0.92 + Math.abs(Math.sin(elapsed * 9)) * 0.24;
      rty = 0.92 + Math.abs(Math.cos(elapsed * 9)) * 0.24;
      ltz = 0.32;
      rtz = 0.32;
    } else if (g === 'shocked' && !motion) {
      ltx = -0.78;
      rtx = 0.78;
      lty = 0.14 + Math.sin(elapsed * 22) * 0.04;
      rty = 0.14 - Math.sin(elapsed * 22) * 0.04;
      ltz = 0.92;
      rtz = 0.92;
    } else if (g === 'shrug' && !motion) {
      ltx = -1.35;
      rtx = 1.35;
      lty = 0.32;
      rty = 0.32;
      lrz = 0.9;
      rrz = -0.9;
    } else if (g === 'sleep') {
      ltx = -0.95;
      rtx = 0.95;
      lty = -0.45 + Math.sin(elapsed * 1.4) * 0.05;
      rty = -0.45 + Math.sin(elapsed * 1.4) * 0.05;
      ltz = 0.48;
      rtz = 0.48;
    } else if (g === 'clipboard') {
      ltx = -0.62;
      lty = -0.14;
      ltz = 1.15;
      rtx = 0.12 + Math.sin(elapsed * 14) * 0.22;
      rty = -0.1 + Math.cos(elapsed * 6) * 0.14;
      rtz = 1.3;
      rrx = -0.35;
    } else if (g === 'magnifying') {
      rtx = 0.42;
      rty = 0.22 + Math.sin(elapsed * 2.5) * 0.08;
      rtz = 1.24;
      ltx = -1.24;
      lty = -0.25;
      ltz = 0.42;
    } else if (g === 'mic') {
      rtx = 0.36;
      rty = -0.28 + Math.sin(elapsed * 8) * 0.08;
      rtz = 1.18;
      ltx = -1.28;
      lty = 0.55 + Math.sin(elapsed * 6) * 0.18;
      ltz = 0.4;
    } else if (g === 'holdRight') {
      rtx = 0.85;
      rty = -0.05 + Math.sin(elapsed * 3) * 0.08;
      rtz = 0.96;
      ltx = -1.28;
      lty = -0.12;
      ltz = 0.35;
    } else if (g === 'holdBoth') {
      ltx = -0.66;
      rtx = 0.66;
      lty = -0.26;
      rty = -0.26;
      ltz = 1.05;
      rtz = 1.05;
    } else if (g === 'chinRub') {
      rtx = 0.28 + Math.sin(elapsed * 5.2) * 0.09;
      rty = -0.34 + Math.cos(elapsed * 5.2) * 0.06;
      rtz = 1.02;
      rrx = -0.65 + Math.sin(elapsed * 5.2) * 0.12;
      rrz = 0.38;
      ltx = -0.92;
      lty = -0.52 + Math.sin(elapsed * 1.8) * 0.03;
      ltz = 0.56;
      lrz = 0.18;
    } else if (g === 'flail') {
      ltx = -1.38 + Math.sin(elapsed * 22) * 0.32;
      rtx = 1.38 + Math.cos(elapsed * 20) * 0.32;
      lty = 0.48 + Math.cos(elapsed * 18) * 0.45;
      rty = 0.48 + Math.sin(elapsed * 19) * 0.45;
      ltz = 0.28 + Math.sin(elapsed * 16) * 0.28;
      rtz = 0.28 + Math.cos(elapsed * 16) * 0.28;
      lrz = Math.sin(elapsed * 18) * 1.1;
      rrz = Math.cos(elapsed * 18) * 1.1;
    }

    // Add elastic lag from Smiley's body velocity so floating hands trail convincingly!
    const lagX = THREE.MathUtils.clamp(-bodyVelX * 0.085, -0.75, 0.75);
    const lagY = THREE.MathUtils.clamp(-bodyVelY * 0.085, -0.75, 0.75);
    const lagZ = THREE.MathUtils.clamp(-bodyVelZ * 0.06, -0.5, 0.5);

    const stiff = 115;
    const damp = 12;
    const stepDt = Math.min(0.05, Math.max(0.001, dt));

    lhVel.x += ((ltx + lagX - lhPos.x) * stiff - lhVel.x * damp) * stepDt;
    lhVel.y += ((lty + lagY - lhPos.y) * stiff - lhVel.y * damp) * stepDt;
    lhVel.z += ((ltz + lagZ - lhPos.z) * stiff - lhVel.z * damp) * stepDt;
    lhPos.addScaledVector(lhVel, stepDt);

    rhVel.x += ((rtx + lagX - rhPos.x) * stiff - rhVel.x * damp) * stepDt;
    rhVel.y += ((rty + lagY - rhPos.y) * stiff - rhVel.y * damp) * stepDt;
    rhVel.z += ((rtz + lagZ - rhPos.z) * stiff - rhVel.z * damp) * stepDt;
    rhPos.addScaledVector(rhVel, stepDt);

    leftHand.pivot.position.copy(lhPos);
    rightHand.pivot.position.copy(rhPos);
    leftHand.pivot.rotation.x = THREE.MathUtils.damp(leftHand.pivot.rotation.x, lrx, 10, stepDt);
    leftHand.pivot.rotation.z = THREE.MathUtils.damp(leftHand.pivot.rotation.z, lrz, 10, stepDt);
    rightHand.pivot.rotation.x = THREE.MathUtils.damp(rightHand.pivot.rotation.x, rrx, 10, stepDt);
    rightHand.pivot.rotation.z = THREE.MathUtils.damp(rightHand.pivot.rotation.z, rrz, 10, stepDt);

    return {
      bodyOffsetX,
      bodyOffsetY,
      bodyOffsetZ,
      bodyRotX,
      bodyRotY,
      bodyRotZ,
      squashY,
    };
  };

  const dispose = () => {
    faceTex.dispose();
    if (customAccMesh) {
      disposeCustomAccessoryGroup(customAccMesh);
      customAccMesh = null;
    }
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      }
    });
  };

  return {
    root,
    bodyPivot,
    leftFoot,
    rightFoot,
    leftHandPivot: leftHand.pivot,
    rightHandPivot: rightHand.pivot,
    leftHandAttach: leftHand.attach,
    rightHandAttach: rightHand.attach,
    weaponSocket,
    hatMount,
    customAccessoryMount,
    faceMount,
    hitSphere,
    setColor,
    setHat,
    setCustomAccessory,
    setGesture,
    updateFace,
    updateHands,
    dispose,
  };
}
