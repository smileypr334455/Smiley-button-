import * as THREE from 'three';
import type {CustomAccessory, CustomAccessoryStroke} from '../types';

const OUTLINE_COLOR = '#0D1F2D';

let sharedToonGrad: THREE.DataTexture | null = null;
function getToonGrad(): THREE.DataTexture {
  if (sharedToonGrad) return sharedToonGrad;
  const data = new Uint8Array([
    148, 148, 148, 255,
    198, 198, 198, 255,
    240, 240, 240, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonGrad = tex;
  return tex;
}

/**
 * Turn a 2D top-down stroke `[x, z]` into 3D points `[x, y, z]`.
 * When `springRise > 0`, drawing a swirl/loop/line rises upward smoothly into 3D space like a spring!
 */
export function liftStrokeTo3D(
  planePoints: Array<[number, number]>,
  springRise: number,
  autoSwirlBoost = true,
): Array<[number, number, number]> {
  if (planePoints.length === 0) return [];
  if (planePoints.length === 1) {
    return [[planePoints[0][0], 0.04, planePoints[0][1]]];
  }

  // Measure cumulative path length & total winding angle so swirls automatically coil upward gracefully!
  const cumLen: number[] = [0];
  let totalLen = 0;
  let totalTurn = 0;
  for (let i = 1; i < planePoints.length; i++) {
    const dx = planePoints[i][0] - planePoints[i - 1][0];
    const dz = planePoints[i][1] - planePoints[i - 1][1];
    totalLen += Math.hypot(dx, dz);
    cumLen.push(totalLen);
    if (i >= 2) {
      const pdx = planePoints[i - 1][0] - planePoints[i - 2][0];
      const pdz = planePoints[i - 1][1] - planePoints[i - 2][1];
      const cross = pdx * dz - pdz * dx;
      const dot = pdx * dx + pdz * dz;
      totalTurn += Math.abs(Math.atan2(cross, dot));
    }
  }

  // Detect curly/swirly strokes (> ~210° cumulative turn) so even gentle rise feels distinctly spring-like
  const isSwirl = autoSwirlBoost && totalTurn > Math.PI * 1.15;
  const effectiveRise = springRise <= 0.001 ? 0 : isSwirl ? Math.max(springRise, 0.55) : springRise;

  return planePoints.map(([x, z], idx) => {
    const t = totalLen > 0.0001 ? cumLen[idx] / totalLen : idx / Math.max(1, planePoints.length - 1);
    const y = 0.04 + effectiveRise * t;
    return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, Math.round(z * 1000) / 1000];
  });
}

function signedPolygonAreaXZ(poly: Array<[number, number]>): number {
  let area2 = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    area2 += x1 * z2 - x2 * z1;
  }
  return area2 * 0.5;
}

/** Dedupe near-identical consecutive points & drop closing duplicate so ExtrudeGeometry triangulates cleanly. */
function cleanPolygonXZ(points: Array<[number, number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const p of points) {
    if (!Array.isArray(p) || p.length < 3) continue;
    const x = p[0];
    const z = p[2];
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(x - prev[0], z - prev[1]) >= 0.022) {
      out.push([x, z]);
    }
  }
  // Remove trailing point(s) nearly identical to the starting point
  while (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.028) {
    out.pop();
  }
  return out;
}

