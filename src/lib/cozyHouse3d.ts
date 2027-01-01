import * as THREE from 'three';

export const WING_SIZE = 12;
export const WALL_HEIGHT = 4.6;
export const DOOR_WIDTH = 5.4;
export const DOOR_HEIGHT = 3.55;

export type WingThemeKind = 'hearth' | 'sunroom' | 'reading' | 'music';

export interface WingCoord {
  wingIndex: number;
  gx: number;
  gz: number;
  cx: number;
  cz: number;
  theme: WingThemeKind;
  name: string;
}

const WING_NAMES: Record<WingThemeKind, string[]> = {
  hearth: ['Hearth Lounge', 'Fireside Room', 'Amber Den', 'Warm Parlor'],
  sunroom: ['Sunroom', 'Garden Wing', 'Conservatory', 'Breeze Room'],
  reading: ['Reading Nook', 'Book Corner', 'Study Lounge', 'Story Wing'],
  music: ['Cocoa Den', 'Music Corner', 'Chill Loft', 'Vinyl Lounge'],
};

const THEME_ORDER: WingThemeKind[] = ['hearth', 'sunroom', 'reading', 'music'];

/**
 * Deterministic integer spiral coordinates so the house grows outward seamlessly
 * wing-by-wing around Wing 0 without ever stretching existing rooms!
 */
export function getWingGrid(wingIndex: number): {gx: number; gz: number} {
  if (wingIndex <= 0) return {gx: 0, gz: 0};
  let x = 0;
  let z = 0;
  let step = 1;
  let count = 0;
  while (count < wingIndex) {
    for (let i = 0; i < step && count < wingIndex; i++) {
      x += 1;
      count += 1;
    }
    for (let i = 0; i < step && count < wingIndex; i++) {
      z -= 1;
      count += 1;
    }
    step += 1;
    for (let i = 0; i < step && count < wingIndex; i++) {
      x -= 1;
      count += 1;
    }
    for (let i = 0; i < step && count < wingIndex; i++) {
      z += 1;
      count += 1;
    }
    step += 1;
  }
  return {gx: x, gz: z};
}

export function getWingInfo(wingIndex: number): WingCoord {
  const idx = Math.max(0, Math.floor(wingIndex));
  const {gx, gz} = getWingGrid(idx);
  const theme = THEME_ORDER[idx % THEME_ORDER.length];
  const names = WING_NAMES[theme];
  const name =
    idx === 0 ? 'Main Hearth Lounge' : `${names[Math.floor(idx / 4) % names.length]} #${idx + 1}`;
  return {
    wingIndex: idx,
    gx,
    gz,
    cx: gx * WING_SIZE,
    cz: gz * WING_SIZE,
    theme,
    name,
  };
}

/** Local sleeping corner coordinates inside a wing (on the cozy plush beanbag daybed). */
export function getWingSleepSpot(wingIndex: number): {x: number; z: number} {
  const info = getWingInfo(wingIndex);
  return {x: info.cx - 4.15, z: info.cz + 3.85};
}

/** The 2 barstool hangout positions right in front of the wing's Root Beer Bar. */
export function getWingBarSpots(wingIndex: number): Array<{x: number; z: number}> {
  const info = getWingInfo(wingIndex);
  return [
    {x: info.cx + 3.05, z: info.cz + 2.55},
    {x: info.cx + 4.25, z: info.cz + 2.55},
  ];
}

/** Tiny frosted glass mug of root beer with fluffy white foam head (for bar & Smiley hands!). */
export function buildRootBeerMugProp(scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Dark amber frothy root beer soda core
  const soda = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.082, 0.2, 12),
    new THREE.MeshStandardMaterial({color: '#4A2210', roughness: 0.25, metalness: 0.05}),
  );
  soda.position.y = 0.11;
  g.add(soda);

  // Subtle frosted glass outer rim
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.098, 0.094, 0.24, 14),
    new THREE.MeshStandardMaterial({
      color: '#E9F4FA',
      roughness: 0.12,
      transparent: true,
      opacity: 0.42,
    }),
  );
  glass.position.y = 0.12;
  g.add(glass);

  // Fluffy white cream foam cap!
  const foam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.096, 0.094, 0.058, 12),
    new THREE.MeshStandardMaterial({color: '#FFF9ED', roughness: 0.92}),
  );
  foam.position.y = 0.235;
  g.add(foam);
  const puff = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 10, 8),
    new THREE.MeshStandardMaterial({color: '#FFFDF7', roughness: 0.92}),
  );
  puff.scale.set(1.05, 0.62, 1.05);
  puff.position.set(0.015, 0.265, 0);
  g.add(puff);

  // Thick glass mug handle
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.018, 8, 12, Math.PI),
    new THREE.MeshStandardMaterial({color: '#E3F0F7', roughness: 0.15, transparent: true, opacity: 0.6}),
  );
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.095, 0.125, 0);
  g.add(handle);

  return g;
}

function makeCanvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, isColor = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Rich warm honey-oak plank floor texture + matching subtle bump texture. */
function createOakFloorTextures(): {color: THREE.CanvasTexture; bump: THREE.CanvasTexture} {
  const color = makeCanvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#B88454';
    ctx.fillRect(0, 0, 512, 512);
    const plankH = 64;
    const tones = ['#B98352', '#AC7547', '#C28D5C', '#B17B4C', '#C79464', '#A66F42'];
    for (let row = 0; row < 512 / plankH; row++) {
      const y = row * plankH;
      const offset = (row % 3) * 108;
      for (let col = -1; col < 4; col++) {
        const x = col * 224 + offset;
        const base = tones[(row * 5 + col + 7) % tones.length];
        const grad = ctx.createLinearGradient(x, y, x, y + plankH);
        grad.addColorStop(0, base);
        grad.addColorStop(0.5, base);
        grad.addColorStop(1, '#9E683B');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, 222, plankH - 2);

        // Organic wood grain waves
        ctx.strokeStyle = 'rgba(72, 42, 18, 0.14)';
        ctx.lineWidth = 1.4;
        for (let g = 0; g < 7; g++) {
          const gy = y + 6 + g * 8;
          ctx.beginPath();
          ctx.moveTo(x, gy);
          ctx.bezierCurveTo(
            x + 70,
            gy + ((row + g) % 2 === 0 ? 3.5 : -3.5),
            x + 150,
            gy - ((row + g) % 3 === 0 ? 2.5 : -2),
            x + 222,
            gy,
          );
          ctx.stroke();
        }
        // Occasional soft wood knot
        if ((row + col) % 3 === 0) {
          const kx = x + 65 + ((row * 37) % 110);
          const ky = y + 18 + ((col * 19 + 40) % 26);
          ctx.fillStyle = 'rgba(84, 48, 22, 0.22)';
          ctx.beginPath();
          ctx.ellipse(kx, ky, 9, 4, 0.12, 0, Math.PI * 2);
          ctx.fill();
        }
        // Beveled plank seam
        ctx.fillStyle = 'rgba(64, 36, 14, 0.42)';
        ctx.fillRect(x + 222, y, 2, plankH);
        ctx.fillStyle = 'rgba(255, 228, 190, 0.09)';
        ctx.fillRect(x, y, 222, 2);
      }
      ctx.fillStyle = 'rgba(64, 36, 14, 0.38)';
      ctx.fillRect(0, y + plankH - 2, 512, 2);
    }
  });
  color.wrapS = color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(3, 3);

  const bump = makeCanvasTex(
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#999999';
      ctx.fillRect(0, 0, 512, 512);
      const plankH = 64;
      for (let row = 0; row < 512 / plankH; row++) {
        const y = row * plankH;
        const offset = (row % 3) * 108;
        ctx.fillStyle = '#303030';
        ctx.fillRect(0, y + plankH - 2, 512, 2);
        for (let col = -1; col < 4; col++) {
          const x = col * 224 + offset;
          ctx.fillRect(x + 222, y, 2, plankH);
        }
      }
    },
    false,
  );
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 3);

  return {color, bump};
}

