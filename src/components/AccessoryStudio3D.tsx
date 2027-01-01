import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {
  ArrowUpFromLine,
  Check,
  Eraser,
  Eye,
  Maximize2,
  Move,
  PaintBucket,
  PenTool,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {CustomAccessory, CustomAccessoryStroke} from '../types';
import {
  buildCustomAccessoryGroup,
  buildStrokeMesh,
  disposeCustomAccessoryGroup,
  findStrokeAtPlanePoint,
  isStrokeFillable,
  liftStrokeTo3D,
} from '../lib/customAccessory3d';
import {buildSmileyCharacter, type SmileyRig} from '../lib/smiley3d';
import {makeId} from '../lib/storage';

type StudioTool = 'pen' | 'spring' | 'fill' | 'pull' | 'eraser';
type StudioMode = 'draw' | 'place';
type DrawCameraMode = 'top' | 'tilt' | 'orbit';
type PlaceDragMode = 'move' | 'resize';

const SWATCH_COLORS = [
  '#FF5D8F',
  '#FFB703',
  '#0CA4FD',
  '#14C998',
  '#8B5CF6',
  '#FF5D73',
  '#FB8500',
  '#22D3EE',
  '#FFFFFF',
  '#0D1F2D',
];

interface AccessoryStudio3DProps {
  buddyName: string;
  buddyColor: string;
  customAccessories: CustomAccessory[];
  equippedCustomAccessoryId: string | null;
  onSaveAccessory: (acc: CustomAccessory, equipNow: boolean) => void;
  onEquipAccessory: (id: string | null) => void;
  onDeleteAccessory: (id: string) => void;
  onClose?: () => void;
}

export function AccessoryStudio3D({
  buddyName,
  buddyColor,
  customAccessories,
  equippedCustomAccessoryId,
  onSaveAccessory,
  onEquipAccessory,
  onDeleteAccessory,
  onClose,
}: AccessoryStudio3DProps) {
  const [mode, setMode] = useState<StudioMode>('draw');
  const [tool, setTool] = useState<StudioTool>('spring');
  const [drawCam, setDrawCam] = useState<DrawCameraMode>('top');
  const [color, setColor] = useState('#FF5D8F');
  const [thickness, setThickness] = useState(0.06);
  const [springRise, setSpringRise] = useState(0.75);
  const [name, setName] = useState('Swirl Spring');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [strokes, setStrokes] = useState<CustomAccessoryStroke[]>([]);
  const [offset, setOffset] = useState<[number, number, number]>([0, 0.9, 0]);
  const [rotation, setRotation] = useState<[number, number, number]>([0, 0, 0]);
  const [scale, setScale] = useState(1);
  const [placeYaw, setPlaceYaw] = useState(0);
  const [placeDragMode, setPlaceDragMode] = useState<PlaceDragMode>('move');
  const [snapToSurface, setSnapToSurface] = useState(true);
  const [noOutline, setNoOutline] = useState(false);
  const [liveBadge, setLiveBadge] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const strokesRef = useRef<CustomAccessoryStroke[]>(strokes);
  const modeRef = useRef<StudioMode>(mode);
  const toolRef = useRef<StudioTool>(tool);
  const drawCamRef = useRef<DrawCameraMode>(drawCam);
  const colorRef = useRef(color);
  const thicknessRef = useRef(thickness);
  const springRiseRef = useRef(springRise);
  const offsetRef = useRef(offset);
  const rotationRef = useRef(rotation);
  const scaleRef = useRef(scale);
  const placeYawRef = useRef(placeYaw);
  const placeDragModeRef = useRef<PlaceDragMode>(placeDragMode);
  const snapToSurfaceRef = useRef(snapToSurface);
  const noOutlineRef = useRef(noOutline);
  const buddyColorRef = useRef(buddyColor);
  const toastTimerRef = useRef<number | null>(null);

  strokesRef.current = strokes;
  modeRef.current = mode;
  toolRef.current = tool;
  drawCamRef.current = drawCam;
  colorRef.current = color;
  thicknessRef.current = thickness;
  springRiseRef.current = springRise;
  offsetRef.current = offset;
  rotationRef.current = rotation;
  scaleRef.current = scale;
  placeYawRef.current = placeYaw;
  placeDragModeRef.current = placeDragMode;
  snapToSurfaceRef.current = snapToSurface;
  noOutlineRef.current = noOutline;
  buddyColorRef.current = buddyColor;

  const showToast = (msg: string, ms = 2100) => {
    setSavedToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setSavedToast(null), ms);
  };

  // Imperative scene refs so stroke/transform updates happen instantly without rebuilding WebGL
  const rebuildDrawMeshRef = useRef<() => void>(() => {});
  const syncPlaceMeshRef = useRef<() => void>(() => {});
  const rigRef = useRef<SmileyRig | null>(null);

  useEffect(() => {
    rebuildDrawMeshRef.current();
    syncPlaceMeshRef.current();
  }, [strokes, offset, rotation, scale, mode, noOutline]);

  useEffect(() => {
    rigRef.current?.setColor(buddyColor);
  }, [buddyColor]);

  useEffect(() => {
    const container = canvasWrapRef.current;
    if (!container) return;

    const width = container.clientWidth || 420;
    const height = container.clientHeight || 340;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFF7FC');

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 4.6, 0.01);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
    } catch {
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#FFFFFF', '#B7DFF5', 1.25);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFF8E7', 1.35);
    key.position.set(3.5, 6, 4.5);
    key.castShadow = true;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#BAE6FD', 0.6);
    rim.position.set(-4, 2, -4);
    scene.add(rim);

    // --- DRAW MODE WORK PLANE ---
    const drawStage = new THREE.Group();
    scene.add(drawStage);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.62, 0.06, 48),
      new THREE.MeshToonMaterial({color: '#FFFFFF'}),
    );
    disc.position.y = -0.035;
    disc.receiveShadow = true;
    drawStage.add(disc);

    const grid = new THREE.GridHelper(2.6, 12, '#7AC1E6', '#DCEEF8');
    grid.position.y = 0.002;
    drawStage.add(grid);

    // Helpful dashed-like subtle circle guide representing Smiley's head size from above
    const headGuide = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.016, 8, 48),
      new THREE.MeshBasicMaterial({color: '#0CA4FD', transparent: true, opacity: 0.45}),
    );
    headGuide.rotation.x = Math.PI / 2;
    headGuide.position.y = 0.008;
    drawStage.add(headGuide);

    const drawnHolder = new THREE.Group();
    drawStage.add(drawnHolder);

    const livePreviewHolder = new THREE.Group();
    drawStage.add(livePreviewHolder);

    // --- PLACE ON SMILEY MODE ---
    const placeStage = new THREE.Group();
    placeStage.visible = false;
    scene.add(placeStage);

    const rig = buildSmileyCharacter(buddyColorRef.current, 'none');
    rig.root.position.set(0, -0.1, 0);
    placeStage.add(rig.root);
    rigRef.current = rig;

    const placeAccHolder = new THREE.Group();
    rig.bodyPivot.add(placeAccHolder);

    // Subtle soft glow ring underneath Smiley in placement view
    const shadowPad = new THREE.Mesh(
      new THREE.CircleGeometry(1.2, 32),
      new THREE.MeshBasicMaterial({color: '#B8DCF0', transparent: true, opacity: 0.45}),
    );
    shadowPad.rotation.x = -Math.PI / 2;
    shadowPad.position.y = -1.2;
    placeStage.add(shadowPad);

    let currentDrawAccGroup: THREE.Group | null = null;
    let currentPlaceAccGroup: THREE.Group | null = null;
    let liveStrokeGroup: THREE.Group | null = null;

    const rebuildDrawMesh = () => {
      if (currentDrawAccGroup) {
        drawnHolder.remove(currentDrawAccGroup);
        disposeCustomAccessoryGroup(currentDrawAccGroup);
        currentDrawAccGroup = null;
      }
      if (strokesRef.current.length > 0) {
        const g = buildCustomAccessoryGroup(
          {
            strokes: strokesRef.current,
            noOutline: noOutlineRef.current,
            offset: [0, 0, 0],
            rotation: [0, 0, 0],
            scale: 1,
          },
          false,
        );
        currentDrawAccGroup = g;
        drawnHolder.add(g);
      }
    };

    const syncPlaceMesh = () => {
      if (currentPlaceAccGroup) {
        placeAccHolder.remove(currentPlaceAccGroup);
        disposeCustomAccessoryGroup(currentPlaceAccGroup);
        currentPlaceAccGroup = null;
      }
      if (strokesRef.current.length > 0) {
        const g = buildCustomAccessoryGroup(
          {
            strokes: strokesRef.current,
            noOutline: noOutlineRef.current,
            offset: offsetRef.current,
            rotation: rotationRef.current,
            scale: scaleRef.current,
          },
          true,
        );
        currentPlaceAccGroup = g;
        placeAccHolder.add(g);
      }
    };

    rebuildDrawMeshRef.current = rebuildDrawMesh;
    syncPlaceMeshRef.current = syncPlaceMesh;
    rebuildDrawMesh();
    syncPlaceMesh();

    // Orbit angles for draw mode
    let orbitTheta = 0;
    let orbitPhi = 0.01; // 0 = straight top-down, ~1.1 = tilted side
    const orbitDist = 4.6;

    // Pointer interaction state
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const workPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    let isPointerDown = false;
    let activeMode: 'none' | 'draw' | 'orbit' | 'dragAcc' | 'resizeAcc' | 'pull' | 'erase' = 'none';
    let lastX = 0;
    let lastY = 0;
    let pullStrokeId: string | null = null;
    let pullStartY = 0;
    let pullStartHeight = 0.08;
    let pullLiveAt = 0;
    let rawPlanePts: Array<[number, number]> = [];
    let rawSurfacePts: Array<[number, number, number]> = [];
    let isSurfaceStroke = false;
    const surfaceFallbackPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const surfaceHitVec = new THREE.Vector3();
    const surfaceNormalMat = new THREE.Matrix3();
    let liveRebuildAt = 0;
    const erasedIds = new Set<string>();
    const activePointers = new Map<number, {x: number; y: number}>();
    let pinchStartDist: number | null = null;
    let pinchStartScale = 1;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    /** Raycast onto existing solid 3D shapes (cylinder sides, top caps, blocks) skipping outlines! */
    const hitDrawSurface = (): {point: THREE.Vector3; normal: THREE.Vector3} | null => {
      if (!currentDrawAccGroup || !snapToSurfaceRef.current) return null;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(currentDrawAccGroup, true);
      for (const h of hits) {
        const obj = h.object as THREE.Mesh;
        if (!obj.isMesh || obj.userData?.isOutline) continue;
        if (!h.face) continue;
        surfaceNormalMat.getNormalMatrix(obj.matrixWorld);
        const normal = h.face.normal.clone().applyMatrix3(surfaceNormalMat).normalize();
        // Flip normal toward camera for DoubleSide faces
        if (normal.dot(raycaster.ray.direction) > 0) {
          normal.negate();
        }
        const offsetPt = h.point.clone().addScaledVector(normal, Math.max(0.018, thicknessRef.current * 0.68));
        return {point: offsetPt, normal};
      }
      return null;
    };

    const pickStrokeDirect = (): string | null => {
      if (!currentDrawAccGroup) return null;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(currentDrawAccGroup, true);
      for (const h of hits) {
        const sid = h.object.userData?.strokeId;
        if (typeof sid === 'string' && sid) return sid;
      }
      return null;
    };

    /** Finds a shape either by direct 3D mesh hit OR by clicking inside its XZ polygon on the work plane! */
    const pickShapeAtPointer = (): string | null => {
      raycaster.setFromCamera(pointer, camera);
      // 1) Try exact 3D mesh hit first (great for tall extruded cylinders & spring loops!)
      if (currentDrawAccGroup) {
        const hits = raycaster.intersectObject(currentDrawAccGroup, true);
        for (const h of hits) {
          const sid = h.object.userData?.strokeId;
          if (typeof sid === 'string' && sid) return sid;
        }
      }
      // 2) Intersect XZ work plane & check innermost enclosing shape (clicking INSIDE a hollow circle!)
      if (raycaster.ray.intersectPlane(workPlane, hit)) {
        return findStrokeAtPlanePoint(strokesRef.current, hit.x, hit.z, 0.28);
      }
      return null;
    };

    const getPinchDist = (): number | null => {
      if (activePointers.size < 2) return null;
      const pts = Array.from(activePointers.values());
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    const refreshLiveStrokePreview = () => {
      if (liveStrokeGroup) {
        livePreviewHolder.remove(liveStrokeGroup);
        disposeCustomAccessoryGroup(liveStrokeGroup);
        liveStrokeGroup = null;
      }
      const pts3 = isSurfaceStroke
        ? rawSurfacePts
        : rawPlanePts.length >= 1
          ? liftStrokeTo3D(
              rawPlanePts,
              toolRef.current === 'spring' ? springRiseRef.current : 0,
              toolRef.current === 'spring',
            )
          : [];
      if (pts3.length < 1) return;
      const tmpStroke: CustomAccessoryStroke = {
        id: 'live',
        color: colorRef.current,
        thickness: thicknessRef.current,
        surfaceLocked: isSurfaceStroke,
        noOutline: noOutlineRef.current,
        points: pts3,
      };
      liveStrokeGroup = buildStrokeMesh(tmpStroke, undefined, noOutlineRef.current);
      livePreviewHolder.add(liveStrokeGroup);
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
      updateNdc(e.clientX, e.clientY);
      isPointerDown = true;
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      if (modeRef.current === 'place') {
        if (activePointers.size === 2) {
          pinchStartDist = getPinchDist();
          pinchStartScale = scaleRef.current;
          activeMode = 'resizeAcc';
          setLiveBadge(`Size: ${Math.round(scaleRef.current * 100)}%`);
          return;
        }
        if (placeDragModeRef.current === 'resize') {
          activeMode = 'resizeAcc';
          setLiveBadge(`Size: ${Math.round(scaleRef.current * 100)}%`);
        } else {
          activeMode = 'dragAcc';
        }
        return;
      }

      if (drawCamRef.current === 'orbit') {
        activeMode = 'orbit';
        return;
      }

      const curTool = toolRef.current;
      if (curTool === 'fill') {
        const sid = pickShapeAtPointer();
        if (sid) {
          const target = strokesRef.current.find((s) => s.id === sid);
          const willFill = Boolean(target && isStrokeFillable(target));
          setStrokes((prev) =>
            prev.map((s) => {
              if (s.id !== sid) return s;
              if (isStrokeFillable(s)) {
                return {
                  ...s,
                  filled: true,
                  fillColor: colorRef.current,
                };
              }
              return {
                ...s,
                color: colorRef.current,
                fillColor: s.filled ? colorRef.current : undefined,
              };
            }),
          );
          if (willFill) {
            showToast('Filled! Try Pull 3D to raise it up!', 2000);
          } else {
            showToast('Color updated! Draw a closed loop to fill inside.', 2000);
          }
        } else {
          showToast('Tap inside a shape or on a line to fill.', 1800);
        }
        activeMode = 'none';
        return;
      }

      if (curTool === 'pull') {
        const sid = pickShapeAtPointer();
        if (sid) {
          const target = strokesRef.current.find((s) => s.id === sid);
          if (target) {
            if (!isStrokeFillable(target)) {
              showToast('Draw a circle or closed shape to pull up!', 2000);
              activeMode = 'none';
              return;
            }
            pullStrokeId = sid;
            pullStartY = e.clientY;
            pullStartHeight =
              typeof target.extrudeHeight === 'number' && target.extrudeHeight > 0.05
                ? target.extrudeHeight
                : Math.max(0.08, target.thickness * 1.45);
            // Auto-fill if the user draws a circle and jumps straight into Pull!
            if (!target.filled) {
              const updated = strokesRef.current.map((s) =>
                s.id === sid
                  ? {...s, filled: true, fillColor: s.fillColor || s.color, extrudeHeight: pullStartHeight}
                  : s,
              );
              strokesRef.current = updated;
              rebuildDrawMesh();
              setStrokes(updated);
            }
            activeMode = 'pull';
            setLiveBadge(`Height: ${pullStartHeight.toFixed(2)}`);
            return;
          }
        }
        showToast('Drag up on a shape to make it 3D!', 1800);
        activeMode = 'none';
        return;
      }

      if (curTool === 'eraser') {
        activeMode = 'erase';
        erasedIds.clear();
        const sid = pickStrokeDirect() || pickShapeAtPointer();
        if (sid) {
          erasedIds.add(sid);
          setStrokes((prev) => prev.filter((s) => s.id !== sid));
        }
        return;
      }

      // Pen or Spring: snap onto any 3D surface (cylinder side, top cap, block wall) FIRST!
      if (curTool === 'pen' && snapToSurfaceRef.current) {
        const surf = hitDrawSurface();
        if (surf) {
          isSurfaceStroke = true;
          rawPlanePts = [];
          rawSurfacePts = [
            [
              Math.round(surf.point.x * 1000) / 1000,
              Math.round(surf.point.y * 1000) / 1000,
              Math.round(surf.point.z * 1000) / 1000,
            ],
          ];
          surfaceFallbackPlane.setFromNormalAndCoplanarPoint(surf.normal, surf.point);
          activeMode = 'draw';
          setLiveBadge('Drawing on surface');
          refreshLiveStrokePreview();
          return;
        }
      }

      // Otherwise draw onto the top-down work plane!
      isSurfaceStroke = false;
      rawSurfacePts = [];
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(workPlane, hit)) {
        const clampedR = Math.hypot(hit.x, hit.z);
        const maxR = 1.48;
        const sx = clampedR > maxR ? (hit.x / clampedR) * maxR : hit.x;
        const sz = clampedR > maxR ? (hit.z / clampedR) * maxR : hit.z;
        rawPlanePts = [[sx, sz]];
        activeMode = 'draw';
        refreshLiveStrokePreview();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
      }
      if (!isPointerDown) return;
      updateNdc(e.clientX, e.clientY);
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      // Two-finger pinch resize in Put on Smiley mode
      if (modeRef.current === 'place' && activePointers.size >= 2 && pinchStartDist && pinchStartDist > 12) {
        const d = getPinchDist();
        if (d) {
          const next = Math.max(0.25, Math.min(2.4, Math.round(pinchStartScale * (d / pinchStartDist) * 100) / 100));
          scaleRef.current = next;
          setScale(next);
          setLiveBadge(`Size: ${Math.round(next * 100)}%`);
        }
        return;
      }

      if (activeMode === 'resizeAcc') {
        const delta = (dx * 0.45 - dy) * 0.0085;
        const next = Math.max(0.25, Math.min(2.4, Math.round((scaleRef.current + delta) * 100) / 100));
        scaleRef.current = next;
        setScale(next);
        setLiveBadge(`Size: ${Math.round(next * 100)}%`);
        return;
      }

      if (activeMode === 'dragAcc') {
        // Drag accessory directly across Smiley's body relative to current camera view!
        const sens = 0.0085;
        const yaw = placeYawRef.current;
        const moveRightX = Math.cos(yaw) * dx * sens;
        const moveRightZ = -Math.sin(yaw) * dx * sens;
        const moveY = -dy * sens;
        setOffset(([ox, oy, oz]) => [
          Math.max(-1.6, Math.min(1.6, Math.round((ox + moveRightX) * 100) / 100)),
          Math.max(-1.3, Math.min(1.9, Math.round((oy + moveY) * 100) / 100)),
          Math.max(-1.6, Math.min(1.6, Math.round((oz + moveRightZ) * 100) / 100)),
        ]);
        return;
      }

      if (activeMode === 'pull' && pullStrokeId) {
        const deltaUp = (pullStartY - e.clientY) * 0.01;
        const nextH = Math.max(0.06, Math.min(2.2, Math.round((pullStartHeight + deltaUp) * 100) / 100));
        const updated = strokesRef.current.map((s) =>
          s.id === pullStrokeId
            ? {...s, filled: true, fillColor: s.fillColor || s.color, extrudeHeight: nextH}
            : s,
        );
        strokesRef.current = updated;
        setLiveBadge(`Height: ${nextH.toFixed(2)}`);
        const now = performance.now();
        if (now - pullLiveAt > 26) {
          pullLiveAt = now;
          rebuildDrawMesh();
        }
        return;
      }

      if (activeMode === 'orbit') {
        orbitTheta -= dx * 0.011;
        orbitPhi = Math.max(0.05, Math.min(1.42, orbitPhi - dy * 0.009));
        return;
      }

      if (activeMode === 'erase') {
        const sid = pickStrokeDirect();
        if (sid && !erasedIds.has(sid)) {
          erasedIds.add(sid);
          setStrokes((prev) => prev.filter((s) => s.id !== sid));
        }
        return;
      }

      if (activeMode === 'draw') {
        if (isSurfaceStroke) {
          const surf = hitDrawSurface();
          let nextPt: [number, number, number] | null = null;
          if (surf) {
            surfaceFallbackPlane.setFromNormalAndCoplanarPoint(surf.normal, surf.point);
            nextPt = [
              Math.round(surf.point.x * 1000) / 1000,
              Math.round(surf.point.y * 1000) / 1000,
              Math.round(surf.point.z * 1000) / 1000,
            ];
          } else {
            raycaster.setFromCamera(pointer, camera);
            if (raycaster.ray.intersectPlane(surfaceFallbackPlane, surfaceHitVec)) {
              nextPt = [
                Math.round(Math.max(-1.9, Math.min(1.9, surfaceHitVec.x)) * 1000) / 1000,
                Math.round(Math.max(0.02, Math.min(2.4, surfaceHitVec.y)) * 1000) / 1000,
                Math.round(Math.max(-1.9, Math.min(1.9, surfaceHitVec.z)) * 1000) / 1000,
              ];
            }
          }
          if (nextPt) {
            const prev = rawSurfacePts[rawSurfacePts.length - 1];
            if (!prev || Math.hypot(nextPt[0] - prev[0], nextPt[1] - prev[1], nextPt[2] - prev[2]) >= 0.032) {
              if (rawSurfacePts.length < 240) {
                rawSurfacePts.push(nextPt);
              }
              const now = performance.now();
              if (now - liveRebuildAt > 30) {
                liveRebuildAt = now;
                refreshLiveStrokePreview();
              }
            }
          }
          return;
        }

        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(workPlane, hit)) {
          const clampedR = Math.hypot(hit.x, hit.z);
          const maxR = 1.48;
          const sx = clampedR > maxR ? (hit.x / clampedR) * maxR : hit.x;
          const sz = clampedR > maxR ? (hit.z / clampedR) * maxR : hit.z;
          const prev = rawPlanePts[rawPlanePts.length - 1];
          if (!prev || Math.hypot(sx - prev[0], sz - prev[1]) >= 0.045) {
            if (rawPlanePts.length < 220) {
              rawPlanePts.push([sx, sz]);
            }
            const now = performance.now();
            if (now - liveRebuildAt > 36) {
              liveRebuildAt = now;
              refreshLiveStrokePreview();
            }
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        pinchStartDist = null;
      }
      if (!isPointerDown) return;
      if (activePointers.size === 0) {
        isPointerDown = false;
      }
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      if (activeMode === 'pull' && pullStrokeId) {
        setStrokes([...strokesRef.current]);
        pullStrokeId = null;
        setLiveBadge(null);
      }

      if (activeMode === 'resizeAcc' && activePointers.size === 0) {
        setLiveBadge(null);
      }

      if (activeMode === 'draw' && (isSurfaceStroke ? rawSurfacePts.length >= 1 : rawPlanePts.length >= 1)) {
        const pts3 = isSurfaceStroke
          ? rawSurfacePts
          : liftStrokeTo3D(
              rawPlanePts,
              toolRef.current === 'spring' ? springRiseRef.current : 0,
              toolRef.current === 'spring',
            );
        // Ensure a single tap still produces a cute 3D bead
        const finalPts: Array<[number, number, number]> =
          pts3.length === 1
            ? [
                pts3[0],
                [pts3[0][0] + 0.015, pts3[0][1] + 0.01, pts3[0][2] + 0.015],
              ]
            : pts3;
        const newStroke: CustomAccessoryStroke = {
          id: makeId(),
          color: colorRef.current,
          thickness: thicknessRef.current,
          springRise: isSurfaceStroke ? 0 : toolRef.current === 'spring' ? springRiseRef.current : 0,
          ...(isSurfaceStroke ? {surfaceLocked: true} : {}),
          ...(noOutlineRef.current ? {noOutline: true} : {}),
          points: finalPts,
        };
        if (liveStrokeGroup) {
          livePreviewHolder.remove(liveStrokeGroup);
          disposeCustomAccessoryGroup(liveStrokeGroup);
          liveStrokeGroup = null;
        }
        rawPlanePts = [];
        rawSurfacePts = [];
        if (isSurfaceStroke) {
          isSurfaceStroke = false;
          setLiveBadge(null);
        }
        setStrokes((prev) => [...prev, newStroke]);
      }

      if (activePointers.size === 0) {
        activeMode = 'none';
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (modeRef.current !== 'place') return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.07 : -0.07;
      const next = Math.max(0.25, Math.min(2.4, Math.round((scaleRef.current + delta) * 100) / 100));
      scaleRef.current = next;
      setScale(next);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('wheel', onWheel, {passive: false});
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let disposed = false;
    let rafId = 0;
    let prev = performance.now();
    let elapsed = 0;

    const animate = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      elapsed += dt;

      const isPlace = modeRef.current === 'place';
      drawStage.visible = !isPlace;
      placeStage.visible = isPlace;

      if (!isPlace) {
        if (drawCamRef.current === 'top') {
          orbitTheta = THREE.MathUtils.damp(orbitTheta, 0, 8, dt);
          orbitPhi = THREE.MathUtils.damp(orbitPhi, 0.01, 8, dt);
        } else if (drawCamRef.current === 'tilt') {
          orbitTheta = THREE.MathUtils.damp(orbitTheta, 0.55, 5, dt);
          orbitPhi = THREE.MathUtils.damp(orbitPhi, 1.08, 5, dt);
        }
        const cx = orbitDist * Math.sin(orbitPhi) * Math.sin(orbitTheta);
        const cy = Math.max(0.35, orbitDist * Math.cos(orbitPhi)) + 0.3;
        const cz = orbitDist * Math.sin(orbitPhi) * Math.cos(orbitTheta);
        camera.position.set(cx, cy, cz);
        camera.lookAt(0, drawCamRef.current === 'top' ? 0 : 0.35, 0);
      } else {
        const yaw = placeYawRef.current;
        const dist = 4.65;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, Math.sin(yaw) * dist, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 0.45, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, Math.cos(yaw) * dist, 7, dt);
        camera.lookAt(0, 0.15, 0);

        rig.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.06;
        rig.updateFace({
          expression: 'happy',
          elapsed,
          speaking: false,
          lookX: Math.sin(elapsed * 0.8) * 0.25,
          lookY: 0.15,
        });
        rig.updateHands({
          dt,
          elapsed,
          gesture: 'idle',
          speaking: false,
          bodyVelX: 0,
          bodyVelY: 0,
          bodyVelZ: 0,
        });
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      rigRef.current = null;
      if (currentDrawAccGroup) disposeCustomAccessoryGroup(currentDrawAccGroup);
      if (currentPlaceAccGroup) disposeCustomAccessoryGroup(currentPlaceAccGroup);
      if (liveStrokeGroup) disposeCustomAccessoryGroup(liveStrokeGroup);
      rig.dispose();
      renderer.dispose();
    };
  }, []);

  const handleSave = (equipNow: boolean) => {
    if (strokes.length === 0) return;
    const cleanName = name.trim().slice(0, 24) || 'My 3D Creation';
    const acc: CustomAccessory = {
      id: editingId || makeId(),
      name: cleanName,
      createdAt: Date.now(),
      strokes: strokes.map((s) => ({...s, noOutline: noOutline || undefined})),
      ...(noOutline ? {noOutline: true} : {}),
      offset,
      rotation,
      scale,
    };
    onSaveAccessory(acc, equipNow);
    setEditingId(acc.id);
    showToast(equipNow ? `Equipped "${cleanName}" on ${buddyName}!` : `Saved "${cleanName}"!`, 2200);
  };

  const handleEditExisting = (acc: CustomAccessory) => {
    setEditingId(acc.id);
    setName(acc.name);
    setStrokes(acc.strokes);
    setNoOutline(Boolean(acc.noOutline));
    setOffset(acc.offset);
    setRotation(acc.rotation);
    setScale(acc.scale);
    setMode('draw');
    setDrawCam('tilt');
  };

  const handleNewBlank = () => {
    setEditingId(null);
    setName('New Accessory');
    setStrokes([]);
    setNoOutline(false);
    setOffset([0, 0.9, 0]);
    setRotation([0, 0, 0]);
    setScale(1);
    setMode('draw');
    setDrawCam('top');
  };

  const quickPresets: Array<{label: string; off: [number, number, number]}> = [
    {label: 'Top Head', off: [0, 0.92, 0]},
    {label: 'Floating Halo', off: [0, 1.38, 0]},
    {label: 'Eyes / Face', off: [0, 0.14, 0.96]},
    {label: 'Left Side', off: [-0.96, 0.25, 0.15]},
    {label: 'Right Side', off: [0.96, 0.25, 0.15]},
    {label: 'Back', off: [0, 0.15, -0.95]},
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-extrabold text-[#0D2532] flex items-center gap-1.5">
            <Sparkles className="w-5 h-5 text-[#0092AD]" />
            <span>3D Accessory Studio</span>
          </h3>
          <p className="text-xs text-[#5C7A89]">
            Draw top-down—swirls rise up like a 3D spring! Then drag it right onto {buddyName}.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio"
            className="w-8 h-8 rounded-xl bg-[#F0F7FB] hover:bg-[#DCEEF8] flex items-center justify-center text-[#3C5C6C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode('draw')}
          className={`min-h-[42px] rounded-2xl text-xs sm:text-sm font-extrabold border-2 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            mode === 'draw'
              ? 'bg-[#0092AD] border-[#0092AD] text-white'
              : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#355A6B] hover:border-[#8DCDE5]'
          }`}
        >
          <PenTool className="w-4 h-4" />
          <span>1. Draw in 3D</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('place')}
          className={`min-h-[42px] rounded-2xl text-xs sm:text-sm font-extrabold border-2 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            mode === 'place'
              ? 'bg-[#0092AD] border-[#0092AD] text-white'
              : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#355A6B] hover:border-[#8DCDE5]'
          }`}
        >
          <Move className="w-4 h-4" />
          <span>2. Put on {buddyName}</span>
        </button>
      </div>

      {/* Interactive 3D Viewport */}
      <div className="relative rounded-3xl overflow-hidden border-2 border-[#B9DCEF] bg-[#EFF7FC] shadow-inner">
        <div ref={canvasWrapRef} className="w-full h-[290px] sm:h-[320px] select-none" />

        {/* Subtle camera mode switcher inside viewport */}
        {mode === 'draw' ? (
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
            <div className="pointer-events-auto inline-flex rounded-xl bg-white/95 border border-[#CFE0EA] p-0.5 shadow-sm">
              {(
                [
                  {id: 'top', label: 'Top Draw'},
                  {id: 'tilt', label: '3D Side'},
                  {id: 'orbit', label: 'Orbit'},
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setDrawCam(c.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                    drawCam === c.id ? 'bg-[#0D2532] text-white' : 'text-[#496A79] hover:bg-[#EDF5FA]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <span className="rounded-xl bg-white/95 border border-[#CFE0EA] px-2.5 py-1 text-[11px] font-bold text-[#007793]">
              {tool === 'pull'
                ? 'Drag shape up!'
                : tool === 'fill'
                  ? 'Tap inside shape'
                  : strokes.length === 0
                    ? 'Draw a swirl!'
                    : tool === 'spring'
                      ? 'Spring draw'
                      : 'Flat draw'}
            </span>
          </div>
        ) : (
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
            <div className="pointer-events-auto inline-flex rounded-xl bg-white/95 border border-[#CFE0EA] p-0.5 shadow-sm">
              {(
                [
                  {label: 'Front', yaw: 0},
                  {label: 'Side', yaw: Math.PI / 2},
                  {label: 'Back', yaw: Math.PI},
                  {label: 'Other', yaw: -Math.PI / 2},
                ] as const
              ).map((v) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => setPlaceYaw(v.yaw)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                    Math.abs(placeYaw - v.yaw) < 0.25
                      ? 'bg-[#0D2532] text-white'
                      : 'text-[#496A79] hover:bg-[#EDF5FA]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="pointer-events-auto inline-flex rounded-xl bg-white/95 border border-[#CFE0EA] p-0.5 shadow-sm">
              <button
                type="button"
                onClick={() => setPlaceDragMode('move')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                  placeDragMode === 'move'
                    ? 'bg-[#0092AD] text-white'
                    : 'text-[#496A79] hover:bg-[#EDF5FA]'
                }`}
              >
                <Move className="w-3 h-3" />
                <span>Move</span>
              </button>
              <button
                type="button"
                onClick={() => setPlaceDragMode('resize')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                  placeDragMode === 'resize'
                    ? 'bg-[#0092AD] text-white'
                    : 'text-[#496A79] hover:bg-[#EDF5FA]'
                }`}
              >
                <Maximize2 className="w-3 h-3" />
                <span>Resize</span>
              </button>
            </div>
          </div>
        )}

        {liveBadge && (
          <div className="absolute bottom-3 right-3 rounded-xl bg-[#0D2532] text-white px-3 py-1.5 text-xs font-extrabold shadow-md pointer-events-none">
            {liveBadge}
          </div>
        )}

        {savedToast && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-xl bg-[#0D6B48] text-white px-3.5 py-1.5 text-xs font-bold shadow-md pointer-events-none whitespace-nowrap">
            {savedToast}
          </div>
        )}
      </div>

      {mode === 'draw' ? (
        <div className="space-y-3 rounded-2xl bg-[#F8FCFE] border border-[#DCE8F0] p-3.5">
          {/* Tools Row */}
          <div className="grid grid-cols-5 gap-1.5">
            {(
              [
                {id: 'spring', label: 'Spring', icon: Sparkles},
                {id: 'pen', label: 'Draw', icon: PenTool},
                {id: 'fill', label: 'Fill', icon: PaintBucket},
                {id: 'pull', label: 'Pull 3D', icon: ArrowUpFromLine},
                {id: 'eraser', label: 'Eraser', icon: Eraser},
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTool(item.id);
                    if (item.id === 'pull') {
                      if (drawCam === 'top') setDrawCam('tilt');
                    } else if (drawCam === 'orbit') {
                      setDrawCam('top');
                    }
                  }}
                  className={`min-h-[44px] rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] font-extrabold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#0092AD] border-[#0092AD] text-white'
                      : 'bg-white border-[#DCE8F0] text-[#355A6B] hover:border-[#8DCDE5]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Colors Row */}
          <div className="flex flex-wrap items-center gap-2">
            {SWATCH_COLORS.map((hex) => {
              const active = color.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Color ${hex}`}
                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                    active ? 'border-[#0D2532] scale-110 shadow-sm' : 'border-[#CFE0EA]'
                  }`}
                  style={{backgroundColor: hex}}
                >
                  {active && (
                    <Check
                      className={`w-3.5 h-3.5 stroke-[3] ${
                        hex === '#FFFFFF' || hex === '#FFB703' ? 'text-[#0D2532]' : 'text-white'
                      }`}
                    />
                  )}
                </button>
              );
            })}
            <label
              title="Custom color"
              className="w-7 h-7 rounded-full border-2 border-[#CFE0EA] overflow-hidden cursor-pointer flex items-center justify-center bg-white"
            >
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-10 h-10 -m-1.5 cursor-pointer"
              />
            </label>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold text-[#355A6B]">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Spring Rise Height</span>
                <span className="text-[#007793]">{springRise.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0"
                max="1.6"
                step="0.05"
                value={springRise}
                onChange={(e) => setSpringRise(Number(e.target.value))}
                className="w-full accent-[#0092AD]"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Brush Thickness</span>
                <span className="text-[#007793]">{Math.round(thickness * 100)}</span>
              </div>
              <input
                type="range"
                min="0.025"
                max="0.12"
                step="0.005"
                value={thickness}
                onChange={(e) => setThickness(Number(e.target.value))}
                className="w-full accent-[#0092AD]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={strokes.length === 0}
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl bg-white border border-[#CFE0EA] text-xs font-bold text-[#355A6B] disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                disabled={strokes.length === 0}
                onClick={() => setStrokes([])}
                className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl bg-white border border-[#CFE0EA] text-xs font-bold text-[#B42318] disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = !noOutline;
                  setNoOutline(next);
                  setStrokes((prev) => prev.map((s) => ({...s, ...(next ? {noOutline: true} : {noOutline: undefined})})));
                }}
                className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  noOutline
                    ? 'bg-[#FFF3E0] border-[#E08A2E] text-[#8A4600]'
                    : 'bg-white border-[#CFE0EA] text-[#355A6B]'
                }`}
              >
                <span>{noOutline ? 'Outline: OFF' : 'Outline: ON'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSnapToSurface((v) => !v)}
                className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  snapToSurface
                    ? 'bg-[#E6F8F0] border-[#118C5F] text-[#0D6B48]'
                    : 'bg-white border-[#CFE0EA] text-[#5C7A89]'
                }`}
              >
                <span>{snapToSurface ? 'On Surface: ON' : 'On Surface: OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawCam((c) => (c === 'tilt' ? 'top' : 'tilt'))}
                className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl bg-[#E3F6FA] border border-[#9AD2EA] text-xs font-bold text-[#006F85] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{drawCam === 'tilt' ? 'Back to Top' : 'Peek 3D'}</span>
              </button>
            </div>
          </div>
          <p className="text-[11px] text-[#5C7A89]">
            Tip: Make a cylinder with <strong>Fill</strong> + <strong>Pull 3D</strong>, then pick <strong>Draw</strong> with <strong>On Surface: ON</strong> to paint on it. Toggle <strong>Outline: OFF</strong> for a clean smooth look without black borders!
          </p>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl bg-[#F8FCFE] border border-[#DCE8F0] p-3.5">
          {/* Quick Spot Snap Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {quickPresets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setOffset(p.off)}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-[#CFE0EA] hover:border-[#0092AD] text-[11px] font-bold text-[#355A6B] cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold text-[#355A6B]">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Front / Back</span>
                <span className="text-[#007793]">{offset[2].toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="-1.3"
                max="1.3"
                step="0.04"
                value={offset[2]}
                onChange={(e) => setOffset(([x, y]) => [x, y, Number(e.target.value)])}
                className="w-full accent-[#0092AD]"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Size</span>
                <span className="text-[#007793]">{Math.round(scale * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.25"
                max="2.4"
                step="0.05"
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full accent-[#0092AD]"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Tilt</span>
                <span className="text-[#007793]">{Math.round((rotation[2] * 180) / Math.PI)}°</span>
              </div>
              <input
                type="range"
                min="-1.57"
                max="1.57"
                step="0.05"
                value={rotation[2]}
                onChange={(e) => setRotation(([rx, ry]) => [rx, ry, Number(e.target.value)])}
                className="w-full accent-[#0092AD]"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs font-bold text-[#355A6B]">
            <div className="flex justify-between">
              <span>Forward / Back Tilt</span>
              <span className="text-[#007793]">{Math.round((rotation[0] * 180) / Math.PI)}°</span>
            </div>
            <input
              type="range"
              min="-1.57"
              max="1.57"
              step="0.05"
              value={rotation[0]}
              onChange={(e) => setRotation(([, ry, rz]) => [Number(e.target.value), ry, rz])}
              className="w-full accent-[#0092AD]"
            />
          </label>
          <p className="text-[11px] text-[#5C7A89]">
            Tip: Switch between <strong>Move</strong> and <strong>Resize</strong> right on the preview—or pinch / scroll wheel anytime to resize!
          </p>
        </div>
      )}

      {/* Save Row */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          placeholder="Name your creation..."
          className="flex-1 min-w-[140px] min-h-[42px] px-3 rounded-xl bg-white border-2 border-[#CFE0EA] text-sm font-bold text-[#0D2532] focus:outline-none focus:border-[#0092AD]"
        />
        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={() => handleSave(true)}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#118C5F] hover:bg-[#0E744F] disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Save &amp; Wear</span>
        </button>
      </div>

      {/* Saved Custom Accessories Gallery */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-sm font-extrabold text-[#0D2532]">
            Your 3D Creations ({customAccessories.length})
          </h4>
          <div className="flex items-center gap-1.5">
            {equippedCustomAccessoryId && (
              <button
                type="button"
                onClick={() => onEquipAccessory(null)}
                className="px-2.5 py-1 rounded-lg bg-[#EDF5FA] hover:bg-[#DCEEF8] text-[11px] font-bold text-[#355A6B] cursor-pointer"
              >
                Take Off
              </button>
            )}
            <button
              type="button"
              onClick={handleNewBlank}
              className="px-2.5 py-1 rounded-lg bg-[#E3F6FA] hover:bg-[#CBEBF5] text-[11px] font-bold text-[#006F85] cursor-pointer"
            >
              + New
            </button>
          </div>
        </div>

        {customAccessories.length === 0 ? (
          <p className="rounded-2xl bg-[#F6FAFD] border border-[#DCE8F0] px-3.5 py-3 text-xs text-[#5C7A89]">
            No custom accessories yet! Draw a swirl, halo, horns, glasses, or anything you imagine above and click Save &amp; Wear.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {customAccessories.map((acc) => {
              const wearing = equippedCustomAccessoryId === acc.id;
              return (
                <div
                  key={acc.id}
                  className={`rounded-2xl border-2 p-2.5 flex items-center justify-between gap-2 ${
                    wearing ? 'bg-[#E6F8F0] border-[#118C5F]' : 'bg-white border-[#DCE8F0]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                        style={{backgroundColor: acc.strokes[0]?.color || '#FF5D8F'}}
                      />
                      <span className="text-xs font-extrabold text-[#0D2532] truncate">
                        {acc.name}
                      </span>
                    </div>
                    <div className="text-[10px] font-semibold text-[#5C7A89]">
                      {acc.strokes.length} stroke{acc.strokes.length === 1 ? '' : 's'}
                      {wearing ? ' · Wearing' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEquipAccessory(wearing ? null : acc.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        wearing
                          ? 'bg-[#118C5F] text-white'
                          : 'bg-[#0092AD] hover:bg-[#00778E] text-white'
                      }`}
                    >
                      {wearing ? 'Off' : 'Wear'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditExisting(acc)}
                      className="px-2 py-1.5 rounded-lg bg-[#EDF5FA] hover:bg-[#DCEEF8] text-[11px] font-bold text-[#355A6B] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAccessory(acc.id)}
                      aria-label={`Delete ${acc.name}`}
                      className="p-1.5 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B42318] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
