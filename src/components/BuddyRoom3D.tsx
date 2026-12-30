import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {Plus, RotateCw, Sofa, Trash2, X} from 'lucide-react';
import type {Expression, PlacedRoomItem, RoomFurnitureKind} from '../types';
import {buildSmileyCharacter, type SmileyRig} from '../lib/smiley3d';

interface FurnitureSpec {
  kind: RoomFurnitureKind;
  label: string;
  url: string;
  targetSize: number;
  mode: 'height' | 'max';
}

export const ROOM_FURNITURE_CATALOG: FurnitureSpec[] = [
  {kind: 'bookshelf', label: 'Bookshelf', url: '/models/room/Bookshelf.glb', targetSize: 2.35, mode: 'height'},
  {kind: 'shelf_large', label: 'Wide Shelf', url: '/models/room/Shelf_Large.glb', targetSize: 2.1, mode: 'max'},
  {kind: 'shelf_small', label: 'Small Shelf', url: '/models/room/Shelf_Small1.glb', targetSize: 1.35, mode: 'max'},
  {kind: 'couch', label: 'Couch', url: '/models/room/Couch_Small1.glb', targetSize: 2.25, mode: 'max'},
  {kind: 'chair', label: 'Chair', url: '/models/room/Chair_1.glb', targetSize: 1.25, mode: 'height'},
  {kind: 'table', label: 'Round Table', url: '/models/room/Table_RoundSmall.glb', targetSize: 1.55, mode: 'max'},
  {kind: 'rug', label: 'Round Rug', url: '/models/room/Carpet_Round.glb', targetSize: 3.1, mode: 'max'},
  {kind: 'plant', label: 'Plant', url: '/models/room/Houseplant_2.glb', targetSize: 1.45, mode: 'height'},
  {kind: 'lamp', label: 'Floor Lamp', url: '/models/room/Light_Floor1.glb', targetSize: 2.2, mode: 'height'},
  {kind: 'nightstand', label: 'Nightstand', url: '/models/room/NightStand_1.glb', targetSize: 0.95, mode: 'height'},
  {kind: 'bed', label: 'Bed', url: '/models/room/Bed_Single.glb', targetSize: 2.9, mode: 'max'},
];

const ROOM_HALF_W = 4.6;
const ROOM_HALF_D = 4.2;

function createWoodFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#D9B68C';
    ctx.fillRect(0, 0, 512, 512);
    const planks = 8;
    const ph = 512 / planks;
    for (let i = 0; i < planks; i++) {
      const shade = i % 2 === 0 ? '#DFBE95' : '#D2AE84';
      ctx.fillStyle = shade;
      ctx.fillRect(0, i * ph, 512, ph - 2);
      ctx.fillStyle = 'rgba(130, 88, 45, 0.22)';
      ctx.fillRect(0, (i + 1) * ph - 2, 512, 2);
      // Plank seam
      const seamX = ((i * 173 + 90) % 440) + 30;
      ctx.fillRect(seamX, i * ph, 2, ph);
      // Subtle grain
      ctx.fillStyle = 'rgba(120, 80, 40, 0.06)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(0, i * ph + g * 10 + 3, 512, 1.5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.max(1, Math.min(8, maxAniso));
  return tex;
}

function normalizeRoomModel(source: THREE.Object3D, spec: FurnitureSpec): THREE.Group {
  const wrapper = new THREE.Group();
  const inner = source.clone(true);
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const dim =
    spec.mode === 'height'
      ? Math.max(0.001, size.y)
      : Math.max(0.001, size.x, size.y, size.z);
  const scale = spec.targetSize / dim;
  inner.scale.multiplyScalar(scale);
  inner.position.set(
    -center.x * scale,
    -box.min.y * scale + (spec.kind === 'rug' ? 0.018 : 0),
    -center.z * scale,
  );
  inner.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = spec.kind !== 'rug';
      m.receiveShadow = true;
    }
  });
  wrapper.add(inner);
  return wrapper;
}