/** Warm Venetian plaster + crisp recessed wood wainscoting wall texture. */
function createCozyWallTexture(upperHex: string, lowerHex: string): THREE.CanvasTexture {
  return makeCanvasTex(512, 512, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 355);
    g.addColorStop(0, '#FFFBF4');
    g.addColorStop(1, upperHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 355);

    // Subtle brushed plaster grain
    for (let i = 0; i < 420; i++) {
      const px = (i * 97) % 512;
      const py = (i * 53) % 350;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 102, 74, 0.03)' : 'rgba(255, 255, 255, 0.045)';
      ctx.fillRect(px, py, 24, 6);
    }

    // Wainscoting wood paneling along lower 30%
    ctx.fillStyle = lowerHex;
    ctx.fillRect(0, 355, 512, 157);
    // Chair rail shadow & ledge
    ctx.fillStyle = '#C9B398';
    ctx.fillRect(0, 349, 512, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, 349, 512, 3);
    ctx.fillStyle = 'rgba(92, 68, 44, 0.22)';
    ctx.fillRect(0, 361, 512, 4);

    // Recessed architectural wall boxes
    for (let i = 0; i < 4; i++) {
      const rx = 20 + i * 124;
      ctx.strokeStyle = 'rgba(120, 94, 68, 0.24)';
      ctx.lineWidth = 4;
      ctx.strokeRect(rx, 382, 88, 96);
      ctx.strokeStyle = 'rgba(255, 250, 242, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(rx + 4, 386, 80, 88);
    }
  });
}

