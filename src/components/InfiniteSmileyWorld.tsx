import {forwardRef, useEffect, useImperativeHandle, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import type {BodyMotion, CustomAccessory, Expression, SfxType} from '../types';
import {getThemeById} from '../lib/catalog';
import {buildSmileyCharacter, type HandGesture, type SmileyRig} from '../lib/smiley3d';
import {
  drawClipboardCombinedReveal,
  drawClipboardSecretBack,
  getPropById,
  type PropId,
} from '../lib/propInteractions';
import {
  playChairSitSfx,
  playPencilScribble,
  playPopSfx,
  playSnoreSfx,
  playSparkleSfx,
  playWhooshSfx,
} from '../lib/audio';

export interface InfiniteWorldHandle {
  triggerProp: (propId: PropId, opts?: {silent?: boolean}) => void;
  startClipboardSequence: (items: string[]) => void;
  triggerMotion: (motion: BodyMotion, durationSec?: number) => void;
  clearProp: () => void;
  pulsePoke: () => void;
  /** Copy the live 3D Smiley frame cleanly onto any 2D canvas (for real 3D Float & PiP!). */
  drawPreviewFrame: (ctx: CanvasRenderingContext2D, destW: number, destH: number) => boolean;
}

interface InfiniteSmileyWorldProps {
  buddyName: string;
  buddyColor: string;
  equippedHat: string;
  customAccessory?: CustomAccessory | null;
  themeId: string;
  expression: Expression;
  isSpeaking: boolean;
  isListening: boolean;
  audioLevel: number;
  sfxEnabled: boolean;
  /** Shifts Smiley gently to the left on wide screens when a side drawer (Shop/Memory/etc.) is open */
  panelOpen?: boolean;
  onPoke: () => void;
  onPhysicsReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  onPropReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  onClipboardComplete?: (items: string[]) => void;
  onActivePropChange?: (label: string | null) => void;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

// Pre-allocated math helpers (zero per-frame GC allocations!)
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _hitPoint = new THREE.Vector3();
const _grabOffset = new THREE.Vector3();
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const GRAB_REACTIONS: Array<{text: string; expression: Expression; sfx: SfxType}> = [
  {text: 'WHOA!! Hey watch the paint job!', expression: 'shocked', sfx: 'gasp'},
  {text: 'Wheeeee! Wait—put me down—actually no, higher!', expression: 'excited', sfx: 'boing'},
  {text: 'Did you just pick me up like a bowling ball?!', expression: 'mad', sfx: 'grump'},
  {text: 'AAAH zero gravity! My stomach is doing flips!', expression: 'shocked', sfx: 'scream'},
  {text: 'Whoa gentle, gentle! I’m a delicate blue sphere!', expression: 'happy', sfx: 'boing'},
];

const DROP_REACTIONS: Array<{text: string; expression: Expression; sfx: SfxType}> = [
  {text: 'Booooing! Solid 10 out of 10 landing!', expression: 'excited', sfx: 'boing'},
  {text: 'Whoa I’m dizzy... why are there two of you?', expression: 'shocked', sfx: 'gasp'},
  {text: 'Okay, okay, I’m cool. Totally meant to fly like that.', expression: 'idle', sfx: 'sigh'},
  {text: 'AGAIN!! Throw me toward the clouds!', expression: 'excited', sfx: 'cheer'},
];

function makeOutlineHull(mesh: THREE.Mesh, thickness = 1.07, color = '#0D1F2D'): void {
  const hull = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({color, side: THREE.BackSide}),
  );
  hull.scale.setScalar(thickness);
  mesh.add(hull);
}

/** Build the bespoke 3D Clipboard (front paper + back childlike crayon drawing + pencil). */
function buildClipboardGroup(): {
  group: THREE.Group;
  frontCanvas: HTMLCanvasElement;
  frontCtx: CanvasRenderingContext2D;
  frontTex: THREE.CanvasTexture;
  backCanvas: HTMLCanvasElement;
  backCtx: CanvasRenderingContext2D;
  backTex: THREE.CanvasTexture;
  pencil: THREE.Group;
} {
  const group = new THREE.Group();

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 1.48, 0.06),
    new THREE.MeshToonMaterial({color: '#C98A4B'}),
  );
  board.castShadow = true;
  makeOutlineHull(board, 1.035);
  group.add(board);

  // Silver clip at top
  const clip = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.14, 0.12),
    new THREE.MeshStandardMaterial({color: '#CBD5E1', metalness: 0.78, roughness: 0.24}),
  );
  clip.position.set(0, 0.72, 0.04);
  group.add(clip);

  // Front paper canvas (live list writing!)
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = 512;
  frontCanvas.height = 640;
  const frontCtx = frontCanvas.getContext('2d')!;
  const frontTex = new THREE.CanvasTexture(frontCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  const frontSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 1.32),
    new THREE.MeshBasicMaterial({map: frontTex}),
  );
  frontSheet.position.set(0, -0.02, 0.036);
  group.add(frontSheet);

  // Back crayon drawing canvas (rotated 180° around Y so it faces forward when flipped!)
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 512;
  backCanvas.height = 640;
  const backCtx = backCanvas.getContext('2d')!;
  const backTex = new THREE.CanvasTexture(backCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  const backSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 1.32),
    new THREE.MeshBasicMaterial({map: backTex}),
  );
  backSheet.position.set(0, -0.02, -0.036);
  backSheet.rotation.y = Math.PI;
  group.add(backSheet);

  // Cute chunky cartoon pencil
  const pencil = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.7, 10),
    new THREE.MeshToonMaterial({color: '#FACC15'}),
  );
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.042, 0.14, 10),
    new THREE.MeshToonMaterial({color: '#FDE68A'}),
  );
  tip.position.y = -0.42;
  tip.rotation.x = Math.PI;
  const lead = new THREE.Mesh(
    new THREE.ConeGeometry(0.016, 0.05, 8),
    new THREE.MeshBasicMaterial({color: '#111827'}),
  );
  lead.position.y = -0.47;
  lead.rotation.x = Math.PI;
  const eraser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.043, 0.043, 0.09, 10),
    new THREE.MeshToonMaterial({color: '#FF7FA8'}),
  );
  eraser.position.y = 0.39;
  pencil.add(shaft, tip, lead, eraser);
  pencil.rotation.z = -0.6;
  pencil.position.set(0.28, 0.08, 0.22);
  group.add(pencil);

  return {group, frontCanvas, frontCtx, frontTex, backCanvas, backCtx, backTex, pencil};
}