/** Andrew's monotone chain convex hull fallback if a hand-drawn loop self-intersects badly. */
function convexHullXZ(pts: Array<[number, number]>): Array<[number, number]> {
  if (pts.length <= 3) return pts;
  const sorted = [...pts].sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** Returns true if a stroke forms a fillable 2D region on the XZ work plane (even with a small hand-drawn gap). */
export function isStrokeFillable(stroke: CustomAccessoryStroke): boolean {
  if (stroke.filled) return true;
  const poly = cleanPolygonXZ(stroke.points);
  if (poly.length < 4) return false;
  const area = Math.abs(signedPolygonAreaXZ(poly));
  if (area < 0.012) return false;
  const first = poly[0];
  const last = poly[poly.length - 1];
  const gap = Math.hypot(first[0] - last[0], first[1] - last[1]);
  if (gap < 1.05) return true;

  // Also check total angular sweep around the polygon centroid (handles slightly open circles/hearts/C-loops!)
  const cx = poly.reduce((acc, p) => acc + p[0], 0) / poly.length;
  const cz = poly.reduce((acc, p) => acc + p[1], 0) / poly.length;
  let sweep = 0;
  for (let i = 1; i < poly.length; i++) {
    const a1 = Math.atan2(poly[i - 1][1] - cz, poly[i - 1][0] - cx);
    const a2 = Math.atan2(poly[i][1] - cz, poly[i][0] - cx);
    let d = a2 - a1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    sweep += d;
  }
  return Math.abs(sweep) >= Math.PI * 1.25;
}

export function getStrokeAreaXZ(stroke: CustomAccessoryStroke): number {
  const poly = cleanPolygonXZ(stroke.points);
  if (poly.length < 3) return 0;
  return Math.abs(signedPolygonAreaXZ(poly));
}

/** Standard ray-casting point-in-polygon test on the XZ work plane. */
export function isPointInStrokeXZ(stroke: CustomAccessoryStroke, x: number, z: number): boolean {
  const poly = cleanPolygonXZ(stroke.points);
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Distance from point `(x, z)` to closest segment of a stroke on the XZ work plane. */
function distanceToStrokeXZ(stroke: CustomAccessoryStroke, x: number, z: number): number {
  const pts = stroke.points;
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const ax = pts[i][0];
    const az = pts[i][2];
    if (i === pts.length - 1) {
      best = Math.min(best, Math.hypot(x - ax, z - az));
      break;
    }
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][2];
    const vx = bx - ax;
    const vz = bz - az;
    const len2 = vx * vx + vz * vz;
    const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / len2)) : 0;
    const px = ax + t * vx;
    const pz = az + t * vz;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

/**
 * Find the best stroke matching a click/tap at `(x, z)` on the top-down work plane.
 * Prefers the smallest/innermost fillable polygon enclosing the tap so clicking inside a circle ALWAYS works!
 * Falls back to nearest stroke within `maxEdgeDist`.
 */
export function findStrokeAtPlanePoint(
  strokes: CustomAccessoryStroke[],
  x: number,
  z: number,
  maxEdgeDist = 0.24,
): string | null {
  // 1) Innermost enclosing fillable shape
  let bestEnclosingId: string | null = null;
  let bestArea = Infinity;
  for (const s of strokes) {
    if (!isStrokeFillable(s)) continue;
    if (isPointInStrokeXZ(s, x, z)) {
      const area = getStrokeAreaXZ(s);
      if (area < bestArea) {
        bestArea = area;
        bestEnclosingId = s.id;
      }
    }
  }
  if (bestEnclosingId) return bestEnclosingId;

  // 2) Nearest stroke edge (search topmost/newest first on ties)
  let bestNearId: string | null = null;
  let bestDist = maxEdgeDist;
  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    const d = distanceToStrokeXZ(s, x, z);
    const tol = Math.max(maxEdgeDist, (s.thickness || 0.055) * 2.5);
    if (d < tol && d < bestDist) {
      bestDist = d;
      bestNearId = s.id;
    }
  }
  return bestNearId;
}

function addStrokeOutline(mesh: THREE.Mesh, thickness = 1.12): void {
  const hull = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({color: OUTLINE_COLOR, side: THREE.BackSide}),
  );
  hull.scale.setScalar(thickness);
  hull.userData.isOutline = true;
  mesh.add(hull);
}