/** Textured multi-tone warm brick fireplace texture. */
function createBrickTexture(): THREE.CanvasTexture {
  const tex = makeCanvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#D6C7B6';
    ctx.fillRect(0, 0, 256, 256);
    const cols = ['#A2583D', '#914B33', '#B06449', '#8A4832', '#B96E52', '#99533B'];
    const bh = 28;
    const bw = 60;
    for (let r = 0; r < 10; r++) {
      const y = r * (bh + 4);
      const off = (r % 2) * 32;
      for (let c = -1; c < 6; c++) {
        const x = c * (bw + 4) + off;
        ctx.fillStyle = cols[(r * 3 + c + 9) % cols.length];
        ctx.fillRect(x, y, bw, bh);
        ctx.fillStyle = 'rgba(255,228,204,0.14)';
        ctx.fillRect(x, y, bw, 3);
        ctx.fillStyle = 'rgba(42,20,10,0.22)';
        ctx.fillRect(x, y + bh - 3, bw, 3);
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.8);
  return tex;
}

/** Bespoke geometric woven area rug texture per wing theme. */
function createRugTexture(theme: WingThemeKind): THREE.CanvasTexture {
  const palettes: Record<WingThemeKind, [string, string, string, string]> = {
    hearth: ['#B55D43', '#F2E5D3', '#D9945E', '#6B3426'],
    sunroom: ['#5D846A', '#F1EDE2', '#A8BF9B', '#35513E'],
    reading: ['#7C5744', '#F3E9D8', '#C69D72', '#472E22'],
    music: ['#435B78', '#ECE7DD', '#9FB4C9', '#25364C'],
  };
  const [base, cream, accent, dark] = palettes[theme];

  return makeCanvasTex(512, 512, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    // Double border
    ctx.strokeStyle = cream;
    ctx.lineWidth = 18;
    ctx.strokeRect(26, 26, 460, 460);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, 416, 416);

    // Repeating diamond kilim center pattern
    ctx.strokeStyle = cream;
    ctx.lineWidth = 5;
    for (let gy = 96; gy <= 416; gy += 80) {
      for (let gx = 96; gx <= 416; gx += 80) {
        ctx.fillStyle = ((gx + gy) / 80) % 2 === 0 ? accent : cream;
        ctx.beginPath();
        ctx.moveTo(gx, gy - 32);
        ctx.lineTo(gx + 34, gy);
        ctx.lineTo(gx, gy + 32);
        ctx.lineTo(gx - 34, gy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(gx, gy, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle woven horizontal threads
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y, 512, 2);
    }
  });
}

/** Sunlit painted outdoor garden & hills visible through every mullioned window. */
function createWindowViewTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 320, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 210);
    sky.addColorStop(0, '#8EC5E8');
    sky.addColorStop(0.55, '#D4E9F4');
    sky.addColorStop(1, '#FCE7C8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 320);

    // Warm afternoon sun halo
    const sun = ctx.createRadialGradient(380, 92, 10, 380, 92, 115);
    sun.addColorStop(0, 'rgba(255, 250, 224, 0.96)');
    sun.addColorStop(0.45, 'rgba(255, 229, 174, 0.45)');
    sun.addColorStop(1, 'rgba(255, 229, 174, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(240, 0, 272, 230);

    // Distant blue-green rolling hills
    ctx.fillStyle = '#8FB2A8';
    ctx.beginPath();
    ctx.moveTo(0, 215);
    ctx.quadraticCurveTo(130, 150, 270, 196);
    ctx.quadraticCurveTo(395, 145, 512, 198);
    ctx.lineTo(512, 320);
    ctx.lineTo(0, 320);
    ctx.fill();

    // Closer sunlit meadow
    ctx.fillStyle = '#6E9A68';
    ctx.beginPath();
    ctx.moveTo(0, 240);
    ctx.quadraticCurveTo(160, 195, 330, 235);
    ctx.quadraticCurveTo(430, 210, 512, 236);
    ctx.lineTo(512, 320);
    ctx.lineTo(0, 320);
    ctx.fill();

    // Soft tree silhouettes
    for (const [tx, ty, tr] of [
      [85, 220, 34],
      [120, 230, 26],
      [415, 226, 36],
      [455, 218, 28],
    ]) {
      ctx.fillStyle = '#4B7249';
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Framed cozy landscape artwork for above the hearth fireplace / walls. */
function createArtTexture(variant: 'sunset' | 'hills'): THREE.CanvasTexture {
  return makeCanvasTex(256, 176, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 176);
    if (variant === 'sunset') {
      g.addColorStop(0, '#E89D78');
      g.addColorStop(0.55, '#F5CCA0');
      g.addColorStop(1, '#FFF1D4');
    } else {
      g.addColorStop(0, '#9EC3C7');
      g.addColorStop(0.6, '#E4D8C1');
      g.addColorStop(1, '#F2E7D3');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 176);

    ctx.fillStyle = variant === 'sunset' ? '#FFF6DB' : '#FFF9EA';
    ctx.beginPath();
    ctx.arc(variant === 'sunset' ? 168 : 82, 62, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = variant === 'sunset' ? '#B46950' : '#6A8F7C';
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.quadraticCurveTo(85, 86, 170, 122);
    ctx.quadraticCurveTo(220, 96, 256, 120);
    ctx.lineTo(256, 176);
    ctx.lineTo(0, 176);
    ctx.fill();

    ctx.fillStyle = variant === 'sunset' ? '#6D3E36' : '#3E6254';
    ctx.beginPath();
    ctx.moveTo(0, 145);
    ctx.quadraticCurveTo(105, 114, 256, 148);
    ctx.lineTo(256, 176);
    ctx.lineTo(0, 176);
    ctx.fill();
  });
}

export interface CozyWingMaterials {
  floorTex: THREE.CanvasTexture;
  floorBumpTex: THREE.CanvasTexture;
  wallTexWarm: THREE.CanvasTexture;
  wallTexSage: THREE.CanvasTexture;
  wallTexSand: THREE.CanvasTexture;
  brickTex: THREE.CanvasTexture;
  windowViewTex: THREE.CanvasTexture;
  artSunsetTex: THREE.CanvasTexture;
  artHillsTex: THREE.CanvasTexture;
  rugTextures: Record<WingThemeKind, THREE.CanvasTexture>;
  floorMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  woodDarkMat: THREE.MeshStandardMaterial;
  woodWalnutMat: THREE.MeshStandardMaterial;
  woodWarmMat: THREE.MeshStandardMaterial;
  creamFabricMat: THREE.MeshStandardMaterial;
  oatmealFabricMat: THREE.MeshStandardMaterial;
  sageFabricMat: THREE.MeshStandardMaterial;
  navyFabricMat: THREE.MeshStandardMaterial;
  linenCurtainMat: THREE.MeshStandardMaterial;
  terracottaMat: THREE.MeshStandardMaterial;
  ceramicMat: THREE.MeshStandardMaterial;
  slateMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  leafDarkMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  lampGlowMat: THREE.MeshBasicMaterial;
  bulbGlowMat: THREE.MeshBasicMaterial;
  brassMat: THREE.MeshStandardMaterial;
  brickMat: THREE.MeshStandardMaterial;
  pillowColors: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function createCozyWingMaterials(): CozyWingMaterials {
  const floorTexSet = createOakFloorTextures();
  const wallTexWarm = createCozyWallTexture('#EFE4D3', '#DFCEB7');
  const wallTexSage = createCozyWallTexture('#DEE8DE', '#C9D6C9');
  const wallTexSand = createCozyWallTexture('#EBE0CE', '#D9C5AC');
  const brickTex = createBrickTexture();
  const windowViewTex = createWindowViewTexture();
  const artSunsetTex = createArtTexture('sunset');
  const artHillsTex = createArtTexture('hills');
  const rugTextures: Record<WingThemeKind, THREE.CanvasTexture> = {
    hearth: createRugTexture('hearth'),
    sunroom: createRugTexture('sunroom'),
    reading: createRugTexture('reading'),
    music: createRugTexture('music'),
  };

  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const floorMat = reg(
    new THREE.MeshStandardMaterial({
      map: floorTexSet.color,
      bumpMap: floorTexSet.bump,
      bumpScale: 0.018,
      roughness: 0.44,
      metalness: 0.05,
    }),
  );
  const trimMat = reg(new THREE.MeshStandardMaterial({color: '#F4ECDF', roughness: 0.56, metalness: 0.02}));
  const woodDarkMat = reg(new THREE.MeshStandardMaterial({color: '#4B311E', roughness: 0.48, metalness: 0.04}));
  const woodWalnutMat = reg(new THREE.MeshStandardMaterial({color: '#634028', roughness: 0.45, metalness: 0.05}));
  const woodWarmMat = reg(new THREE.MeshStandardMaterial({color: '#8E5F3B', roughness: 0.5, metalness: 0.04}));
  const creamFabricMat = reg(new THREE.MeshStandardMaterial({color: '#F3ECE1', roughness: 0.94, metalness: 0}));
  const oatmealFabricMat = reg(new THREE.MeshStandardMaterial({color: '#E5DAC8', roughness: 0.94, metalness: 0}));
  const sageFabricMat = reg(new THREE.MeshStandardMaterial({color: '#6E8F7B', roughness: 0.93, metalness: 0}));
  const navyFabricMat = reg(new THREE.MeshStandardMaterial({color: '#405B78', roughness: 0.92, metalness: 0}));
  const linenCurtainMat = reg(
    new THREE.MeshStandardMaterial({
      color: '#FBF5EA',
      roughness: 0.95,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  const terracottaMat = reg(new THREE.MeshStandardMaterial({color: '#BC6645', roughness: 0.72, metalness: 0.02}));
  const ceramicMat = reg(new THREE.MeshStandardMaterial({color: '#ECE6DA', roughness: 0.28, metalness: 0.04}));
  const slateMat = reg(new THREE.MeshStandardMaterial({color: '#3E4246', roughness: 0.62, metalness: 0.1}));
  const leafMat = reg(new THREE.MeshStandardMaterial({color: '#457D4D', roughness: 0.46, metalness: 0.02}));
  const leafDarkMat = reg(new THREE.MeshStandardMaterial({color: '#2F5F37', roughness: 0.52, metalness: 0.02}));
  const glassMat = reg(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.22,
    }),
  );
  const lampGlowMat = reg(new THREE.MeshBasicMaterial({color: '#FFEBB8', side: THREE.DoubleSide}));
  const bulbGlowMat = reg(new THREE.MeshBasicMaterial({color: '#FFF1C2'}));
  const brassMat = reg(new THREE.MeshStandardMaterial({color: '#D2A853', roughness: 0.28, metalness: 0.85}));
  const brickMat = reg(
    new THREE.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const pillowColors = [
    reg(new THREE.MeshStandardMaterial({color: '#D97B59', roughness: 0.92})),
    reg(new THREE.MeshStandardMaterial({color: '#6C99AB', roughness: 0.92})),
    reg(new THREE.MeshStandardMaterial({color: '#DFAD59', roughness: 0.92})),
    reg(new THREE.MeshStandardMaterial({color: '#9A84B8', roughness: 0.92})),
  ];

  return {
    floorTex: floorTexSet.color,
    floorBumpTex: floorTexSet.bump,
    wallTexWarm,
    wallTexSage,
    wallTexSand,
    brickTex,
    windowViewTex,
    artSunsetTex,
    artHillsTex,
    rugTextures,
    floorMat,
    trimMat,
    woodDarkMat,
    woodWalnutMat,
    woodWarmMat,
    creamFabricMat,
    oatmealFabricMat,
    sageFabricMat,
    navyFabricMat,
    linenCurtainMat,
    terracottaMat,
    ceramicMat,
    slateMat,
    leafMat,
    leafDarkMat,
    glassMat,
    lampGlowMat,
    bulbGlowMat,
    brassMat,
    brickMat,
    pillowColors,
    dispose: () => {
      floorTexSet.color.dispose();
      floorTexSet.bump.dispose();
      wallTexWarm.dispose();
      wallTexSage.dispose();
      wallTexSand.dispose();
      brickTex.dispose();
      windowViewTex.dispose();
      artSunsetTex.dispose();
      artHillsTex.dispose();
      Object.values(rugTextures).forEach((t) => t.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  shadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Lush multi-leaf fiddle-leaf fig / monstera inside a Lathe-turned ribbed ceramic planter. */
function buildPottedPlant(mats: CozyWingMaterials, x: number, z: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);

  // Ceramic saucer
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.31, 0.05, 18), mats.ceramicMat);
  saucer.position.y = 0.025;
  saucer.receiveShadow = true;
  g.add(saucer);

  // Sculpted Lathe ceramic/terracotta pot
  const profile = [
    new THREE.Vector2(0.01, 0.04),
    new THREE.Vector2(0.24, 0.04),
    new THREE.Vector2(0.33, 0.25),
    new THREE.Vector2(0.34, 0.44),
    new THREE.Vector2(0.3, 0.56),
    new THREE.Vector2(0.32, 0.59),
  ];
  const potGeo = new THREE.LatheGeometry(profile, 20);
  const pot = new THREE.Mesh(potGeo, scale > 1.05 ? mats.ceramicMat : mats.terracottaMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 14), mats.woodDarkMat);
  soil.position.y = 0.53;
  g.add(soil);

  // Branching stems + sculpted angled leaves
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.3;
    const h = 0.6 + i * 0.2;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, h, 8), mats.woodWarmMat);
    stem.position.set(Math.cos(a) * 0.06, 0.52 + h / 2, Math.sin(a) * 0.06);
    stem.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
    g.add(stem);
  }
  const leafCount = 9;
  for (let i = 0; i < leafCount; i++) {
    const a = (i / leafCount) * Math.PI * 2 + 0.2;
    const rad = 0.16 + (i % 3) * 0.09;
    const ly = 0.88 + (i % 4) * 0.16;
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 10, 8),
      i % 2 === 0 ? mats.leafMat : mats.leafDarkMat,
    );
    leaf.scale.set(0.75, 1.38, 0.16);
    leaf.position.set(Math.cos(a) * rad, ly, Math.sin(a) * rad);
    leaf.rotation.set(0.65 * Math.sin(a), -a + 0.3, 0.65 * Math.cos(a));
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

/** Plush multi-part Scandinavian sofa with separate cushions, tapered walnut legs, knit throw & pillows. */
function buildSofa(
  mats: CozyWingMaterials,
  fabricMat: THREE.Material,
  x: number,
  z: number,
  rotY: number,
  length = 3.05,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  // Tapered splayed walnut legs
  for (const lx of [-length * 0.43, length * 0.43]) {
    for (const lz of [-0.42, 0.42]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.028, 0.24, 10), mats.woodDarkMat);
      leg.position.set(lx, 0.12, lz);
      leg.rotation.z = lx < 0 ? -0.1 : 0.1;
      leg.rotation.x = lz < 0 ? 0.08 : -0.08;
      leg.castShadow = true;
      g.add(leg);
      // Brass ferrule tip
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.029, 0.06, 10), mats.brassMat);
      cap.position.set(lx, 0.03, lz);
      g.add(cap);
    }
  }

  // Oak plinth base frame
  addBox(g, length + 0.04, 0.14, 1.06, 0, 0.26, 0, mats.woodWalnutMat);

  // Backrest shell
  addBox(g, length, 0.68, 0.22, 0, 0.65, -0.44, fabricMat);

  // Curved plump armrests
  for (const side of [-1, 1]) {
    const ax = side * (length / 2 - 0.14);
    addBox(g, 0.28, 0.46, 1.02, ax, 0.56, 0.0, fabricMat);
    const armRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.02, 12), fabricMat);
    armRoll.rotation.x = Math.PI / 2;
    armRoll.position.set(ax, 0.78, 0);
    armRoll.castShadow = true;
    g.add(armRoll);
  }

  // 3 separate plush seat cushions
  const seatSpan = length - 0.58;
  const cw = seatSpan / 3;
  for (let i = 0; i < 3; i++) {
    const cx = -seatSpan / 2 + cw * (i + 0.5);
    const seat = addBox(g, cw - 0.035, 0.2, 0.88, cx, 0.43, 0.07, fabricMat);
    seat.scale.set(1, 1, 1);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, cw - 0.04, 10), fabricMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(cx, 0.43, 0.5);
    g.add(roll);
  }

  // 3 tilted plush back cushions
  for (let i = 0; i < 3; i++) {
    const cx = -seatSpan / 2 + cw * (i + 0.5);
    const back = addBox(g, cw - 0.05, 0.46, 0.2, cx, 0.74, -0.24, fabricMat);
    back.rotation.x = -0.18;
  }

  // Cozy knit throw blanket draped casually over the right arm
  const throwBlanket = addBox(g, 0.48, 0.05, 0.78, length / 2 - 0.22, 0.86, 0.06, mats.pillowColors[0]);
  throwBlanket.rotation.z = -0.24;
  const drape = addBox(g, 0.06, 0.42, 0.68, length / 2 + 0.02, 0.64, 0.08, mats.pillowColors[0]);
  drape.rotation.z = 0.06;

  // Angled textured throw pillows
  const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mats.pillowColors[2]);
  p1.scale.set(0.92, 0.92, 0.42);
  p1.position.set(-length * 0.34, 0.74, -0.06);
  p1.rotation.set(-0.22, 0.26, 0.22);
  p1.castShadow = true;
  g.add(p1);

  const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), mats.pillowColors[1]);
  p2.scale.set(0.9, 0.9, 0.4);
  p2.position.set(length * 0.31, 0.73, -0.05);
  p2.rotation.set(-0.2, -0.28, -0.2);
  p2.castShadow = true;
  g.add(p2);

  return g;
}