function buildBespokeProp(id: PropId): THREE.Group | null {
  if (id === 'magnifying') {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.055, 12, 28),
      new THREE.MeshStandardMaterial({color: '#F59E0B', metalness: 0.72, roughness: 0.24}),
    );
    makeOutlineHull(rim, 1.07);
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.29, 24),
      new THREE.MeshPhysicalMaterial({
        color: '#BFDBFE',
        transparent: true,
        opacity: 0.42,
        roughness: 0.08,
        clearcoat: 1,
        side: THREE.DoubleSide,
      }),
    );
    const handle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.058, 0.44, 6, 12),
      new THREE.MeshToonMaterial({color: '#7C4A21'}),
    );
    handle.position.set(0, -0.54, 0);
    makeOutlineHull(handle, 1.09);
    g.add(rim, glass, handle);
    return g;
  }

  if (id === 'ball') {
    const g = new THREE.Group();
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const colors = ['#FF5D73', '#FFFFFF', '#0CA4FD', '#FFD166', '#14C998', '#FFFFFF'];
    const w = c.width / colors.length;
    colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * w, 0, w + 1, c.height);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 26, 20),
      new THREE.MeshToonMaterial({map: tex}),
    );
    sphere.castShadow = true;
    makeOutlineHull(sphere, 1.055);
    g.add(sphere);
    return g;
  }

  if (id === 'pillow') {
    const g = new THREE.Group();
    const cushion = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 22, 16),
      new THREE.MeshToonMaterial({color: '#EDE9FE'}),
    );
    cushion.scale.set(1.25, 0.42, 0.92);
    makeOutlineHull(cushion, 1.05);
    g.add(cushion);
    return g;
  }

  if (id === 'mic') {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.05, 0.56, 14),
      new THREE.MeshToonMaterial({color: '#1E293B'}),
    );
    makeOutlineHull(body, 1.09);
    const grille = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 18, 14),
      new THREE.MeshStandardMaterial({color: '#CBD5E1', metalness: 0.85, roughness: 0.22}),
    );
    grille.position.y = 0.34;
    makeOutlineHull(grille, 1.07);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.02, 8, 16),
      new THREE.MeshToonMaterial({color: '#FF5D8F'}),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.19;
    g.add(body, grille, ring);
    return g;
  }

  if (id === 'telescope') {
    // Built aligned along +Z (eyepiece at z=0, big objective lens pointing forward at +Z)!
    const g = new THREE.Group();
    const tubeMat = new THREE.MeshToonMaterial({color: '#F59E0B'});
    const brassMat = new THREE.MeshStandardMaterial({color: '#D97706', metalness: 0.78, roughness: 0.26});
    const inner = new THREE.Group();
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 0.56, 16), tubeMat);
    seg1.position.y = 0.28;
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.145, 0.52, 16), brassMat);
    seg2.position.y = 0.72;
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.022, 10, 20),
      new THREE.MeshToonMaterial({color: '#7C2D12'}),
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.5;
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.115, 16),
      new THREE.MeshBasicMaterial({color: '#7DD3FC'}),
    );
    lens.position.y = 0.99;
    lens.rotation.x = -Math.PI / 2;
    makeOutlineHull(seg1, 1.07);
    makeOutlineHull(seg2, 1.07);
    inner.add(seg1, seg2, collar, lens);
    // Rotate +Y cylinder axis forward onto +Z axis so eyepiece sits at local (0,0,0) on his eye!
    inner.rotation.x = Math.PI / 2;
    g.add(inner);
    return g;
  }

  return null;
}