function buildExtrudedFillMesh(
  polyRaw: Array<[number, number]>,
  stroke: CustomAccessoryStroke,
  minY: number,
  r: number,
  grad: THREE.DataTexture,
  hideOutline = false,
): THREE.Mesh | null {
  // Make sure polygon winding is positive (CCW in (x, -z) space => CW in (x, z) space)
  const buildFromPoly = (poly: Array<[number, number]>): THREE.ExtrudeGeometry | null => {
    if (poly.length < 3) return null;
    const shape = new THREE.Shape();
    // Shape XY uses (x, -z) so after rotateX(-PI/2) it lands on (x, +extrudeY, z)
    shape.moveTo(poly[0][0], -poly[0][1]);
    for (let i = 1; i < poly.length; i++) {
      shape.lineTo(poly[i][0], -poly[i][1]);
    }
    shape.closePath();

    const customHeight = typeof stroke.extrudeHeight === 'number' ? stroke.extrudeHeight : 0;
    const depth = Math.max(0.05, customHeight > 0 ? customHeight : Math.max(0.06, r * 1.45));
    const isTall = depth > 0.14;
    const bevelSize = Math.min(r * (isTall ? 0.22 : 0.16), 0.025);
    const bevelThick = Math.min(depth * 0.15, bevelSize);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevelThick,
      bevelSize,
      bevelSegments: 2,
      curveSegments: 16,
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  };

  let extrudeGeo: THREE.ExtrudeGeometry | null = null;
  try {
    // Flip winding if needed for consistent outward normals
    const oriented = signedPolygonAreaXZ(polyRaw) > 0 ? [...polyRaw].reverse() : polyRaw;
    extrudeGeo = buildFromPoly(oriented);
    if (extrudeGeo) {
      const posAttr = extrudeGeo.getAttribute('position');
      if (!posAttr || posAttr.count < 3) {
        extrudeGeo.dispose();
        extrudeGeo = null;
      }
    }
  } catch {
    extrudeGeo = null;
  }

  // Fallback to convex hull if a squiggly hand-drawn loop self-intersected
  if (!extrudeGeo) {
    try {
      const hull = convexHullXZ(polyRaw);
      const oriented = signedPolygonAreaXZ(hull) > 0 ? [...hull].reverse() : hull;
      extrudeGeo = buildFromPoly(oriented);
    } catch {
      extrudeGeo = null;
    }
  }
  if (!extrudeGeo) return null;

  const fillColorHex = stroke.fillColor || stroke.color || '#FFD166';
  const fillMat = new THREE.MeshToonMaterial({
    color: fillColorHex,
    gradientMap: grad,
    side: THREE.DoubleSide,
  });

  const fillMesh = new THREE.Mesh(extrudeGeo, fillMat);
  const customHeight = typeof stroke.extrudeHeight === 'number' ? stroke.extrudeHeight : 0;
  fillMesh.position.y = customHeight > 0.14 ? Math.max(0.015, minY - 0.01) : Math.max(0.012, minY - r * 0.45);
  fillMesh.castShadow = true;
  fillMesh.receiveShadow = true;
  fillMesh.userData.strokeId = stroke.id;
  fillMesh.userData.isFill = true;

  // Add crisp cartoon crease outline on extruded 3D cylinders/prisms unless outline mode is turned off!
  if (customHeight > 0.12 && !hideOutline && !stroke.noOutline) {
    const edges = new THREE.EdgesGeometry(extrudeGeo, 32);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({color: OUTLINE_COLOR, transparent: true, opacity: 0.72}),
    );
    line.userData.isOutline = true;
    fillMesh.add(line);
  }

  return fillMesh;
}