/** Sculpted round mid-century oak coffee table with cocoa mugs, books & glowing candle jar. */
function buildCoffeeTable(mats: CozyWingMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 0, 0.22);

  // Tabletop with warm beveled rim
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.12, 0.1, 32), mats.woodWarmMat);
  top.position.y = 0.56;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const lowerShelf = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.05, 28), mats.woodWalnutMat);
  lowerShelf.position.y = 0.26;
  lowerShelf.receiveShadow = true;
  g.add(lowerShelf);

  // 4 splayed tapered legs with brass tips
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.028, 0.58, 10), mats.woodDarkMat);
    leg.position.set(Math.cos(a) * 0.78, 0.27, Math.sin(a) * 0.78);
    leg.rotation.z = -Math.cos(a) * 0.16;
    leg.rotation.x = Math.sin(a) * 0.16;
    leg.castShadow = true;
    g.add(leg);
  }

  // Ceramic serving tray
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.39, 0.04, 24), mats.ceramicMat);
  tray.position.set(-0.22, 0.63, -0.06);
  tray.receiveShadow = true;
  g.add(tray);

  // Two cute cocoa mugs
  for (const [mx, mz, mat] of [
    [-0.36, -0.1, mats.terracottaMat] as const,
    [-0.08, 0.05, mats.sageFabricMat] as const,
  ]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.14, 14), mat);
    mug.position.set(mx, 0.72, mz);
    mug.castShadow = true;
    g.add(mug);
    const cocoa = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.02, 12), mats.woodDarkMat);
    cocoa.position.set(mx, 0.78, mz);
    g.add(cocoa);
  }

  // Glowing glass candle jar
  const candleJar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.13, 14), mats.glassMat);
  candleJar.position.set(-0.24, 0.71, -0.24);
  g.add(candleJar);
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.07, 12), mats.creamFabricMat);
  wax.position.set(-0.24, 0.68, -0.24);
  g.add(wax);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.07, 8), new THREE.MeshBasicMaterial({color: '#FFB74D'}));
  flame.position.set(-0.24, 0.75, -0.24);
  flame.userData.isFlame = true;
  g.add(flame);

  // Stacked hardcover art books
  const book1 = addBox(g, 0.46, 0.06, 0.34, 0.36, 0.64, 0.14, mats.navyFabricMat);
  book1.rotation.y = 0.25;
  const book2 = addBox(g, 0.4, 0.05, 0.3, 0.38, 0.695, 0.13, mats.pillowColors[2]);
  book2.rotation.y = 0.1;

  return g;
}