/** Smooth gradient sky-dome shader so the background genuinely feels like an infinite 3D world! */
function buildSkyDome(topHex: number, bottomHex: number): {
  mesh: THREE.Mesh;
  uniforms: {topColor: {value: THREE.Color}; bottomColor: {value: THREE.Color}};
} {
  const uniforms = {
    topColor: {value: new THREE.Color(topHex)},
    bottomColor: {value: new THREE.Color(bottomHex)},
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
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
        float h = normalize(vWorldPos).y * 0.5 + 0.5;
        vec3 col = mix(bottomColor, topColor, smoothstep(0.12, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(72, 28, 18), mat);
  return {mesh, uniforms};
}

function makeSoftBubbleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(24, 22, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.38)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const InfiniteSmileyWorld = forwardRef<InfiniteWorldHandle, InfiniteSmileyWorldProps>(
  function InfiniteSmileyWorld(
    {
      buddyName,
      buddyColor,
      equippedHat,
      customAccessory = null,
      themeId,
      expression,
      isSpeaking,
      isListening,
      audioLevel,
      sfxEnabled,
      panelOpen = false,
      onPoke,
      onPhysicsReaction,
      onPropReaction,
      onClipboardComplete,
      onActivePropChange,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [propLoading, setPropLoading] = useState<string | null>(null);
    const [clipboardCaption, setClipboardCaption] = useState<string | null>(null);

    // Keep fresh React props inside refs so WebGL scene never tears down!
    const propsRef = useRef({
      buddyName,
      buddyColor,
      equippedHat,
      customAccessory,
      themeId,
      expression,
      isSpeaking,
      isListening,
      audioLevel,
      sfxEnabled,
      panelOpen,
    });
    propsRef.current = {
      buddyName,
      buddyColor,
      equippedHat,
      customAccessory,
      themeId,
      expression,
      isSpeaking,
      isListening,
      audioLevel,
      sfxEnabled,
      panelOpen,
    };

    const callbacksRef = useRef({
      onPoke,
      onPhysicsReaction,
      onPropReaction,
      onClipboardComplete,
      onActivePropChange,
    });
    callbacksRef.current = {
      onPoke,
      onPhysicsReaction,
      onPropReaction,
      onClipboardComplete,
      onActivePropChange,
    };

    const rigRef = useRef<SmileyRig | null>(null);
    const skyUniformsRef = useRef<{topColor: {value: THREE.Color}; bottomColor: {value: THREE.Color}} | null>(null);
    const fogRef = useRef<THREE.FogExp2 | null>(null);
    const moteMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
    const cloudMatRef = useRef<THREE.MeshToonMaterial | null>(null);
    const starsRef = useRef<THREE.Points | null>(null);
    const orbMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
    const controlsApiRef = useRef<InfiniteWorldHandle | null>(null);

    // Sync color, hat, and theme instantly without recreating the canvas
    useEffect(() => {
      rigRef.current?.setColor(buddyColor);
    }, [buddyColor]);

    useEffect(() => {
      rigRef.current?.setHat(equippedHat);
    }, [equippedHat]);

    useEffect(() => {
      rigRef.current?.setCustomAccessory(customAccessory);
    }, [customAccessory]);

    useEffect(() => {
      const theme = getThemeById(themeId);
      if (skyUniformsRef.current) {
        skyUniformsRef.current.topColor.value.setHex(theme.skyTop);
        skyUniformsRef.current.bottomColor.value.setHex(theme.skyBottom);
      }
      if (fogRef.current) {
        fogRef.current.color.setHex(theme.fogColor);
      }
      if (moteMatRef.current) {
        moteMatRef.current.color.setHex(theme.moteColor ?? 0xffffff);
      }
      if (cloudMatRef.current) {
        cloudMatRef.current.color.setHex(theme.cloudTint ?? 0xffffff);
      }
      if (starsRef.current) {
        starsRef.current.visible = Boolean(theme.hasStars);
      }
      if (orbMatRef.current) {
        orbMatRef.current.color.setHex(theme.orbColor ?? 0xfff3b0);
      }
    }, [themeId]);

    useImperativeHandle(
      ref,
      () => ({
        triggerProp: (id, opts) => controlsApiRef.current?.triggerProp(id, opts),
        startClipboardSequence: (items) => controlsApiRef.current?.startClipboardSequence(items),
        triggerMotion: (motion, durationSec) => controlsApiRef.current?.triggerMotion(motion, durationSec),
        clearProp: () => controlsApiRef.current?.clearProp(),
        pulsePoke: () => controlsApiRef.current?.pulsePoke(),
        drawPreviewFrame: (ctx, w, h) => controlsApiRef.current?.drawPreviewFrame(ctx, w, h) ?? false,
      }),
      [],
    );

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      const initialTheme = getThemeById(propsRef.current.themeId);
      scene.fog = new THREE.FogExp2(initialTheme.fogColor, 0.018);
      fogRef.current = scene.fog as THREE.FogExp2;

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
      camera.position.set(0, 0.1, 6.2);

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch {
        setLoadError('3D graphics are unavailable on this device.');
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setLoadError('3D paused — tap reload to wake Smiley back up.');
      };
      const handleContextRestored = () => setLoadError(null);
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Studio environment reflections (for shiny hats & metallic props)
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      // Warm/cool balanced lighting rig
      const hemi = new THREE.HemisphereLight('#FFFFFF', '#9AD4F5', 1.15);
      scene.add(hemi);
      const key = new THREE.DirectionalLight('#FFF6E0', 1.45);
      key.position.set(4, 7, 8);
      if (!isSoftwareGl) {
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
      }
      scene.add(key);
      const rim = new THREE.DirectionalLight('#BAE6FD', 0.65);
      rim.position.set(-6, -2, -6);
      scene.add(rim);

      // Infinite gradient sky dome (ZERO walls, ZERO floor box, ZERO room circle!)
      const sky = buildSkyDome(initialTheme.skyTop, initialTheme.skyBottom);
      skyUniformsRef.current = sky.uniforms;
      scene.add(sky.mesh);

      // Distant glowing sun / moon orb that shifts color with every shop background
      const orbMat = new THREE.MeshBasicMaterial({
        color: initialTheme.orbColor ?? 0xfff3b0,
        transparent: true,
        opacity: 0.9,
        fog: false,
      });
      orbMatRef.current = orbMat;
      const skyOrb = new THREE.Mesh(new THREE.SphereGeometry(4.2, 24, 18), orbMat);
      skyOrb.position.set(16, 11, -38);
      scene.add(skyOrb);

      // Twinkling 3D starfield shown on night/space/aurora/lava backgrounds
      const starCount = 260;
      const starPositions = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = ((i * 2.39996) % (Math.PI * 2));
        const phi = Math.acos(1 - 2 * ((i + 0.5) / starCount));
        const r = 46 + (i % 9) * 1.4;
        starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPositions[i * 3 + 1] = r * Math.cos(phi);
        starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      const stars = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
          color: '#FFFFFF',
          size: 0.34,
          transparent: true,
          opacity: 0.92,
          fog: false,
        }),
      );
      stars.visible = Boolean(initialTheme.hasStars);
      starsRef.current = stars;
      scene.add(stars);

      // Soft drifting depth motes (InstancedMesh -> 1 draw call!)
      const moteCount = 65;
      const moteGeo = new THREE.SphereGeometry(0.11, 10, 8);
      const moteMat = new THREE.MeshBasicMaterial({
        color: initialTheme.moteColor ?? 0xffffff,
        transparent: true,
        opacity: 0.52,
      });
      moteMatRef.current = moteMat;
      const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
      motes.frustumCulled = false;
      const moteSeeds = Array.from({length: moteCount}, (_, i) => ({
        x: ((i * 37.3) % 28) - 14,
        y: ((i * 19.7) % 18) - 9,
        z: -4 - ((i * 11.1) % 28),
        scale: 0.4 + ((i * 13) % 10) * 0.14,
        speed: 0.25 + (i % 7) * 0.08,
        phase: i * 1.13,
      }));
      scene.add(motes);

      // Soft distant parallax clouds loaded from verified CC0 GLB!
      const gltfLoader = new GLTFLoader();
      const glbCache = new Map<string, THREE.Group>();
      const cloudGroup = new THREE.Group();
      scene.add(cloudGroup);

      const cloudMat = new THREE.MeshToonMaterial({
        color: initialTheme.cloudTint ?? 0xffffff,
        transparent: true,
        opacity: 0.82,
      });
      cloudMatRef.current = cloudMat;

      const loadGlbCached = (url: string): Promise<THREE.Group | null> => {
        const hit = glbCache.get(url);
        if (hit) return Promise.resolve(hit.clone(true));
        return new Promise((resolve) => {
          const timer = window.setTimeout(() => resolve(null), 9000);
          gltfLoader.load(
            url,
            (gltf) => {
              clearTimeout(timer);
              const root = gltf.scene;
              root.traverse((obj) => {
                if ((obj as THREE.Mesh).isMesh) {
                  const m = obj as THREE.Mesh;
                  m.castShadow = !isSoftwareGl;
                  m.receiveShadow = true;
                }
              });
              glbCache.set(url, root);
              resolve(root.clone(true));
            },
            undefined,
            () => {
              clearTimeout(timer);
              resolve(null);
            },
          );
        });
      };

      const driftingClouds: Array<{obj: THREE.Group; baseX: number; baseY: number; baseZ: number; speed: number}> = [];
      loadGlbCached('/models/props/cloud.glb').then((cloudProto) => {
        if (!cloudProto || disposed) return;
        const spots: Array<[number, number, number, number, number]> = [
          [-9.5, 4.2, -16, 2.5, 0.28],
          [8.8, 3.1, -20, 3.1, 0.22],
          [-5.2, -4.4, -14, 2.1, 0.34],
          [11.2, -3.5, -18, 2.7, 0.26],
          [1.6, 5.8, -24, 3.4, 0.19],
          [-12.5, 0.2, -22, 2.9, 0.21],
        ];
        for (const [cx, cy, cz, sc, spd] of spots) {
          const c = cloudProto.clone(true);
          c.scale.setScalar(sc);
          c.position.set(cx, cy, cz);
          c.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              (obj as THREE.Mesh).material = cloudMat;
            }
          });
          cloudGroup.add(c);
          driftingClouds.push({obj: c, baseX: cx, baseY: cy, baseZ: cz, speed: spd});
        }
      });

      // Soft sparkle/glow ring sprite behind Smiley so he pops beautifully against the sky
      const bubbleTex = makeSoftBubbleTexture();
      const aura = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: bubbleTex,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
        }),
      );
      aura.scale.set(3.4, 3.4, 1);

      // Build Hero Smiley (smooth cartoon-outlined sphere, undistorted 2D face, floating hands!)
      const rig = buildSmileyCharacter(propsRef.current.buddyColor, propsRef.current.equippedHat);
      rig.setCustomAccessory(propsRef.current.customAccessory ?? null);
      rigRef.current = rig;
      scene.add(rig.root);
      rig.root.add(aura);
      aura.position.set(0, 0, -0.9);

      // Floating Clipboard Prop (built once, shown during list/clipboard interactions)
      const clipboard = buildClipboardGroup();
      clipboard.group.visible = false;
      scene.add(clipboard.group);

      // Active Prop container
      const propHolder = new THREE.Group();
      scene.add(propHolder);

      // --- Physics & Interaction State ---
      const pos = new THREE.Vector3(0, 0.05, 0);
      const vel = new THREE.Vector3();
      let rotX = 0;
      let rotY = 0;
      let rotZ = 0;
      let angVelX = 0;
      let angVelY = 0;
      let angVelZ = 0;

      let isDragging = false;
      let activePointerId: number | null = null;
      let downTime = 0;
      let downScreenX = 0;
      let downScreenY = 0;
      let lastGrabX = 0;
      let lastGrabY = 0;
      let dragMoved = false;
      let lastReactionAt = 0;
      let overrideExpr: Expression | null = null;
      let overrideExprUntil = 0;
      let dizzyUntil = 0;
      let lookTargetX = 0;
      let lookTargetY = 0;
      let lookX = 0;
      let lookY = 0;

      // Active prop state
      let activePropId: PropId | null = null;
      let activePropMesh: THREE.Group | null = null;
      let activePropGesture: HandGesture = 'idle';
      let activePropUntil = 0;
      let ballPos = new THREE.Vector3(1.8, 0.4, 0.6);
      let ballVel = new THREE.Vector3(-1.4, 1.8, 0.2);

      // Clipboard sequence state
      let clipActive = false;
      let clipItems: string[] = [];
      let clipPhase: 'take_out' | 'writing' | 'waiting' | 'flip' | 'reveal' | 'exit' = 'take_out';
      let clipPhaseT = 0;
      let clipItemIdx = 0;
      let clipFlipAngle = 0;
      let lastScribbleAt = 0;
      let lastAutoPropAt = 24;

      // Freeform AI-directed & autonomous body/hand motion state
      let activeMotion: BodyMotion = '';
      let motionStartAt = 0;
      let motionDuration = 2.4;
      let nextAutoMotionAt = 7.5;
      let smoothOffX = 0;
      let smoothOffY = 0;
      let smoothOffZ = 0;
      let smoothSquash = 1;

      const triggerMotion = (motion: BodyMotion, durationSec = 2.6) => {
        if (!motion) return;
        activeMotion = motion;
        motionStartAt = performance.now() / 1000;
        motionDuration = Math.max(1.2, Math.min(5.0, durationSec));
        nextAutoMotionAt = motionStartAt + motionDuration + 7 + Math.random() * 5;
      };

      const setTempReaction = (expr: Expression, durSec: number) => {
        overrideExpr = expr;
        overrideExprUntil = performance.now() / 1000 + durSec;
      };

      const clearProp = () => {
        activePropId = null;
        if (activePropMesh) {
          propHolder.remove(activePropMesh);
          activePropMesh = null;
        }
        clipActive = false;
        clipboard.group.visible = false;
        activePropGesture = 'idle';
        setClipboardCaption(null);
        callbacksRef.current.onActivePropChange?.(null);
      };

      const normalizeAndScaleProp = (obj: THREE.Group, targetSize: number) => {
        _box.setFromObject(obj);
        if (_box.isEmpty()) return;
        _box.getSize(_size);
        _box.getCenter(_center);
        const maxDim = Math.max(_size.x, _size.y, _size.z, 0.01);
        const scale = targetSize / maxDim;
        obj.scale.setScalar(scale);
        obj.position.set(
          -_center.x * scale,
          -_center.y * scale,
          -_center.z * scale,
        );
      };

      const triggerProp = async (propId: PropId, opts?: {silent?: boolean}) => {
        if (propId === 'clipboard') {
          startClipboardSequence(
            clipItems.length ? clipItems : ['Play Roblox', 'Watch a movie', 'Eat snacks'],
          );
          return;
        }

        const def = getPropById(propId);
        clearProp();
        activePropId = propId;
        activePropGesture = def.gesture;
        const holdSec =
          propId === 'chair'
            ? 20
            : propId === 'pillow'
              ? 18
              : propId === 'mic'
                ? 17
                : 15;
        activePropUntil = elapsed + holdSec;
        lastAutoPropAt = Math.max(lastAutoPropAt, elapsed + holdSec + 18);
        callbacksRef.current.onActivePropChange?.(def.label);

        let mesh: THREE.Group | null = buildBespokeProp(propId);
        if (!mesh && def.glbUrl) {
          setPropLoading(def.label);
          const loaded = await loadGlbCached(def.glbUrl);
          setPropLoading(null);
          if (activePropId !== propId || disposed) return;
          if (loaded) {
            const wrapper = new THREE.Group();
            normalizeAndScaleProp(loaded, def.targetSize);
            wrapper.add(loaded);
            mesh = wrapper;
          }
        }

        if (!mesh || disposed) {
          setPropLoading(null);
          return;
        }

        activePropMesh = mesh;
        propHolder.add(mesh);

        if (propId === 'ball') {
          ballPos.set(pos.x + 1.5, pos.y + 0.9, 0.5);
          ballVel.set(-2.4, 2.2, 0.4);
          if (propsRef.current.sfxEnabled) playWhooshSfx();
        } else if (propId === 'chair') {
          if (propsRef.current.sfxEnabled) playChairSitSfx();
        } else if (propId === 'pillow') {
          if (propsRef.current.sfxEnabled) playSnoreSfx();
        } else if (propsRef.current.sfxEnabled && opts?.silent) {
          playPopSfx();
        }

        setTempReaction(def.expression, propId === 'chair' || propId === 'pillow' ? 8 : 3.6);
        if (!opts?.silent) {
          callbacksRef.current.onPropReaction(def.line, def.expression, def.sfx);
        }
      };

      const startClipboardSequence = (items: string[]) => {
        clearProp();
        const clean = items.map((s) => s.trim()).filter(Boolean).slice(0, 6);
        clipItems = clean.length ? clean : ['Fun idea #1', 'Fun idea #2'];
        clipActive = true;
        clipPhase = 'take_out';
        clipPhaseT = 0;
        clipItemIdx = 0;
        clipFlipAngle = Math.PI; // Start FACING SMILEY so user sees ONLY the wooden "NO PEEKING" back!
        activePropId = 'clipboard';
        activePropGesture = 'clipboard';
        lastAutoPropAt = Math.max(lastAutoPropAt, elapsed + 32);
        clipboard.group.visible = true;
        clipboard.group.scale.setScalar(0.1);
        clipboard.group.rotation.set(-0.08, Math.PI, 0);

        // Secret wooden back (visible to user while writing — NO peeking!)
        drawClipboardSecretBack(clipboard.backCtx, propsRef.current.buddyName);
        clipboard.backTex.needsUpdate = true;
        // Real one-sided front sheet (written list + childlike crayon drawing matching user's color & hat!)
        drawClipboardCombinedReveal(
          clipboard.frontCtx,
          clipItems,
          propsRef.current.buddyName,
          propsRef.current.buddyColor,
          propsRef.current.equippedHat,
        );
        clipboard.frontTex.needsUpdate = true;

        setClipboardCaption(`Shhh! ${propsRef.current.buddyName} is writing secretly...`);
        callbacksRef.current.onActivePropChange?.('Clipboard');
        if (propsRef.current.sfxEnabled) playWhooshSfx();
        setTempReaction('happy', 6);
      };

      const pulsePoke = () => {
        vel.y += 2.6;
        angVelZ += (Math.random() > 0.5 ? 1 : -1) * 4.2;
        angVelY += (Math.random() - 0.5) * 3.5;
        setTempReaction('excited', 1.8);
      };

      const drawPreviewFrame = (
        destCtx: CanvasRenderingContext2D,
        destW: number,
        destH: number,
      ): boolean => {
        if (disposed) return false;
        try {
          // Force a fresh WebGL draw right before copying so Safari/iPad/Chrome NEVER get a blank frame!
          renderer.render(scene, camera);
          const glCanvas = renderer.domElement;
          const sw = glCanvas.width;
          const sh = glCanvas.height;
          if (!sw || !sh) return false;

          // Center-crop cleanly around Smiley's 3D position projected into screen space
          _hitPoint.copy(rig.root.position).project(camera);
          const cx = (_hitPoint.x * 0.5 + 0.5) * sw;
          const cy = (-_hitPoint.y * 0.5 + 0.5) * sh;
          const aspect = destW / Math.max(1, destH);
          const cropH = Math.min(sh, Math.max(sw, sh) * 0.62);
          const cropW = cropH * aspect;
          let sx = cx - cropW / 2;
          let sy = cy - cropH / 2;
          if (sx < 0) sx = 0;
          if (sy < 0) sy = 0;
          if (sx + cropW > sw) sx = Math.max(0, sw - cropW);
          if (sy + cropH > sh) sy = Math.max(0, sh - cropH);
          const finalW = Math.min(cropW, sw - sx);
          const finalH = Math.min(cropH, sh - sy);
          destCtx.drawImage(glCanvas, sx, sy, finalW, finalH, 0, 0, destW, destH);
          return true;
        } catch {
          return false;
        }
      };

      controlsApiRef.current = {
        triggerProp,
        startClipboardSequence,
        triggerMotion,
        clearProp,
        pulsePoke,
        drawPreviewFrame,
      };

      // --- Mouse & Touch Drag / Ragdoll-like Physics ---
      const updatePointerNdc = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        lookTargetX = _pointer.x;
        lookTargetY = _pointer.y;
      };

      const onPointerDown = (e: PointerEvent) => {
        updatePointerNdc(e.clientX, e.clientY);
        _raycaster.setFromCamera(_pointer, camera);
        const hits = _raycaster.intersectObject(rig.hitSphere, false);

        if (hits.length > 0) {
          isDragging = true;
          dragMoved = false;
          activePointerId = e.pointerId;
          downTime = performance.now();
          downScreenX = e.clientX;
          downScreenY = e.clientY;
          lastGrabX = e.clientX;
          lastGrabY = e.clientY;
          renderer.domElement.setPointerCapture(e.pointerId);
          renderer.domElement.style.cursor = 'grabbing';

          _dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), pos);
          if (_raycaster.ray.intersectPlane(_dragPlane, _hitPoint)) {
            _grabOffset.copy(pos).sub(_hitPoint);
          } else {
            _grabOffset.set(0, 0, 0);
          }
          setTempReaction('shocked', 1.5);
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        updatePointerNdc(e.clientX, e.clientY);
        if (!isDragging || e.pointerId !== activePointerId) {
          _raycaster.setFromCamera(_pointer, camera);
          const hover = _raycaster.intersectObject(rig.hitSphere, false);
          renderer.domElement.style.cursor = hover.length > 0 ? 'grab' : 'default';
          return;
        }

        const totalDist = Math.hypot(e.clientX - downScreenX, e.clientY - downScreenY);
        if (totalDist > 12) {
          dragMoved = true;
        }

        // Trigger funny grab reaction once per drag session
        const nowSec = performance.now() / 1000;
        if (dragMoved && nowSec - lastReactionAt > 5.0) {
          lastReactionAt = nowSec;
          const r = GRAB_REACTIONS[Math.floor(Math.random() * GRAB_REACTIONS.length)];
          callbacksRef.current.onPhysicsReaction(r.text, r.expression, r.sfx);
        }

        lastGrabX = e.clientX;
        lastGrabY = e.clientY;
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging || e.pointerId !== activePointerId) return;
        isDragging = false;
        activePointerId = null;
        renderer.domElement.style.cursor = 'grab';
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }

        const heldMs = performance.now() - downTime;
        if (!dragMoved && heldMs < 350) {
          pulsePoke();
          callbacksRef.current.onPoke();
          return;
        }

        // Fling released! Give funny dizzy reaction if tossed fast
        const speed = vel.length();
        const nowSec = performance.now() / 1000;
        if (speed > 3.2) {
          dizzyUntil = nowSec + Math.min(2.6, 0.9 + speed * 0.14);
          angVelZ += THREE.MathUtils.clamp(-vel.x * 1.4, -7, 7);
          angVelY += THREE.MathUtils.clamp(vel.x * 0.9, -5, 5);
          if (nowSec - lastReactionAt > 3.4) {
            lastReactionAt = nowSec;
            const r = DROP_REACTIONS[Math.floor(Math.random() * DROP_REACTIONS.length)];
            callbacksRef.current.onPhysicsReaction(r.text, r.expression, r.sfx);
          }
        }
      };

      // Also allow tapping anywhere in the sky to give the toy ball a bouncy kick!
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      // Compute soft visible world bounds at z = 0 so Smiley bounces gently instead of vanishing!
      const getVisibleBounds = () => {
        const dist = camera.position.z;
        const vHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * dist;
        const hHalf = vHalf * camera.aspect;
        return {
          left: -hHalf + 1.05,
          right: propsRef.current.panelOpen && window.innerWidth >= 1024 ? hHalf * 0.08 : hHalf - 1.05,
          top: vHalf - 1.2,
          bottom: -vHalf + 1.45,
        };
      };

      // Animation Loop (software WebGL safe with afterDraw pacing!)
      let disposed = false;
      let frameId = 0;
      let prevTime = performance.now();
      let elapsed = 0;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;
        elapsed += dt;
        const nowSec = now / 1000;

        const bounds = getVisibleBounds();
        const anchorX =
          propsRef.current.panelOpen && window.innerWidth >= 1024
            ? -Math.min(2.0, Math.abs(bounds.left) * 0.48)
            : 0;

        // 1. Physics update: drag spring vs. gentle infinite-space drifting + soft bounces
        if (isDragging) {
          _pointer.x = ((lastGrabX - renderer.domElement.getBoundingClientRect().left) / renderer.domElement.clientWidth) * 2 - 1;
          _pointer.y = -((lastGrabY - renderer.domElement.getBoundingClientRect().top) / renderer.domElement.clientHeight) * 2 + 1;
          _raycaster.setFromCamera(_pointer, camera);
          if (_raycaster.ray.intersectPlane(_dragPlane, _hitPoint)) {
            const tx = _hitPoint.x + _grabOffset.x;
            const ty = _hitPoint.y + _grabOffset.y;
            const targetVx = (tx - pos.x) * 14;
            const targetVy = (ty - pos.y) * 14;
            vel.x = THREE.MathUtils.damp(vel.x, targetVx, 18, dt);
            vel.y = THREE.MathUtils.damp(vel.y, targetVy, 18, dt);
            vel.z = THREE.MathUtils.damp(vel.z, 0, 12, dt);
            pos.addScaledVector(vel, dt);
          }
          // Playful ragdoll tilt from drag velocity (zero face distortion!)
          rotZ = THREE.MathUtils.damp(rotZ, THREE.MathUtils.clamp(-vel.x * 0.085, -0.58, 0.58), 14, dt);
          rotX = THREE.MathUtils.damp(rotX, THREE.MathUtils.clamp(vel.y * 0.065, -0.45, 0.45), 14, dt);
        } else {
          // Gentle continuous figure-8 zero-gravity drift in the infinite 3D sky!
          const driftX = anchorX + Math.sin(elapsed * 0.42) * 0.95 + Math.sin(elapsed * 0.19) * 0.35;
          const driftY = 0.2 + Math.cos(elapsed * 0.55) * 0.42 + Math.sin(elapsed * 0.27) * 0.18;

          const speed = vel.length();
          if (speed > 0.6) {
            // Free momentum glide with soft space drag + elastic viewport bounce
            vel.multiplyScalar(Math.exp(-2.15 * dt));
          } else {
            // Smooth spring back into dreamy drifting flow
            vel.x += (driftX - pos.x) * 1.9 * dt;
            vel.y += (driftY - pos.y) * 2.2 * dt;
            vel.z += (0 - pos.z) * 2.4 * dt;
            vel.multiplyScalar(Math.exp(-1.8 * dt));
          }
          pos.addScaledVector(vel, dt);

          // Soft elastic bounces off visible edges so Smiley never gets lost!
          if (pos.x < bounds.left) {
            pos.x = bounds.left;
            vel.x = Math.abs(vel.x) * 0.78;
            angVelZ -= 1.8;
          } else if (pos.x > bounds.right) {
            pos.x = bounds.right;
            vel.x = -Math.abs(vel.x) * 0.78;
            angVelZ += 1.8;
          }
          if (pos.y < bounds.bottom) {
            pos.y = bounds.bottom;
            vel.y = Math.abs(vel.y) * 0.78;
          } else if (pos.y > bounds.top) {
            pos.y = bounds.top;
            vel.y = -Math.abs(vel.y) * 0.78;
          }

          // Angular momentum decay back to gentle curiosity wobble
          angVelX *= Math.exp(-3.4 * dt);
          angVelY *= Math.exp(-3.4 * dt);
          angVelZ *= Math.exp(-3.4 * dt);
          rotX = THREE.MathUtils.damp(rotX + angVelX * dt, lookY * -0.14 + Math.sin(elapsed * 0.6) * 0.04, 4, dt);
          rotY = THREE.MathUtils.damp(rotY + angVelY * dt, lookX * 0.22 + Math.cos(elapsed * 0.45) * 0.08, 4, dt);
          rotZ = THREE.MathUtils.damp(rotZ + angVelZ * dt, Math.sin(elapsed * 0.7) * 0.06 - vel.x * 0.025, 5, dt);
        }

        // Smooth look tracking toward cursor/finger
        lookX = THREE.MathUtils.damp(lookX, lookTargetX, 6, dt);
        lookY = THREE.MathUtils.damp(lookY, lookTargetY, 6, dt);

        rig.root.position.copy(pos);
        rig.bodyPivot.rotation.set(rotX, rotY, rotZ);

        // Determine active expression, hand gesture, and freeform body motion
        const dizzy = nowSec < dizzyUntil;
        const activeExpr: Expression =
          nowSec < overrideExprUntil && overrideExpr ? overrideExpr : propsRef.current.expression;

        // Spontaneous organic body/hand moves when idle (never a rigid repeating dance!)
        if (!activeMotion && !isDragging && !dizzy && !activePropId && nowSec >= nextAutoMotionAt) {
          const idlePool: BodyMotion[] = [
            'curious_tilt',
            'stretch_reach',
            'lean_peek',
            'think_chin',
            'shrug',
            'proud_pose',
            'wave_big',
            'silly_wiggle',
            'spin_flip',
            'peekaboo',
            'bounce_groove',
          ];
          const pick = idlePool[Math.floor(Math.random() * idlePool.length)];
          triggerMotion(pick, 2.2 + Math.random() * 1.1);
        }

        let motionProgress = 0;
        if (activeMotion) {
          motionProgress = (nowSec - motionStartAt) / motionDuration;
          if (motionProgress >= 1 || isDragging || dizzy) {
            activeMotion = '';
            motionProgress = 0;
          }
        }

        let gesture: HandGesture = 'idle';
        if (isDragging || dizzy) gesture = 'flail';
        else if (activePropId) gesture = activePropGesture;
        else if (activeExpr === 'shocked') gesture = 'shocked';
        else if (activeExpr === 'excited') gesture = 'cheer';
        else if (activeExpr === 'sigh') gesture = 'shrug';
        else if (propsRef.current.isListening) gesture = 'wave';

        // 2. Update undistorted projected 2D face & Rec Room-style floating hands + full body pose!
        rig.updateFace({
          expression: activeExpr,
          elapsed,
          speaking: propsRef.current.isSpeaking,
          audioLevel: propsRef.current.audioLevel,
          lookX: clipActive && clipPhase === 'writing' ? Math.sin(elapsed * 3) * 0.5 : lookX,
          lookY: clipActive && clipPhase === 'writing' && Math.sin(elapsed * 1.4) < 0.35 ? -0.45 : lookY,
          dizzy,
        });

        const pose = rig.updateHands({
          dt,
          elapsed,
          gesture,
          motion: isDragging || dizzy || activePropId ? '' : activeMotion,
          motionProgress,
          speaking: propsRef.current.isSpeaking,
          audioLevel: propsRef.current.audioLevel,
          lookX,
          lookY,
          bodyVelX: vel.x,
          bodyVelY: vel.y,
          bodyVelZ: vel.z,
        });

        // Smoothly layer freeform body offset, tilt, spin, and squash-and-stretch!
        smoothOffX = THREE.MathUtils.damp(smoothOffX, isDragging ? 0 : pose.bodyOffsetX, 10, dt);
        smoothOffY = THREE.MathUtils.damp(smoothOffY, isDragging ? 0 : pose.bodyOffsetY, 10, dt);
        smoothOffZ = THREE.MathUtils.damp(smoothOffZ, isDragging ? 0 : pose.bodyOffsetZ, 10, dt);
        smoothSquash = THREE.MathUtils.damp(smoothSquash, isDragging ? 1 : pose.squashY, 12, dt);

        rig.root.position.set(pos.x + smoothOffX, pos.y + smoothOffY, pos.z + smoothOffZ);
        rig.bodyPivot.rotation.set(
          rotX + pose.bodyRotX,
          rotY + pose.bodyRotY,
          rotZ + pose.bodyRotZ,
        );
        const invXZ = 1 / Math.sqrt(Math.max(0.7, smoothSquash));
        rig.bodyPivot.scale.set(invXZ, smoothSquash, invXZ);

        // 3. Autonomous playful prop pick-up when idle!
        if (!activePropId && !isDragging && !propsRef.current.isSpeaking && elapsed > lastAutoPropAt) {
          lastAutoPropAt = elapsed + 28 + Math.random() * 14;
          const autoPool: PropId[] = ['magnifying', 'star', 'ball', 'notebook', 'radio', 'telescope', 'pillow', 'mirror'];
          const pick = autoPool[Math.floor(Math.random() * autoPool.length)];
          void triggerProp(pick, {silent: true});
        }

        // 4. Interactive ONE-SIDED Clipboard Sequence
        // User ONLY sees the "NO PEEKING" wooden back while Smiley writes,
        // then Smiley flips it around (Math.PI -> 0) to reveal the list + childlike crayon drawing!
        if (clipActive) {
          clipPhaseT += dt;
          clipboard.group.position.set(
            pos.x + (clipPhase === 'reveal' ? 0 : 0.06),
            pos.y - 0.14 + Math.sin(elapsed * 2.4) * 0.04,
            pos.z + (clipPhase === 'reveal' ? 1.52 : 1.24),
          );

          if (clipPhase === 'take_out') {
            const p = Math.min(1, clipPhaseT / 0.52);
            clipboard.group.scale.setScalar(0.1 + 0.9 * (1 - Math.pow(1 - p, 3)));
            clipboard.group.rotation.set(-0.08, Math.PI, 0);
            clipboard.pencil.visible = true;
            if (p >= 1) {
              clipPhase = 'writing';
              clipPhaseT = 0;
            }
          } else if (clipPhase === 'writing') {
            const writeTotal = Math.max(2.6, clipItems.length * 0.85);
            const prog = Math.min(1, clipPhaseT / writeTotal);
            // Keep wooden secret back facing the user! Pencil scribbles on SMILEY's side (negative Z)
            clipboard.group.rotation.set(
              -0.08 + Math.sin(elapsed * 4.5) * 0.03,
              Math.PI + Math.sin(elapsed * 1.9) * 0.06,
              Math.sin(elapsed * 3.1) * 0.03,
            );
            clipboard.pencil.visible = true;
            clipboard.pencil.position.set(
              Math.sin(elapsed * 16) * 0.28,
              0.24 - prog * 0.35 + Math.cos(elapsed * 21) * 0.04,
              0.16,
            );
            clipboard.pencil.rotation.z = -0.55 + Math.sin(elapsed * 22) * 0.12;
            if (propsRef.current.sfxEnabled && nowSec - lastScribbleAt > 0.25) {
              lastScribbleAt = nowSec;
              playPencilScribble();
            }
            if (prog >= 1) {
              clipPhase = 'waiting';
              clipPhaseT = 0;
              clipboard.pencil.visible = false;
              setClipboardCaption('Done!! Ready to flip it around?!');
            }
          } else if (clipPhase === 'waiting') {
            clipboard.pencil.visible = false;
            clipboard.group.rotation.set(-0.05, Math.PI, Math.sin(elapsed * 5) * 0.04);
            if (clipPhaseT >= 1.05) {
              clipPhase = 'flip';
              clipPhaseT = 0;
              if (propsRef.current.sfxEnabled) playWhooshSfx();
              setClipboardCaption(`Ta-da! ${propsRef.current.buddyName}'s list + drawing!`);
            }
          } else if (clipPhase === 'flip') {
            const p = Math.min(1, clipPhaseT / 0.72);
            const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            // Spin from Math.PI (wooden back) -> 0 (front list + crayon portrait!)
            clipFlipAngle = Math.PI * (1 - eased);
            clipboard.group.rotation.y = clipFlipAngle;
            clipboard.group.rotation.x = 0;
            clipboard.group.rotation.z = Math.sin(eased * Math.PI) * 0.15;
            if (p >= 1) {
              clipPhase = 'reveal';
              clipPhaseT = 0;
              activePropGesture = 'cheer';
              if (propsRef.current.sfxEnabled) playSparkleSfx();
              setTempReaction('excited', 4.5);
              callbacksRef.current.onClipboardComplete?.(clipItems);
            }
          } else if (clipPhase === 'reveal') {
            clipboard.group.rotation.set(
              Math.sin(elapsed * 1.8) * 0.04,
              Math.sin(elapsed * 2.0) * 0.12,
              Math.sin(elapsed * 2.8) * 0.05,
            );
            if (clipPhaseT >= 7.8) {
              clipPhase = 'exit';
              clipPhaseT = 0;
            }
          } else if (clipPhase === 'exit') {
            const p = Math.min(1, clipPhaseT / 0.42);
            clipboard.group.scale.setScalar(Math.max(0.01, 1 - p));
            if (p >= 1) {
              clearProp();
            }
          }
        }

        // 5. Animate active GLB / bespoke prop with proper anatomical placement (NO sideways spinning!)
        if (activePropMesh && activePropId && activePropId !== 'clipboard') {
          const def = getPropById(activePropId);
          if (activePropId === 'telescope') {
            // Aim straight FORWARD out from Smiley's right eye (+Z), gently scanning the sky!
            const scanYaw = Math.sin(elapsed * 0.95) * 0.28;
            const scanPitch = -0.14 + Math.cos(elapsed * 0.7) * 0.09;
            activePropMesh.position.set(
              pos.x + 0.28 + rotY * 0.25,
              pos.y + 0.14 - rotX * 0.15,
              pos.z + 0.88,
            );
            activePropMesh.rotation.set(scanPitch, rotY * 0.45 + scanYaw, rotZ * 0.35);
          } else if (activePropId === 'magnifying') {
            // Held upright right in front of Smiley's right eye so he inspects YOU!
            activePropMesh.position.set(
              pos.x + 0.34 + Math.sin(elapsed * 1.3) * 0.14,
              pos.y + 0.04 + Math.cos(elapsed * 1.7) * 0.06,
              pos.z + 1.18,
            );
            activePropMesh.rotation.set(
              Math.sin(elapsed * 1.5) * 0.06,
              Math.sin(elapsed * 1.1) * 0.18,
              -0.18 + Math.cos(elapsed * 1.6) * 0.08,
            );
          } else if (activePropId === 'mic') {
            // Held upright right below his mouth, bobbing naturally while performing!
            const bob = propsRef.current.isSpeaking ? Math.abs(Math.sin(elapsed * 14)) * 0.06 : 0;
            activePropMesh.position.set(
              pos.x + 0.38,
              pos.y - 0.38 + bob + Math.sin(elapsed * 3.0) * 0.04,
              pos.z + 1.06,
            );
            activePropMesh.rotation.set(-0.26, -0.18, 0.32 + Math.sin(elapsed * 4) * 0.06);
          } else if (activePropId === 'pillow') {
            // Cozy cushion tucked cleanly beneath/behind Smiley while he tilts & naps
            activePropMesh.position.set(pos.x, pos.y - 0.72, pos.z - 0.15);
            activePropMesh.rotation.set(0.12, 0, Math.sin(elapsed * 1.1) * 0.04);
          } else if (activePropId === 'backpack') {
            // Worn snugly on Smiley's back (-Z) following his tilt!
            activePropMesh.position.set(pos.x, pos.y - 0.05, pos.z - 0.94);
            activePropMesh.rotation.set(rotX * 0.6, rotY + Math.PI, rotZ * 0.6);
          } else if (activePropId === 'mirror') {
            // Held angled toward Smiley so he checks himself out!
            activePropMesh.position.set(
              pos.x + 1.25,
              pos.y + 0.05 + Math.sin(elapsed * 2.1) * 0.05,
              pos.z + 0.55,
            );
            activePropMesh.rotation.set(0, -1.05 + Math.sin(elapsed * 1.4) * 0.18, 0.08);
          } else if (activePropId === 'notebook' || activePropId === 'book' || activePropId === 'scroll') {
            // Held angled neatly in front-right so both Smiley & viewer can see it clearly!
            activePropMesh.position.set(
              pos.x + 1.18,
              pos.y - 0.18 + Math.sin(elapsed * 2.0) * 0.06,
              pos.z + 0.72,
            );
            activePropMesh.rotation.set(-0.25, -0.5 + Math.sin(elapsed * 1.2) * 0.16, 0.06);
          } else if (def.placement === 'holdRight') {
            // Upright clean hold synced smoothly to floating right hand (no frantic spinning!)
            rig.rightHandAttach.getWorldPosition(_hitPoint);
            activePropMesh.position.set(_hitPoint.x, _hitPoint.y + 0.08, _hitPoint.z + 0.06);
            activePropMesh.rotation.set(
              Math.sin(elapsed * 2.2) * 0.08,
              -0.3 + Math.sin(elapsed * 1.4) * 0.25,
              Math.cos(elapsed * 2.0) * 0.08,
            );
          } else if (def.placement === 'under') {
            // Chair / stool / couch seated cleanly underneath facing forward
            activePropMesh.position.set(pos.x, pos.y - 1.18, pos.z - 0.08);
            activePropMesh.rotation.set(0, Math.sin(elapsed * 0.75) * 0.16, 0);
          } else if (def.placement === 'orbit') {
            const a = elapsed * 1.45;
            activePropMesh.position.set(
              pos.x + Math.cos(a) * 1.85,
              pos.y + Math.sin(a * 1.3) * 0.55,
              pos.z + Math.sin(a) * 0.9,
            );
            activePropMesh.rotation.y = elapsed * 1.8;
          } else if (def.placement === 'freeBall') {
            // Bouncy toy ball physics!
            ballVel.y -= 4.2 * dt;
            ballPos.addScaledVector(ballVel, dt);
            if (ballPos.y < bounds.bottom + 0.2) {
              ballPos.y = bounds.bottom + 0.2;
              ballVel.y = Math.abs(ballVel.y) * 0.88 + 0.6;
              if (ballVel.y > 4.6) ballVel.y = 4.6;
            }
            if (ballPos.x < bounds.left - 0.2 || ballPos.x > bounds.right + 0.2) {
              ballVel.x = -ballVel.x * 0.92;
              ballPos.x = THREE.MathUtils.clamp(ballPos.x, bounds.left - 0.2, bounds.right + 0.2);
            }
            const distToSmiley = ballPos.distanceTo(pos);
            if (distToSmiley < 1.38) {
              _hitPoint.copy(ballPos).sub(pos).normalize();
              ballPos.copy(pos).addScaledVector(_hitPoint, 1.42);
              ballVel.copy(_hitPoint).multiplyScalar(3.4);
              ballVel.y = Math.max(1.8, ballVel.y);
            }
            activePropMesh.position.copy(ballPos);
            activePropMesh.rotation.x += ballVel.y * dt * 1.4;
            activePropMesh.rotation.z -= ballVel.x * dt * 1.8;
          } else {
            // Clean showcase presentation to the right of Smiley
            activePropMesh.position.set(
              pos.x + 1.42,
              pos.y - 0.14 + Math.sin(elapsed * 2.2) * 0.1,
              pos.z + 0.52,
            );
            activePropMesh.rotation.set(
              0.08,
              -0.38 + Math.sin(elapsed * 1.1) * 0.25,
              Math.sin(elapsed * 1.6) * 0.04,
            );
          }

          if (elapsed > activePropUntil) {
            clearProp();
          }
        }

        // 6. Drift infinite parallax clouds & depth motes
        for (const c of driftingClouds) {
          c.obj.position.x = c.baseX + Math.sin(elapsed * c.speed) * 1.8;
          c.obj.position.y = c.baseY + Math.cos(elapsed * c.speed * 0.7) * 0.45;
        }
        for (let i = 0; i < moteCount; i++) {
          const s = moteSeeds[i];
          _dummy.position.set(
            s.x + Math.sin(elapsed * s.speed + s.phase) * 0.9,
            s.y + Math.cos(elapsed * s.speed * 0.8 + s.phase) * 0.75,
            s.z,
          );
          _dummy.scale.setScalar(s.scale * (0.85 + Math.sin(elapsed * 1.6 + s.phase) * 0.15));
          _dummy.updateMatrix();
          motes.setMatrixAt(i, _dummy.matrix);
        }
        motes.instanceMatrix.needsUpdate = true;
        if (starsRef.current && starsRef.current.visible) {
          starsRef.current.rotation.y = elapsed * 0.012;
        }

        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        controlsApiRef.current = null;
        rigRef.current = null;
        skyUniformsRef.current = null;
        fogRef.current = null;
        moteMatRef.current = null;
        cloudMatRef.current = null;
        starsRef.current = null;
        orbMatRef.current = null;

        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('resize', handleResize);

        rig.dispose();
        clipboard.frontTex.dispose();
        clipboard.backTex.dispose();
        bubbleTex.dispose();
        envTex.dispose();
        moteGeo.dispose();
        moteMat.dispose();
        renderer.dispose();
      };
    }, []);

    return (
      <div className="fixed inset-0 w-screen h-dvh overflow-hidden select-none z-0">
        <div ref={mountRef} className="w-full h-full" />

        {loadError && (
          <div className="fixed inset-0 flex items-center justify-center bg-[#D6ECF9]/95 px-6 z-20">
            <div className="rounded-3xl bg-white border-2 border-[#CFE0EA] px-6 py-5 text-center max-w-sm shadow-lg">
              <p className="font-display text-lg font-extrabold text-[#0D2532]">{loadError}</p>
            </div>
          </div>
        )}

        {(propLoading || clipboardCaption) && (
          <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-10 px-4 py-1.5 rounded-2xl bg-white/95 border border-[#CFE0EA] shadow-sm text-xs font-bold text-[#0D2532]">
            {propLoading ? `Fetching ${propLoading}...` : clipboardCaption}
          </div>
        )}
      </div>
    );
  },
);