/** Build a smooth 3D mesh for a single drawn stroke (optional cartoon black outline + bucket fill / extrusion). */
export function buildStrokeMesh(
  stroke: CustomAccessoryStroke,
  grad = getToonGrad(),
  forceNoOutline = false,
): THREE.Group {
  const hideOutline = Boolean(forceNoOutline || stroke.noOutline);
  const group = new THREE.Group();
  group.userData.strokeId = stroke.id;

  const pts = stroke.points.filter((p) => Array.isArray(p) && p.length >= 3);
  if (pts.length === 0) return group;

  const r = Math.max(0.018, Math.min(0.14, stroke.thickness || 0.055));
  const mat = new THREE.MeshToonMaterial({color: stroke.color || '#FF5D8F', gradientMap: grad});

  // Deduplicate ultra-close points so CatmullRomCurve3 never creates degenerate tangents
  const vectors: THREE.Vector3[] = [];
  for (const [x, y, z] of pts) {
    const v = new THREE.Vector3(x, y, z);
    if (vectors.length === 0 || vectors[vectors.length - 1].distanceTo(v) > 0.018) {
      vectors.push(v);
    }
  }

  if (vectors.length === 1) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(r * 1.1, 14, 12), mat);
    dot.position.copy(vectors[0]);
    dot.castShadow = true;
    dot.userData.strokeId = stroke.id;
    if (!hideOutline) addStrokeOutline(dot, 1.14);
    group.add(dot);
    return group;
  }

  const minY = vectors.reduce((acc, v) => Math.min(acc, v.y), Infinity);
  const extrudeH = typeof stroke.extrudeHeight === 'number' ? stroke.extrudeHeight : 0;
  const shouldFill = Boolean(stroke.filled) || extrudeH > 0.08;
  const endpointGap = Math.hypot(
    vectors[0].x - vectors[vectors.length - 1].x,
    vectors[0].z - vectors[vectors.length - 1].z,
  );
  const isClosedLoop =
    vectors.length >= 4 && endpointGap < (shouldFill ? 1.05 : 0.35);

  const curve = new THREE.CatmullRomCurve3(vectors, shouldFill && isClosedLoop, 'centripetal', 0.5);
  const segs = Math.min(180, Math.max(16, vectors.length * 5));
  const tubeGeo = new THREE.TubeGeometry(curve, segs, r, 10, shouldFill && isClosedLoop);
  const tube = new THREE.Mesh(tubeGeo, mat);
  tube.castShadow = true;
  tube.receiveShadow = true;
  tube.userData.strokeId = stroke.id;
  if (!hideOutline) addStrokeOutline(tube, 1.075);
  group.add(tube);

  // Smooth rounded start & end spheres for open strokes
  if (!(shouldFill && isClosedLoop)) {
    const capGeo = new THREE.SphereGeometry(r * 0.99, 10, 8);
    const startCap = new THREE.Mesh(capGeo, mat);
    startCap.position.copy(vectors[0]);
    startCap.userData.strokeId = stroke.id;
    const endCap = new THREE.Mesh(capGeo, mat);
    endCap.position.copy(vectors[vectors.length - 1]);
    endCap.userData.strokeId = stroke.id;
    group.add(startCap, endCap);
  }

  // Bucket-filled / Pulled 3D extruded shape (turns ANY closed loop into a flat shape or tall 3D cylinder/prism!)
  if (shouldFill) {
    const poly = cleanPolygonXZ(pts);
    if (poly.length >= 3) {
      const fillMesh = buildExtrudedFillMesh(poly, stroke, minY, r, grad, hideOutline);
      if (fillMesh) {
        group.add(fillMesh);

        // When pulled upward into a tall 3D shape (cylinder/prism/etc.), also add a matching top rim ring!
        if (extrudeH > 0.16 && isClosedLoop) {
          const topVectors = vectors.map((v) => new THREE.Vector3(v.x, minY + extrudeH, v.z));
          const topCurve = new THREE.CatmullRomCurve3(topVectors, true, 'centripetal', 0.5);
          const topGeo = new THREE.TubeGeometry(topCurve, Math.min(140, Math.max(16, topVectors.length * 4)), r * 0.72, 8, true);
          const topRim = new THREE.Mesh(topGeo, mat);
          topRim.castShadow = true;
          topRim.userData.strokeId = stroke.id;
          if (!hideOutline) addStrokeOutline(topRim, 1.08);
          group.add(topRim);
        }
      }
    }
  }

  return group;
}

/** Build the complete 3D accessory group positioned relative to Smiley's body center. */
export function buildCustomAccessoryGroup(
  accessory: Pick<CustomAccessory, 'strokes' | 'offset' | 'rotation' | 'scale' | 'noOutline'>,
  applyTransform = true,
): THREE.Group {
  const root = new THREE.Group();
  const grad = getToonGrad();
  for (const stroke of accessory.strokes) {
    root.add(buildStrokeMesh(stroke, grad, Boolean(accessory.noOutline)));
  }
  if (applyTransform) {
    const [ox, oy, oz] = accessory.offset || [0, 0.85, 0];
    const [rx, ry, rz] = accessory.rotation || [0, 0, 0];
    const sc = typeof accessory.scale === 'number' ? accessory.scale : 1;
    root.position.set(ox, oy, oz);
    root.rotation.set(rx, ry, rz);
    root.scale.setScalar(sc);
  }
  return root;
}

/** Dispose all geometries & unique materials/edges inside a custom accessory group cleanly. */
export function disposeCustomAccessoryGroup(group: THREE.Group): void {
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const line = obj as THREE.LineSegments;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => mats.add(m));
      } else if (mesh.material) {
        mats.add(mesh.material);
      }
    } else if (line.isLineSegments) {
      line.geometry?.dispose();
      if (Array.isArray(line.material)) {
        line.material.forEach((m) => mats.add(m));
      } else if (line.material) {
        mats.add(line.material);
      }
    }
  });
  mats.forEach((m) => m.dispose());
}