/** Sculptural brass floor lamp with pleated fabric shade & warm golden glow pool. */
function buildFloorLamp(mats: CozyWingMaterials, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 20), mats.slateMat);
  base.position.y = 0.04;
  base.castShadow = true;
  g.add(base);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.09, 14), mats.brassMat);
  collar.position.y = 0.11;
  g.add(collar);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 2.08, 12), mats.brassMat);
  pole.position.y = 1.12;
  pole.castShadow = true;
  g.add(pole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 0.52, 24, 1, true), mats.lampGlowMat);
  shade.position.y = 2.15;
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mats.bulbGlowMat);
  bulb.position.y = 2.08;
  g.add(bulb);
  const light = new THREE.PointLight('#FFC97A', 2.2, 10, 2);
  light.position.set(0, 1.98, 0);
  g.add(light);
  return g;
}

/** Cozy corner daybed with woven pouf, cloud beanbag, folded blanket & pillows for sleepy Smileys. */
function buildSleepyCorner(mats: CozyWingMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(-4.15, 0, 3.85);

  // Braided round jute floor mat
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.64, 0.09, 32), mats.oatmealFabricMat);
  mat.position.y = 0.045;
  mat.receiveShadow = true;
  g.add(mat);

  // Oversized plush beanbag
  const bean = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 14), mats.creamFabricMat);
  bean.scale.set(1.15, 0.44, 1.08);
  bean.position.set(-0.22, 0.31, -0.2);
  bean.castShadow = true;
  bean.receiveShadow = true;
  g.add(bean);

  // Folded sage blanket beside the beanbag
  const blanket = addBox(g, 0.85, 0.14, 0.52, 0.62, 0.14, 0.44, mats.sageFabricMat);
  blanket.rotation.y = -0.35;

  // Two comfy pillows
  const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), mats.pillowColors[0]);
  p1.scale.set(1.15, 0.46, 0.85);
  p1.position.set(-0.76, 0.46, -0.62);
  p1.rotation.set(0.28, 0.4, 0);
  p1.castShadow = true;
  g.add(p1);

  const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), mats.pillowColors[2]);
  p2.scale.set(1.1, 0.42, 0.85);
  p2.position.set(0.48, 0.25, -0.45);
  p2.rotation.y = -0.4;
  p2.castShadow = true;
  g.add(p2);

  return g;
}

/** Sunlit mullioned window with painted garden/hills backdrop, deep sill, succulent & linen curtains. */
function buildPictureWindow(parent: THREE.Group, mats: CozyWingMaterials): void {
  const winGroup = new THREE.Group();
  winGroup.position.set(0, 2.38, 0.17);
  parent.add(winGroup);

  // Outer oak frame
  addBox(winGroup, 4.15, 2.48, 0.14, 0, 0, -0.02, mats.woodWalnutMat, false);

  // Outdoor garden painting behind the glass
  const viewPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.75, 2.1),
    new THREE.MeshBasicMaterial({map: mats.windowViewTex}),
  );
  viewPlane.position.set(0, 0, 0.055);
  winGroup.add(viewPlane);

  // Subtle glossy window pane
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 2.1), mats.glassMat);
  pane.position.set(0, 0, 0.075);
  winGroup.add(pane);

  // Crisp cream wood mullions
  addBox(winGroup, 0.08, 2.14, 0.05, -0.62, 0, 0.08, mats.trimMat, false);
  addBox(winGroup, 0.08, 2.14, 0.05, 0.62, 0, 0.08, mats.trimMat, false);
  addBox(winGroup, 3.82, 0.08, 0.05, 0, 0.18, 0.08, mats.trimMat, false);

  // Deep windowsill + tiny potted succulent
  addBox(winGroup, 4.4, 0.1, 0.34, 0, -1.24, 0.14, mats.trimMat, true);
  const miniPot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.16, 10), mats.terracottaMat);
  miniPot.position.set(1.25, -1.11, 0.18);
  winGroup.add(miniPot);
  const succ = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), mats.leafMat);
  succ.position.set(1.25, -0.97, 0.18);
  winGroup.add(succ);

  // Brass curtain rod + finials + soft sheer pleated curtains framing both sides
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 5.1, 10), mats.brassMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 1.38, 0.22);
  winGroup.add(rod);
  for (const fx of [-2.58, 2.58]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), mats.brassMat);
    fin.position.set(fx, 1.38, 0.22);
    winGroup.add(fin);
  }
  for (const sx of [-2.12, 2.12]) {
    for (let fold = -1; fold <= 1; fold++) {
      const panel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.05, 10), mats.linenCurtainMat);
      panel.scale.set(0.95, 1, 0.45);
      panel.position.set(sx + fold * 0.16, -0.14, 0.24 + (fold === 0 ? 0.04 : 0));
      winGroup.add(panel);
    }
  }
}