interface BuddyRoom3DProps {
  buddyName: string;
  buddyColor: string;
  equippedHat: string;
  expression: Expression;
  isSpeaking: boolean;
  isListening: boolean;
  roomItems: PlacedRoomItem[];
  onChangeRoomItems: (items: PlacedRoomItem[]) => void;
  onPoke: () => void;
  compact?: boolean;
}

export function BuddyRoom3D({
  buddyName,
  buddyColor,
  equippedHat,
  expression,
  isSpeaking,
  isListening,
  roomItems,
  onChangeRoomItems,
  onPoke,
  compact = false,
}: BuddyRoom3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const smileyRef = useRef<SmileyRig | null>(null);
  const exprRef = useRef<Expression>(expression);
  const speakRef = useRef<boolean>(isSpeaking);
  const itemsRef = useRef<PlacedRoomItem[]>(roomItems);
  const editOpenRef = useRef<boolean>(editOpen);
  const selectedIdRef = useRef<string | null>(selectedId);
  const onChangeRef = useRef(onChangeRoomItems);
  const onPokeRef = useRef(onPoke);
  const syncItemsFnRef = useRef<((items: PlacedRoomItem[]) => void) | null>(null);
  const pokeBounceRef = useRef(0);

  exprRef.current = expression;
  speakRef.current = isSpeaking;
  itemsRef.current = roomItems;
  editOpenRef.current = editOpen;
  selectedIdRef.current = selectedId;
  onChangeRef.current = onChangeRoomItems;
  onPokeRef.current = onPoke;

  useEffect(() => {
    smileyRef.current?.setColor(buddyColor);
  }, [buddyColor]);

  useEffect(() => {
    smileyRef.current?.setHat(equippedHat);
  }, [equippedHat]);

  useEffect(() => {
    syncItemsFnRef.current?.(roomItems);
  }, [roomItems]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param) || '');
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8F3FA');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const w = Math.max(260, el.clientWidth || 480);
    const h = Math.max(260, el.clientHeight || 400);
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 60);
    camera.position.set(0, 4.15, 8.6);
    camera.lookAt(0, 1.05, -0.4);

    // Warm sunlit interior lighting
    const hemi = new THREE.HemisphereLight('#FFFDF7', '#B59B82', 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFF5DF', 1.45);
    key.position.set(3.5, 7.5, 5.0);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6.5;
    key.shadow.camera.right = 6.5;
    key.shadow.camera.top = 6.5;
    key.shadow.camera.bottom = -6.5;
    key.shadow.bias = -0.0008;
    scene.add(key);

    const fill = new THREE.DirectionalLight('#C8E8FF', 0.5);
    fill.position.set(-5, 4, 3);
    scene.add(fill);

    // Cozy open-front room shell (floor + back wall + two soft side walls + baseboards)
    const floorTex = createWoodFloorTexture(renderer.capabilities.getMaxAnisotropy());
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_HALF_W * 2 + 0.4, ROOM_HALF_D * 2 + 0.4),
      new THREE.MeshStandardMaterial({map: floorTex, roughness: 0.72, metalness: 0.02}),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({color: '#F4F7FA', roughness: 0.92});
    const sideWallMat = new THREE.MeshStandardMaterial({color: '#EAF1F6', roughness: 0.94});
    const trimMat = new THREE.MeshStandardMaterial({color: '#FFFFFF', roughness: 0.65});

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(ROOM_HALF_W * 2 + 0.4, 4.4, 0.2), wallMat);
    backWall.position.set(0, 2.2, -ROOM_HALF_D - 0.1);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.4, ROOM_HALF_D * 2 + 0.4), sideWallMat);
    leftWall.position.set(-ROOM_HALF_W - 0.1, 2.2, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.4, ROOM_HALF_D * 2 + 0.4), sideWallMat);
    rightWall.position.set(ROOM_HALF_W + 0.1, 2.2, 0);
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(ROOM_HALF_W * 2 + 0.2, 0.24, 0.08), trimMat);
    backTrim.position.set(0, 0.12, -ROOM_HALF_D + 0.02);
    scene.add(backTrim);

    // Soft blue sky rectangle behind the real GLB window
    const skyPane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 1.55),
      new THREE.MeshBasicMaterial({color: '#A6DBFF'}),
    );
    skyPane.position.set(0, 2.35, -ROOM_HALF_D + 0.02);
    scene.add(skyPane);

    // Shared upgraded 3D Smiley character living freely in the room!
    const smiley = buildSmileyCharacter(buddyColor, equippedHat);
    smiley.root.position.set(0, 0, 0.55);
    scene.add(smiley.root);
    smileyRef.current = smiley;

    // Selection highlight ring for moving furniture
    const selectRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 32),
      new THREE.MeshBasicMaterial({
        color: '#0092AD',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.035;
    selectRing.visible = false;
    scene.add(selectRing);

    const templates = new Map<RoomFurnitureKind, THREE.Object3D>();
    const placedMeshes = new Map<string, THREE.Group>();
    const loader = new GLTFLoader();

    const syncItems = (items: PlacedRoomItem[]) => {
      const keepIds = new Set(items.map((i) => i.id));
      for (const [id, group] of placedMeshes.entries()) {
        if (!keepIds.has(id)) {
          scene.remove(group);
          placedMeshes.delete(id);
        }
      }
      for (const item of items) {
        let group = placedMeshes.get(item.id);
        if (!group) {
          const tpl = templates.get(item.kind);
          const spec = ROOM_FURNITURE_CATALOG.find((s) => s.kind === item.kind);
          if (!tpl || !spec) continue;
          group = normalizeRoomModel(tpl, spec);
          group.userData.roomItemId = item.id;
          scene.add(group);
          placedMeshes.set(item.id, group);
        }
        group.position.set(item.x, 0, item.z);
        group.rotation.y = item.rotY;
      }
    };
    syncItemsFnRef.current = syncItems;

    // Load real window + room furniture GLBs
    let disposed = false;
    loader.load(
      '/models/room/Window_Large1.glb',
      (gltf) => {
        if (disposed) return;
        const win = normalizeRoomModel(gltf.scene, {
          kind: 'bookshelf',
          label: 'Window',
          url: '/models/room/Window_Large1.glb',
          targetSize: 1.9,
          mode: 'height',
        });
        win.position.set(0, 1.4, -ROOM_HALF_D + 0.04);
        scene.add(win);
      },
      undefined,
      () => {},
    );

    Promise.all(
      ROOM_FURNITURE_CATALOG.map(
        (spec) =>
          new Promise<void>((resolve) => {
            loader.load(
              spec.url,
              (gltf) => {
                if (!disposed) templates.set(spec.kind, gltf.scene);
                resolve();
              },
              undefined,
              () => resolve(),
            );
          }),
      ),
    ).then(() => {
      if (!disposed) syncItems(itemsRef.current);
    });

    // Raycasting for clicking Smiley (poke) and dragging room furniture!
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();
    let draggingItemId: string | null = null;
    let dragOffsetX = 0;
    let dragOffsetZ = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
    };

    const findItemIdFromObject = (obj: THREE.Object3D | null): string | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (typeof cur.userData?.roomItemId === 'string') return cur.userData.roomItemId;
        cur = cur.parent;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      updatePointer(e);

      // Check furniture click first when editing room
      if (editOpenRef.current) {
        const groups = Array.from(placedMeshes.values());
        const hits = raycaster.intersectObjects(groups, true);
        if (hits.length > 0) {
          const id = findItemIdFromObject(hits[0].object);
          if (id) {
            setSelectedId(id);
            draggingItemId = id;
            const item = itemsRef.current.find((i) => i.id === id);
            if (item && raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
              dragOffsetX = item.x - hitPoint.x;
              dragOffsetZ = item.z - hitPoint.z;
            }
            renderer.domElement.setPointerCapture(e.pointerId);
            return;
          }
        }
        setSelectedId(null);
      }

      // Otherwise check tapping Smiley to poke!
      const smileyHits = raycaster.intersectObject(smiley.root, true);
      if (smileyHits.length > 0) {
        pokeBounceRef.current = 0.55;
        onPokeRef.current();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!draggingItemId) return;
      updatePointer(e);
      if (raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
        const nx = THREE.MathUtils.clamp(hitPoint.x + dragOffsetX, -ROOM_HALF_W + 0.7, ROOM_HALF_W - 0.7);
        const nz = THREE.MathUtils.clamp(hitPoint.z + dragOffsetZ, -ROOM_HALF_D + 0.7, ROOM_HALF_D - 0.7);
        const grp = placedMeshes.get(draggingItemId);
        if (grp) grp.position.set(nx, 0, nz);
        const updated = itemsRef.current.map((it) =>
          it.id === draggingItemId ? {...it, x: Number(nx.toFixed(2)), z: Number(nz.toFixed(2))} : it,
        );
        itemsRef.current = updated;
      }
    };

    const onPointerUp = () => {
      if (draggingItemId) {
        draggingItemId = null;
        onChangeRef.current([...itemsRef.current]);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const rw = Math.max(240, el.clientWidth || 480);
      const rh = Math.max(240, el.clientHeight || 380);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    });
    resizeObserver.observe(el);

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let wanderX = 0;
    let wanderZ = 0.55;
    let wanderTimer = 2.6;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Gentle free wandering around the room (NOT trapped in a tiny circle!)
      wanderTimer -= dt;
      if (wanderTimer <= 0 && !speakRef.current) {
        wanderTimer = 3.2 + Math.random() * 4.2;
        wanderX = (Math.random() - 0.5) * 4.6;
        wanderZ = -1.2 + Math.random() * 3.1;
      }
      if (speakRef.current) {
        wanderX = 0;
        wanderZ = 1.0;
      }
      const dx = wanderX - smiley.root.position.x;
      const dz = wanderZ - smiley.root.position.z;
      const dist = Math.hypot(dx, dz);
      let moving = false;
      if (dist > 0.14) {
        moving = true;
        const step = Math.min(dist, dt * 1.45);
        smiley.root.position.x += (dx / dist) * step;
        smiley.root.position.z += (dz / dist) * step;
      }
      const faceYaw = moving && dist > 0.8
        ? Math.atan2(dx, dz) * 0.45
        : Math.sin(elapsed * 0.6) * 0.12;
      smiley.root.rotation.y = THREE.MathUtils.damp(smiley.root.rotation.y, faceYaw, 5, dt);

      // Poke bounce & idle/speaking animation
      if (pokeBounceRef.current > 0) {
        pokeBounceRef.current = Math.max(0, pokeBounceRef.current - dt * 1.6);
      }
      const hop =
        (moving ? Math.abs(Math.sin(elapsed * 7.5)) * 0.14 : Math.sin(elapsed * 2.6) * 0.05) +
        Math.sin(pokeBounceRef.current * Math.PI) * 0.42 +
        (speakRef.current ? Math.abs(Math.sin(elapsed * 12)) * 0.09 : 0);

      smiley.bodyPivot.position.y = 1.05 + hop;
      smiley.leftFoot.position.z = moving ? Math.sin(elapsed * 7.5) * 0.16 : 0;
      smiley.rightFoot.position.z = moving ? -Math.sin(elapsed * 7.5) * 0.16 : 0;
      smiley.leftHandPivot.position.y = -0.04 + Math.sin(elapsed * 3.1) * 0.06 + (speakRef.current ? 0.1 : 0);
      smiley.rightHandPivot.position.y = -0.04 + Math.cos(elapsed * 3.1) * 0.06 + (speakRef.current ? 0.12 : 0);

      smiley.updateFace({
        expression: exprRef.current,
        elapsed,
        speaking: speakRef.current,
      });

      // Selection ring tracks selected furniture when editing
      const selGrp = selectedIdRef.current ? placedMeshes.get(selectedIdRef.current) : null;
      if (editOpenRef.current && selGrp) {
        selectRing.visible = true;
        selectRing.position.set(selGrp.position.x, 0.035, selGrp.position.z);
      } else {
        selectRing.visible = false;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat.dispose());
        }
      });
      floorTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
    // Mount room once; updates flow through refs & sync functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddFurniture = (kind: RoomFurnitureKind) => {
    const id = `${kind}-${Date.now().toString(36)}`;
    const x = Number(((Math.random() - 0.5) * 4.2).toFixed(2));
    const z = Number((-2.4 + Math.random() * 2.8).toFixed(2));
    const next = [...roomItems, {id, kind, x, z, rotY: 0}];
    onChangeRoomItems(next);
    setSelectedId(id);
  };

  const handleRotateSelected = () => {
    if (!selectedId) return;
    const next = roomItems.map((it) =>
      it.id === selectedId ? {...it, rotY: it.rotY + Math.PI / 4} : it,
    );
    onChangeRoomItems(next);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    onChangeRoomItems(roomItems.filter((it) => it.id !== selectedId));
    setSelectedId(null);
  };

  return (
    <div className="w-full max-w-[600px] flex flex-col gap-2">
      <div
        className={`relative w-full rounded-[2rem] overflow-hidden border-2 bg-[#E8F3FA] shadow-md select-none touch-none transition-colors ${
          isListening ? 'border-[#00B8D4] ring-4 ring-[#00B8D4]/30' : 'border-[#CFE0EA]'
        } ${compact ? 'h-[270px] sm:h-[310px]' : 'h-[310px] sm:h-[365px] lg:h-[395px]'}`}
      >
        <div ref={mountRef} className="w-full h-full cursor-pointer" aria-label={`${buddyName} hanging out in their room`} />

        {/* Subtle Customize Room toggle button */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {editOpen && selectedId && (
            <>
              <button
                type="button"
                onClick={handleRotateSelected}
                aria-label="Rotate selected item"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/95 border border-[#CFE0EA] text-[#0D2532] hover:bg-[#EAF4FA] shadow-sm cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                aria-label="Remove selected item"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FFE9EC] border border-[#F5B4BE] text-[#B91C1C] hover:bg-[#FFD6DC] shadow-sm cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setEditOpen((v) => !v);
              setSelectedId(null);
            }}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-bold border shadow-sm cursor-pointer ${
              editOpen
                ? 'bg-[#0092AD] border-[#007B93] text-white'
                : 'bg-white/95 border-[#CFE0EA] text-[#0D2532] hover:border-[#0092AD]'
            }`}
          >
            {editOpen ? <X className="w-3.5 h-3.5" /> : <Sofa className="w-3.5 h-3.5 text-[#0092AD]" />}
            <span>{editOpen ? 'Done' : 'Room'}</span>
          </button>
        </div>

        {editOpen && (
          <div className="pointer-events-none absolute top-3 left-3">
            <div className="rounded-xl bg-white/95 border border-[#CFE0EA] px-2.5 py-1 text-[11px] font-bold text-[#3C5C6C] shadow-sm">
              Drag furniture to move it
            </div>
          </div>
        )}
      </div>

      {/* Simple Room Furniture Adder (collapsed unless Room mode is open) */}
      {editOpen && (
        <div className="rounded-2xl bg-white border border-[#DCE8F0] p-2.5 shadow-sm">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {ROOM_FURNITURE_CATALOG.map((spec) => (
              <button
                key={spec.kind}
                type="button"
                onClick={() => handleAddFurniture(spec.kind)}
                className="shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#F2F8FC] hover:bg-[#E0F1FA] border border-[#CFE0EA] text-xs font-bold text-[#0D2532] cursor-pointer"
              >
                <Plus className="w-3 h-3 text-[#0092AD]" />
                <span>{spec.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
