import * as THREE from 'three';
import type {Expression} from '../types';

export interface SmileyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  leftHandPivot: THREE.Group;
  rightHandPivot: THREE.Group;
  weaponSocket: THREE.Group;
  hatMount: THREE.Group;
  faceMount: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  mouthOpen: THREE.Mesh;
  smile: THREE.Mesh;
  setColor: (hex: string) => void;
  setHat: (hatId: string) => void;
  updateFace: (opts: {
    expression: Expression;
    elapsed: number;
    speaking: boolean;
    blinkPhase?: number;
  }) => void;
}

/** Crisp 3D cartoon hats matching every item in HAT_CATALOG */
export function buildCartoonHat(hatId: string): THREE.Group {
  const g = new THREE.Group();

  if (hatId === 'party') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.88, 24),
      new THREE.MeshStandardMaterial({color: '#FF5D8F', roughness: 0.42}),
    );
    cone.position.y = 0.42;
    cone.castShadow = true;
    const stripeMat = new THREE.MeshStandardMaterial({color: '#FFD166', roughness: 0.35});
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.055, 10, 24), stripeMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.03;
    const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 20), stripeMat);
    midBand.rotation.x = Math.PI / 2;
    midBand.position.y = 0.4;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), stripeMat);
    pom.position.y = 0.88;
    g.add(cone, band, midBand, pom);
    g.rotation.z = -0.14;
    g.position.set(0.06, -0.02, 0.02);
  } else if (hatId === 'chef') {
    // Classic puffy white cartoon chef toque!
    const whiteMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.55,
      metalness: 0.02,
    });
    const trimMat = new THREE.MeshStandardMaterial({color: '#E7EEF4', roughness: 0.62});
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.46, 0.28, 24), whiteMat);
    band.position.y = 0.11;
    band.castShadow = true;
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.032, 8, 24), trimMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.0;
    g.add(band, ribbon);

    // Puffy scalloped top lobes
    const puffs: Array<[number, number, number, number]> = [
      [0, 0.44, 0, 0.36],
      [0.29, 0.4, 0.16, 0.27],
      [-0.29, 0.4, 0.16, 0.27],
      [0.26, 0.39, -0.2, 0.26],
      [-0.26, 0.39, -0.2, 0.26],
      [0, 0.42, 0.3, 0.26],
      [0, 0.42, -0.28, 0.25],
    ];
    for (const [px, py, pz, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), whiteMat);
      puff.position.set(px, py, pz);
      puff.castShadow = true;
      g.add(puff);
    }
    g.position.set(0, -0.05, 0);
  } else if (hatId === 'crown') {
    const gold = new THREE.MeshStandardMaterial({
      color: '#FFC933',
      metalness: 0.82,
      roughness: 0.2,
    });
    const ruby = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      roughness: 0.2,
      metalness: 0.15,
    });
    const sapph = new THREE.MeshStandardMaterial({
      color: '#0EA5E9',
      roughness: 0.2,
      metalness: 0.15,
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.41, 0.28, 20), gold);
    band.position.y = 0.12;
    band.castShadow = true;
    g.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 6), gold);
      spike.position.set(Math.cos(a) * 0.4, 0.36, Math.sin(a) * 0.4);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), gold);
      pearl.position.set(Math.cos(a) * 0.4, 0.51, Math.sin(a) * 0.4);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), i % 2 === 0 ? ruby : sapph);
      gem.position.set(Math.cos(a) * 0.44, 0.12, Math.sin(a) * 0.44);
      g.add(spike, pearl, gem);
    }
    g.position.y = -0.03;
  } else if (hatId === 'wizard') {
    const purple = new THREE.MeshStandardMaterial({color: '#6D28D9', roughness: 0.5});
    const gold = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      metalness: 0.65,
      roughness: 0.26,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.8, 0.08, 28), purple);
    brim.position.y = 0.02;
    brim.castShadow = true;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.12, 24), purple);
    cone.position.y = 0.56;
    cone.rotation.z = -0.1;
    cone.castShadow = true;
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.048, 8, 24), gold);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.12;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), gold);
    star.position.set(0.02, 0.48, 0.31);
    g.add(brim, cone, ribbon, star);
    g.position.y = -0.06;
  } else if (hatId === 'cowboy') {
    const leather = new THREE.MeshStandardMaterial({color: '#A05B28', roughness: 0.72});
    const bandMat = new THREE.MeshStandardMaterial({color: '#4A2B15', roughness: 0.6});
    const gold = new THREE.MeshStandardMaterial({color: '#FACC15', metalness: 0.8, roughness: 0.22});
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.86, 0.075, 28), leather);
    brim.scale.set(1.08, 1, 0.94);
    brim.position.y = 0.01;
    brim.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.46, 0.48, 20), leather);
    crown.position.y = 0.27;
    crown.castShadow = true;
    const dent = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 16), leather);
    dent.scale.set(0.75, 1, 1.1);
    dent.position.y = 0.48;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.042, 8, 24), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.1;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), gold);
    buckle.position.set(0, 0.1, 0.46);
    g.add(brim, crown, dent, band, buckle);
    g.position.y = -0.04;
  } else if (hatId === 'halo') {
    const haloMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#F59E0B',
      emissiveIntensity: 0.65,
      metalness: 0.6,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.06, 14, 36), haloMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.36;
    ring.name = 'haloRing';
    g.add(ring);
  } else if (hatId === 'shades') {
    // Sleek glossy sunglasses placed directly over Smiley's eyes (offset down from hatMount!)
    const frameMat = new THREE.MeshStandardMaterial({color: '#111827', roughness: 0.28, metalness: 0.3});
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: '#0EA5E9',
      roughness: 0.1,
      metalness: 0.55,
      clearcoat: 1.0,
    });
    const sunglasses = new THREE.Group();
    for (const s of [-1, 1]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.08), frameMat);
      frame.position.set(s * 0.25, 0, 0);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.095), lensMat);
      lens.position.set(s * 0.25, 0, 0.005);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.55), frameMat);
      arm.position.set(s * 0.48, 0.04, -0.25);
      arm.rotation.y = -s * 0.22;
      sunglasses.add(frame, lens, arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.08), frameMat);
    bridge.position.set(0, 0.04, 0);
    sunglasses.add(bridge);
    // Shift down from hatMount (y=0.68) to eye line (y=0.14, z=0.77)
    sunglasses.position.set(0, -0.52, 0.74);
    g.add(sunglasses);
  }

  return g;
}