/** Brick fireplace hearth with mantel, stacked logs, glowing embers, flickering flames & framed art. */
function buildFireplace(mats: CozyWingMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 0, -WING_SIZE / 2 + 0.52);

  // Stepped dark slate hearth base
  addBox(g, 3.35, 0.14, 1.35, 0, 0.07, 0.24, mats.slateMat);

  // Main brick chimney breast rising to upper ceiling trim
  addBox(g, 2.65, 1.9, 0.84, 0, 1.02, 0, mats.brickMat);
  addBox(g, 2.15, WALL_HEIGHT - 1.9, 0.62, 0, 1.9 + (WALL_HEIGHT - 1.9) / 2, -0.1, mats.brickMat);

  // Carved thick oak mantel shelf
  addBox(g, 3.1, 0.18, 1.04, 0, 2.02, 0.06, mats.woodDarkMat);
  addBox(g, 2.9, 0.08, 0.94, 0, 1.9, 0.04, mats.woodWalnutMat);

  // Recessed dark firebox
  const firebox = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 1.02, 0.48),
    new THREE.MeshBasicMaterial({color: '#1A110E'}),
  );
  firebox.position.set(0, 0.64, 0.22);
  g.add(firebox);

  // Stacked firewood logs
  for (const [lx, ly, rz] of [
    [-0.18, 0.28, 0.12] as const,
    [0.16, 0.28, -0.18] as const,
    [0, 0.36, 0.45] as const,
  ]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.62, 8), mats.woodDarkMat);
    log.rotation.z = Math.PI / 2 + rz;
    log.position.set(lx, ly, 0.24);
    g.add(log);
  }

  // Glowing ember bed + multi-tongue animated flickering flames
  const ember = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.07, 0.34),
    new THREE.MeshBasicMaterial({color: '#D9480F'}),
  );
  ember.position.set(0, 0.19, 0.24);
  g.add(ember);

  for (const [fx, fw, fh, col] of [
    [-0.18, 0.2, 0.48, '#FF7B29'] as const,
    [0.02, 0.26, 0.66, '#FFA94D'] as const,
    [0.2, 0.18, 0.44, '#FFD43B'] as const,
  ]) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(fw, fh, 8), new THREE.MeshBasicMaterial({color: col}));
    fl.position.set(fx, 0.26 + fh / 2, 0.24);
    fl.userData.isFlame = true;
    g.add(fl);
  }

  // Framed landscape painting hanging above the mantel
  const frame = addBox(g, 1.72, 1.22, 0.09, 0, 3.05, 0.24, mats.woodDarkMat);
  frame.castShadow = true;
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 1.02),
    new THREE.MeshBasicMaterial({map: mats.artSunsetTex}),
  );
  art.position.set(0, 3.05, 0.295);
  g.add(art);

  // Cute brass vase & tiny candle on mantel shelf
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.34, 14), mats.ceramicMat);
  vase.position.set(-1.12, 2.28, 0.12);
  g.add(vase);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 10), mats.creamFabricMat);
  candle.position.set(1.12, 2.23, 0.12);
  g.add(candle);
  const cf = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 8), new THREE.MeshBasicMaterial({color: '#FFD43B'}));
  cf.position.set(1.12, 2.38, 0.12);
  cf.userData.isFlame = true;
  g.add(cf);

  // Warm dancing hearth point light
  const fireLight = new THREE.PointLight('#FF9C42', 3.4, 13, 2);
  fireLight.position.set(0, 1.05, 1.15);
  g.add(fireLight);

  return g;
}

/** Framed architectural archway connecting neighboring wings, topped with glowing Edison festoon bulbs! */
function buildWallWithArch(
  parent: THREE.Group,
  wallMat: THREE.Material,
  mats: CozyWingMaterials,
  hasDoor: boolean,
  hasWindow: boolean,
  side: 'north' | 'south' | 'east' | 'west',
): void {
  const half = WING_SIZE / 2;
  const group = new THREE.Group();
  if (side === 'north') {
    group.position.set(0, 0, -half);
  } else if (side === 'south') {
    group.position.set(0, 0, half);
    group.rotation.y = Math.PI;
  } else if (side === 'east') {
    group.position.set(half, 0, 0);
    group.rotation.y = -Math.PI / 2;
  } else {
    group.position.set(-half, 0, 0);
    group.rotation.y = Math.PI / 2;
  }
  parent.add(group);

  const t = 0.3;
  if (hasDoor) {
    const sideW = (WING_SIZE - DOOR_WIDTH) / 2;
    addBox(group, sideW, WALL_HEIGHT, t, -DOOR_WIDTH / 2 - sideW / 2, WALL_HEIGHT / 2, 0, wallMat, false);
    addBox(group, sideW, WALL_HEIGHT, t, DOOR_WIDTH / 2 + sideW / 2, WALL_HEIGHT / 2, 0, wallMat, false);
    addBox(group, DOOR_WIDTH + 0.1, WALL_HEIGHT - DOOR_HEIGHT, t, 0, DOOR_HEIGHT + (WALL_HEIGHT - DOOR_HEIGHT) / 2, 0, wallMat, false);

    // Rich walnut architectural jamb columns + lintel beam + molding caps
    addBox(group, 0.28, DOOR_HEIGHT, t + 0.12, -DOOR_WIDTH / 2, DOOR_HEIGHT / 2, 0, mats.woodWalnutMat, true);
    addBox(group, 0.28, DOOR_HEIGHT, t + 0.12, DOOR_WIDTH / 2, DOOR_HEIGHT / 2, 0, mats.woodWalnutMat, true);
    addBox(group, DOOR_WIDTH + 0.56, 0.26, t + 0.18, 0, DOOR_HEIGHT + 0.08, 0, mats.woodDarkMat, true);
    // Warm baseboard on flanking segments
    addBox(group, sideW, 0.24, t + 0.08, -DOOR_WIDTH / 2 - sideW / 2, 0.12, 0.02, mats.trimMat, false);
    addBox(group, sideW, 0.24, t + 0.08, DOOR_WIDTH / 2 + sideW / 2, 0.12, 0.02, mats.trimMat, false);

    // Subtle warm hanging festoon bulbs along the archway lintel
    for (let i = 0; i < 5; i++) {
      const bx = -DOOR_WIDTH * 0.38 + (i / 4) * (DOOR_WIDTH * 0.76);
      const sag = Math.sin((i / 4) * Math.PI) * 0.18;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.bulbGlowMat);
      bulb.position.set(bx, DOOR_HEIGHT - 0.12 - sag, 0.26);
      group.add(bulb);
    }
  } else {
    addBox(group, WING_SIZE, WALL_HEIGHT, t, 0, WALL_HEIGHT / 2, 0, wallMat, false);
    addBox(group, WING_SIZE, 0.24, t + 0.08, 0, 0.12, 0.02, mats.trimMat, false);
    // Crown molding beam along top edge
    addBox(group, WING_SIZE, 0.2, t + 0.14, 0, WALL_HEIGHT - 0.1, 0.05, mats.woodDarkMat, false);
    if (hasWindow) {
      buildPictureWindow(group, mats);
    }
  }
}

export function buildCozyWing(
  info: WingCoord,
  existingGridSet: Set<string>,
  mats: CozyWingMaterials,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(info.cx, 0, info.cz);
  g.userData.wingIndex = info.wingIndex;

  // Thick warm architectural floor slab (prevents any thin-plane floating look!)
  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(WING_SIZE + 0.2, 0.34, WING_SIZE + 0.2), mats.woodDarkMat);
  floorSlab.position.y = -0.18;
  floorSlab.receiveShadow = true;
  g.add(floorSlab);

  // Satin honey-oak plank surface
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(WING_SIZE, WING_SIZE), mats.floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.isFloor = true;
  floor.userData.wingIndex = info.wingIndex;
  g.add(floor);

  const wallTex =
    info.theme === 'sunroom'
      ? mats.wallTexSage
      : info.theme === 'reading'
        ? mats.wallTexSand
        : mats.wallTexWarm;
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.88,
    metalness: 0.01,
  });

  const hasNorth = existingGridSet.has(`${info.gx},${info.gz - 1}`);
  const hasSouth = existingGridSet.has(`${info.gx},${info.gz + 1}`);
  const hasEast = existingGridSet.has(`${info.gx + 1},${info.gz}`);
  const hasWest = existingGridSet.has(`${info.gx - 1},${info.gz}`);

  buildWallWithArch(g, wallMat, mats, hasNorth, info.theme === 'sunroom', 'north');
  if (hasSouth) {
    buildWallWithArch(g, wallMat, mats, true, false, 'south');
  } else {
    // Low beveled walnut trim rail along open camera-facing edge for clean diorama framing
    addBox(g, WING_SIZE + 0.2, 0.16, 0.28, 0, 0.08, WING_SIZE / 2, mats.woodWalnutMat, false);
  }
  buildWallWithArch(g, wallMat, mats, hasEast, !hasEast && info.wingIndex === 0, 'east');
  buildWallWithArch(g, wallMat, mats, hasWest, !hasWest && info.theme !== 'reading', 'west');

  // Subtle decorative overhead corner beams for architectural warmth (high & clear of camera!)
  addBox(g, 0.3, WALL_HEIGHT, 0.3, -WING_SIZE / 2 + 0.15, WALL_HEIGHT / 2, -WING_SIZE / 2 + 0.15, mats.woodWalnutMat, false);
  addBox(g, 0.3, WALL_HEIGHT, 0.3, WING_SIZE / 2 - 0.15, WALL_HEIGHT / 2, -WING_SIZE / 2 + 0.15, mats.woodWalnutMat, false);

  // Bespoke woven geometric area rug with cream border
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.035, 5.2),
    new THREE.MeshStandardMaterial({map: mats.rugTextures[info.theme], roughness: 0.96, metalness: 0}),
  );
  rug.position.set(0, 0.018, 0.15);
  rug.receiveShadow = true;
  rug.userData.isFloor = true;
  rug.userData.wingIndex = info.wingIndex;
  g.add(rug);

  // Round sculpted oak coffee table with cocoa mugs, books & glowing candle
  g.add(buildCoffeeTable(mats));

  // Theme-specific signature cozy furniture
  if (info.theme === 'hearth') {
    if (!hasNorth) {
      g.add(buildFireplace(mats));
    }
    g.add(buildSofa(mats, mats.creamFabricMat, -0.1, -1.75, 0, 3.25));
    g.add(buildPottedPlant(mats, 4.5, -4.3, 1.25));
    g.add(buildPottedPlant(mats, -4.6, -4.2, 0.95));
    g.add(buildFloorLamp(mats, 3.85, -1.8));
  } else if (info.theme === 'sunroom') {
    g.add(buildSofa(mats, mats.sageFabricMat, 0.15, -1.8, 0, 3.05));
    g.add(buildPottedPlant(mats, -4.35, -4.15, 1.3));
    g.add(buildPottedPlant(mats, 4.45, -4.0, 1.15));
    g.add(buildPottedPlant(mats, 4.65, -2.55, 0.95));
    g.add(buildFloorLamp(mats, -3.75, -1.9));
  } else if (info.theme === 'reading') {
    if (!hasNorth) {
      // Built-in walnut bookcase packed with colorful books + vase
      addBox(g, 3.4, 3.05, 0.56, -1.5, 1.52, -WING_SIZE / 2 + 0.5, mats.woodDarkMat);
      addBox(g, 3.58, 0.14, 0.66, -1.5, 3.1, -WING_SIZE / 2 + 0.52, mats.woodWalnutMat);
      const bookCols = ['#B85D43', '#3D4C64', '#6E947B', '#DFB66A', '#567896', '#9B7B9E', '#E3C9A3'];
      for (let shelf = 0; shelf < 4; shelf++) {
        const sy = 0.44 + shelf * 0.68;
        addBox(g, 3.2, 0.06, 0.5, -1.5, sy - 0.03, -WING_SIZE / 2 + 0.52, mats.woodWarmMat, false);
        for (let b = 0; b < 10; b++) {
          if (shelf === 2 && b === 8) {
            const v = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.36, 12), mats.ceramicMat);
            v.position.set(-2.85 + b * 0.29, sy + 0.18, -WING_SIZE / 2 + 0.56);
            g.add(v);
            continue;
          }
          const bMat = new THREE.MeshStandardMaterial({
            color: bookCols[(shelf * 5 + b) % bookCols.length],
            roughness: 0.72,
          });
          const bh = 0.38 + ((b + shelf) % 3) * 0.07;
          addBox(g, 0.2, bh, 0.32, -2.85 + b * 0.29, sy + bh / 2, -WING_SIZE / 2 + 0.56, bMat, false);
        }
      }
      // Framed hills artwork beside bookshelf
      addBox(g, 1.5, 1.08, 0.08, 2.35, 2.55, -WING_SIZE / 2 + 0.22, mats.woodDarkMat, false);
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(1.32, 0.9),
        new THREE.MeshBasicMaterial({map: mats.artHillsTex}),
      );
      art.position.set(2.35, 2.55, -WING_SIZE / 2 + 0.27);
      g.add(art);
    }
    g.add(buildSofa(mats, mats.oatmealFabricMat, 0.25, -1.7, 0.1, 2.95));
    g.add(buildFloorLamp(mats, 3.85, -1.65));
    g.add(buildPottedPlant(mats, 4.5, -4.15, 1.1));
  } else {
    g.add(buildSofa(mats, mats.navyFabricMat, 0, -1.75, 0, 3.25));
    // Mid-century vinyl console with speakers + turntable
    addBox(g, 2.1, 0.78, 0.68, 3.55, 0.48, -4.05, mats.woodWarmMat);
    for (const lx of [2.65, 4.45]) {
      for (const lz of [-4.3, -3.8]) {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.2, 8), mats.woodDarkMat);
        l.position.set(lx, 0.1, lz);
        g.add(l);
      }
    }
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 22), mats.slateMat);
    platter.position.set(3.55, 0.89, -4.05);
    g.add(platter);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.044, 14), mats.pillowColors[0]);
    label.position.set(3.55, 0.89, -4.05);
    g.add(label);
    for (const sx of [2.75, 4.35]) {
      addBox(g, 0.34, 0.46, 0.32, sx, 1.1, -4.12, mats.woodDarkMat);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14), mats.slateMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(sx, 1.05, -3.95);
      g.add(cone);
    }
    g.add(buildFloorLamp(mats, -3.85, -1.85));
    g.add(buildPottedPlant(mats, 4.6, -2.55, 1.05));
  }

  // Every cozy wing has a corner plush daybed for sleepy Smileys!
  g.add(buildSleepyCorner(mats));

  // Cozy Root Beer Bar in the south-east corner where Smileys randomly hang out for a frothy sip!
  g.add(buildRootBeerBar(mats));

  return g;
}