export function buildSmileyCharacter(initialColor: string, hatId: string): SmileyRig {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: initialColor || '#0CA4FD',
    roughness: 0.2,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.82, 28),
    new THREE.MeshBasicMaterial({
      color: '#0D1F2D',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Clean sporty sneakers
  const shoeMat = new THREE.MeshStandardMaterial({color: '#FFFFFF', roughness: 0.38});
  const soleMat = new THREE.MeshStandardMaterial({color: '#102A3A', roughness: 0.72});
  const accentMat = new THREE.MeshStandardMaterial({
    color: initialColor || '#0CA4FD',
    roughness: 0.35,
  });
  const makeShoe = (xSign: number) => {
    const leg = new THREE.Group();
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.24, 6, 14), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, 0.17, 0.08);
    shoe.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.055, 0.28), accentMat);
    stripe.position.set(0, 0.15, 0.05);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.56), soleMat);
    sole.position.set(0, 0.04, 0.08);
    leg.add(shoe, stripe, sole);
    leg.position.set(xSign * 0.34, 0, 0);
    return leg;
  };
  const leftFoot = makeShoe(-1);
  const rightFoot = makeShoe(1);
  root.add(leftFoot, rightFoot);

  // Bouncy glossy Smiley sphere
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 1.05;
  root.add(bodyPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.79, 40, 32), bodyMat);
  head.castShadow = true;
  head.receiveShadow = true;
  bodyPivot.add(head);

  // Face mount (+Z)
  const faceMount = new THREE.Group();
  bodyPivot.add(faceMount);

  const inkMat = new THREE.MeshStandardMaterial({color: '#0A1926', roughness: 0.16});
  const glintMat = new THREE.MeshBasicMaterial({color: '#FFFFFF'});

  const makeEye = (xSign: number) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 16), inkMat);
    eye.scale.set(0.88, 1.32, 0.45);
    eye.position.set(xSign * 0.24, 0.14, 0.725);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), glintMat);
    glint.position.set(-0.03, 0.05, 0.09);
    eye.add(glint);
    return eye;
  };
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  faceMount.add(leftEye, rightEye);

  // Soft expressive eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.026, 0.13, 4, 8);
  const leftBrow = new THREE.Mesh(browGeo, inkMat);
  leftBrow.rotation.z = Math.PI / 2;
  leftBrow.position.set(-0.24, 0.34, 0.71);
  const rightBrow = new THREE.Mesh(browGeo, inkMat);
  rightBrow.rotation.z = Math.PI / 2;
  rightBrow.position.set(0.24, 0.34, 0.71);
  faceMount.add(leftBrow, rightBrow);

  // Rosy cheeks
  for (const s of [-1, 1]) {
    const blush = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 18),
      new THREE.MeshBasicMaterial({
        color: '#FF7FA8',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    blush.position.set(s * 0.44, -0.05, 0.665);
    blush.rotation.y = s * 0.56;
    faceMount.add(blush);
  }

  // Wide friendly curved smile
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, -0.06, 0.69),
    new THREE.Vector3(-0.15, -0.25, 0.76),
    new THREE.Vector3(0.0, -0.3, 0.775),
    new THREE.Vector3(0.15, -0.25, 0.76),
    new THREE.Vector3(0.32, -0.06, 0.69),
  ]);
  const smile = new THREE.Mesh(
    new THREE.TubeGeometry(smileCurve, 24, 0.044, 12, false),
    inkMat,
  );
  faceMount.add(smile);

  // Animated talking/shocked mouth (shown when speaking or shocked/excited)
  const mouthOpen = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 12),
    new THREE.MeshStandardMaterial({color: '#2B0E18', roughness: 0.4}),
  );
  mouthOpen.scale.set(1.2, 0.72, 0.35);
  mouthOpen.position.set(0, -0.19, 0.755);
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 10),
    new THREE.MeshBasicMaterial({color: '#FF6B8B'}),
  );
  tongue.scale.set(1.2, 0.65, 0.6);
  tongue.position.set(0, -0.05, 0.06);
  mouthOpen.add(tongue);
  mouthOpen.visible = false;
  faceMount.add(mouthOpen);

  // Smooth rounded white cartoon hands with cute thumb silhouette
  const handMat = new THREE.MeshStandardMaterial({color: '#FFFFFF', roughness: 0.32});
  const makeHand = (xSign: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xSign * 0.98, -0.04, 0.2);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 16), handMat);
    palm.castShadow = true;
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), handMat);
    thumb.position.set(-xSign * 0.12, 0.09, 0.09);
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.032, 8, 16),
      accentMat,
    );
    cuff.position.set(0, 0, -0.13);
    pivot.add(palm, thumb, cuff);
    return pivot;
  };
  const leftHandPivot = makeHand(-1);
  const rightHandPivot = makeHand(1);
  bodyPivot.add(leftHandPivot, rightHandPivot);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0.04, 0.05, 0.16);
  rightHandPivot.add(weaponSocket);

  // Hat mount seated snugly on top of head
  const hatMount = new THREE.Group();
  hatMount.position.y = 0.68;
  bodyPivot.add(hatMount);
  let hatMesh = buildCartoonHat(hatId);
  hatMount.add(hatMesh);

  const setColor = (hex: string) => {
    const safe = hex || '#0CA4FD';
    bodyMat.color.set(safe);
    accentMat.color.set(safe);
  };

  const setHat = (nextHat: string) => {
    hatMount.remove(hatMesh);
    hatMesh = buildCartoonHat(nextHat);
    hatMount.add(hatMesh);
  };

  const updateFace = ({
    expression,
    elapsed,
    speaking,
  }: {
    expression: Expression;
    elapsed: number;
    speaking: boolean;
  }) => {
    // Gentle periodic blink
    const blinkCycle = elapsed % 4.3;
    const blinkScale =
      blinkCycle > 4.06 && blinkCycle < 4.24 ? 0.14 : 1.0;

    let browTilt = 0;
    let browY = 0.34;
    let smileRotX = 0;
    let smileScaleY = 1;
    let showOpenMouth = false;

    if (expression === 'excited') {
      browY = 0.39;
      browTilt = -0.1;
      smileScaleY = 1.25;
      showOpenMouth = speaking || Math.sin(elapsed * 4) > 0.45;
    } else if (expression === 'shocked') {
      browY = 0.42;
      showOpenMouth = true;
      mouthOpen.scale.set(0.95, 1.25, 0.38);
    } else if (expression === 'sad') {
      browTilt = -0.35;
      browY = 0.31;
      smileRotX = Math.PI;
    } else if (expression === 'mad') {
      browTilt = 0.42;
      browY = 0.28;
      smileRotX = Math.PI * 0.88;
      smileScaleY = 0.65;
    } else if (expression === 'sigh') {
      browTilt = -0.18;
      browY = 0.3;
      smileScaleY = 0.45;
    }

    leftEye.scale.set(0.88, 1.32 * blinkScale, 0.45);
    rightEye.scale.set(0.88, 1.32 * blinkScale, 0.45);
    leftBrow.position.y = browY;
    rightBrow.position.y = browY;
    leftBrow.rotation.z = Math.PI / 2 - browTilt;
    rightBrow.rotation.z = Math.PI / 2 + browTilt;

    if (speaking && expression !== 'shocked') {
      const talkAmt = 0.42 + Math.abs(Math.sin(elapsed * 16)) * 0.68;
      showOpenMouth = true;
      mouthOpen.scale.set(1.12, talkAmt, 0.36);
    } else if (expression !== 'shocked') {
      mouthOpen.scale.set(1.12, 0.72, 0.35);
    }

    mouthOpen.visible = showOpenMouth;
    smile.visible = !showOpenMouth || expression === 'happy' || expression === 'excited';
    smile.rotation.x = smileRotX;
    smile.scale.y = smileScaleY;

    const halo = hatMount.getObjectByName('haloRing');
    if (halo) {
      halo.position.y = 0.36 + Math.sin(elapsed * 3.2) * 0.05;
    }
  };

  return {
    root,
    bodyPivot,
    leftFoot,
    rightFoot,
    leftHandPivot,
    rightHandPivot,
    weaponSocket,
    hatMount,
    faceMount,
    leftBrow,
    rightBrow,
    leftEye,
    rightEye,
    mouthOpen,
    smile,
    setColor,
    setHat,
    updateFace,
  };
}