/** Cozy fluted walnut Root Beer Bar with marble counter, brass tap tower, mugs, sign & 2 stools. */
function buildRootBeerBar(mats: CozyWingMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(3.65, 0, 3.6);

  // Fluted walnut bar counter body
  addBox(g, 2.55, 0.96, 0.92, 0, 0.48, 0, mats.woodWalnutMat);
  // Decorative vertical wood slats on front face facing room center
  for (let i = -5; i <= 5; i++) {
    addBox(g, 0.07, 0.86, 0.05, i * 0.21, 0.48, -0.47, mats.woodDarkMat, false);
  }
  // Overhanging cream stone countertop
  addBox(g, 2.75, 0.1, 1.12, 0, 1.01, -0.04, mats.ceramicMat);
  // Brass foot rail running along the front bottom
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.35, 10), mats.brassMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 0.18, -0.62);
  g.add(rail);

  // Vintage brass Root Beer draft tap tower + drip tray
  const tray = addBox(g, 0.56, 0.03, 0.34, 0, 1.075, -0.08, mats.slateMat, false);
  tray.castShadow = false;
  const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 16), mats.brassMat);
  towerBase.position.set(0, 1.1, 0.12);
  g.add(towerBase);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.44, 16), mats.brassMat);
  tower.position.set(0, 1.32, 0.12);
  tower.castShadow = true;
  g.add(tower);
  const tapArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.22, 8), mats.woodDarkMat);
  tapArm.position.set(0, 1.62, 0.14);
  tapArm.rotation.x = 0.22;
  g.add(tapArm);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.12, 8), mats.brassMat);
  spout.position.set(0, 1.46, -0.02);
  spout.rotation.x = 0.4;
  g.add(spout);

  // Two frosted root beer mugs ready on the bar!
  const mug1 = buildRootBeerMugProp(0.95);
  mug1.position.set(-0.62, 1.06, -0.18);
  g.add(mug1);
  const mug2 = buildRootBeerMugProp(0.95);
  mug2.position.set(0.62, 1.06, -0.16);
  g.add(mug2);

  // Crisp painted wooden "ROOT BEER" sign perched on the side of the bar
  const signTex = makeCanvasTex(256, 84, (ctx) => {
    ctx.fillStyle = '#3B2314';
    ctx.fillRect(0, 0, 256, 84);
    ctx.strokeStyle = '#E8B85C';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 72);
    ctx.fillStyle = '#FFF3D1';
    ctx.font = '800 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ROOT BEER', 128, 43);
  });
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.36, 0.06),
    [
      mats.woodDarkMat,
      mats.woodDarkMat,
      mats.woodDarkMat,
      mats.woodDarkMat,
      new THREE.MeshBasicMaterial({map: signTex}),
      new THREE.MeshBasicMaterial({map: signTex}),
    ],
  );
  signBoard.position.set(0, 0.56, -0.5);
  g.add(signBoard);

  // Two mid-century round leather-topped barstools in front of the counter
  for (const sx of [-0.6, 0.6]) {
    const stool = new THREE.Group();
    stool.position.set(sx, 0, -1.05);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.27, 0.1, 18), mats.terracottaMat);
    seat.position.y = 0.66;
    seat.castShadow = true;
    seat.receiveShadow = true;
    stool.add(seat);
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.66, 8), mats.woodDarkMat);
      leg.position.set(Math.cos(a) * 0.16, 0.32, Math.sin(a) * 0.16);
      leg.rotation.z = -Math.cos(a) * 0.12;
      leg.rotation.x = Math.sin(a) * 0.12;
      leg.castShadow = true;
      stool.add(leg);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 6, 16), mats.brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.26;
    stool.add(ring);
    g.add(stool);
  }

  return g;
}

export function disposeCozyObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
    }
  });
}

/** Crisp floating name badge sprite positioned above a Smiley in the community house. */
export function makeNameTagSprite(name: string, isSelf = false, isFriend = false): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  const label = (name || 'Smiley').slice(0, 18);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '800 30px system-ui, -apple-system, sans-serif';
  const tw = Math.min(280, ctx.measureText(label).width + 38);
  const rx = (canvas.width - tw) / 2;

  ctx.fillStyle = isSelf ? '#0092AD' : isFriend ? '#118C5F' : 'rgba(13, 37, 50, 0.84)';
  ctx.beginPath();
  ctx.roundRect(rx, 14, tw, 44, 22);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, canvas.width / 2, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false});
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.75, 0.4, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/** Crisp cartoon speech bubble sprite positioned above a talking Smiley (or Zzz when sleepy!). */
export function makeSpeechBubbleSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 148;
  const ctx = canvas.getContext('2d')!;
  const clean = text.trim().slice(0, 62);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';

  const words = clean.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 395 && line) {
      lines.push(line);
      line = w;
      if (lines.length === 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < 2) lines.push(line);

  const boxW = Math.min(440, Math.max(110, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 44));
  const boxH = lines.length === 1 ? 58 : 88;
  const bx = (canvas.width - boxW) / 2;
  const by = lines.length === 1 ? 56 : 26;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#0D2532';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 24);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - 12, by + boxH - 2);
  ctx.lineTo(canvas.width / 2, by + boxH + 18);
  ctx.lineTo(canvas.width / 2 + 12, by + boxH - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0D2532';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => {
    ctx.fillText(l, canvas.width / 2, by + (lines.length === 1 ? boxH / 2 : 30 + i * 30));
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false});
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.85, 0.88, 1);
  sprite.renderOrder = 25;
  return sprite;
}
