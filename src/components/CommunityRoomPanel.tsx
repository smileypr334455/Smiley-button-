import {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  Check,
  DoorOpen,
  Gamepad2,
  Hand,
  Home,
  MessageCircle,
  Moon,
  Music,
  Send,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityMember,
  CommunityStatus,
  UserProfile,
} from '../types';
import {buildSmileyCharacter, type HandGesture, type SmileyRig} from '../lib/smiley3d';
import {
  WING_SIZE,
  buildCozyWing,
  buildRootBeerMugProp,
  createCozyWingMaterials,
  disposeCozyObject,
  getWingBarSpots,
  getWingInfo,
  getWingSleepSpot,
  makeNameTagSprite,
  makeSpeechBubbleSprite,
} from '../lib/cozyHouse3d';
import {hasProfanity} from '../lib/profanity';
import type {useCommunitySocket} from '../hooks/useCommunitySocket';

interface CommunityRoomPanelProps {
  user: UserProfile;
  buddyName: string;
  buddyColor: string;
  community: ReturnType<typeof useCommunitySocket>;
  onOpenCoopPlay: () => void;
}

interface SmileyEntity {
  userId: string;
  rig: SmileyRig;
  nameSprite: THREE.Sprite;
  bubbleSprite: THREE.Sprite | null;
  mugProp: THREE.Group | null;
  bubbleKey: string;
  color: string;
  accId: string | null;
  targetX: number;
  targetZ: number;
  curX: number;
  curZ: number;
  yaw: number;
  status: CommunityStatus;
  lastSpokeAt: number;
}

export function CommunityRoomPanel({
  user,
  buddyName,
  buddyColor,
  community,
  onOpenCoopPlay,
}: CommunityRoomPanelProps) {
  const [draft, setDraft] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'chat' | 'friends' | 'wings'>('chat');
  const [talkSentNotice, setTalkSentNotice] = useState<string | null>(null);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const membersRef = useRef<CommunityMember[]>(community.members);
  const friendsSetRef = useRef<Set<string>>(new Set());
  const selfUserIdRef = useRef(user.id);
  const moveSelfRef = useRef(community.moveSelf);
  const totalWingsRef = useRef(community.totalWings);

  membersRef.current = community.members;
  selfUserIdRef.current = user.id;
  moveSelfRef.current = community.moveSelf;
  totalWingsRef.current = community.totalWings;
  const friendIds = useMemo(() => new Set(community.friends.map((f) => f.userId)), [community.friends]);
  friendsSetRef.current = friendIds;

  const selfMember = useMemo(
    () => community.members.find((m) => m.userId === user.id) || null,
    [community.members, user.id],
  );
  const currentWingIndex = selfMember?.wingIndex ?? 0;
  const currentWingInfo = useMemo(() => getWingInfo(currentWingIndex), [currentWingIndex]);

  const wingMembers = useMemo(
    () => community.members.filter((m) => m.wingIndex === currentWingIndex),
    [community.members, currentWingIndex],
  );

  // Quiet local-wing chat! Keeps conversations cozy even when thousands join!
  const wingMessages = useMemo(
    () => community.messages.filter((m) => m.wingIndex === currentWingIndex).slice(-50),
    [community.messages, currentWingIndex],
  );

  const selectedMember = useMemo(
    () => community.members.find((m) => m.userId === selectedUserId) || null,
    [community.members, selectedUserId],
  );

  const syncWorldRef = useRef<() => void>(() => {});
  useEffect(() => {
    syncWorldRef.current();
  }, [community.members, community.totalWings, friendIds, currentWingIndex]);

  // Autonomous Root Beer Bar hangouts: Smileys decide randomly on their own (never user-controlled!)
  const setStatusRef = useRef(community.setStatus);
  setStatusRef.current = community.setStatus;
  useEffect(() => {
    if (!community.joined) return;
    let leaveTimer: number | null = null;
    const LINES = [
      'Mmm, cold frothy root beer!',
      'Cheers! Best root beer in the house!',
      'Ooh, extra foam on mine please!',
      'Root beer break time!',
    ];
    const scheduleNext = () => {
      const waitMs = 20000 + Math.random() * 18000;
      return window.setTimeout(() => {
        const selfM = membersRef.current.find((m) => m.userId === selfUserIdRef.current);
        if (selfM && selfM.status !== 'sleepy' && selfM.status !== 'rootbeer') {
          if (Math.random() < 0.52) {
            const othersAtBar = membersRef.current.filter(
              (m) => m.userId !== selfM.userId && m.wingIndex === selfM.wingIndex && m.status === 'rootbeer',
            );
            const seat = othersAtBar.length % 2;
            const bubble =
              othersAtBar.length > 0
                ? `Cheers ${othersAtBar[0].buddyName}!`
                : LINES[Math.floor(Math.random() * LINES.length)];
            setStatusRef.current('rootbeer', {seat, bubble});
            leaveTimer = window.setTimeout(() => {
              const cur = membersRef.current.find((m) => m.userId === selfUserIdRef.current);
              if (cur?.status === 'rootbeer') {
                setStatusRef.current('chatting');
              }
            }, 9500);
          }
        }
        timerId = scheduleNext();
      }, waitMs);
    };
    let timerId = scheduleNext();
    return () => {
      window.clearTimeout(timerId);
      if (leaveTimer !== null) window.clearTimeout(leaveTimer);
    };
  }, [community.joined]);

  // Autonomous random Smiley-to-Smiley conversations with real neighbors in the same wing!
  const triggerSmileyTalkRef = useRef(community.triggerSmileyTalk);
  triggerSmileyTalkRef.current = community.triggerSmileyTalk;
  useEffect(() => {
    if (!community.joined) return;
    const scheduleNextTalk = () => {
      const waitMs = 24000 + Math.random() * 20000;
      return window.setTimeout(() => {
        const selfM = membersRef.current.find((m) => m.userId === selfUserIdRef.current);
        if (selfM && selfM.status !== 'sleepy') {
          const neighbors = membersRef.current.filter(
            (m) => m.userId !== selfM.userId && m.wingIndex === selfM.wingIndex && m.status !== 'sleepy',
          );
          if (neighbors.length > 0 && Math.random() < 0.65) {
            const onlineNeighbors = neighbors.filter((m) => m.online);
            const pool = onlineNeighbors.length > 0 ? onlineNeighbors : neighbors;
            const target = pool[Math.floor(Math.random() * pool.length)];
            triggerSmileyTalkRef.current(target.userId);
          }
        }
        talkTimerId = scheduleNextTalk();
      }, waitMs);
    };
    let talkTimerId = scheduleNextTalk();
    return () => {
      window.clearTimeout(talkTimerId);
    };
  }, [community.joined]);

  // Surface server moderation blocks briefly in the cozy room overlay
  const clearModRef = useRef(community.clearModerationNotice);
  clearModRef.current = community.clearModerationNotice;
  useEffect(() => {
    if (!community.moderationNotice) return;
    setTalkSentNotice(community.moderationNotice);
    const t = window.setTimeout(() => {
      setTalkSentNotice(null);
      clearModRef.current();
    }, 3000);
    return () => window.clearTimeout(t);
  }, [community.moderationNotice]);

  // Mount Three.js Expanding Cozy Living Room House
  useEffect(() => {
    const container = canvasWrapRef.current;
    if (!container) return;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EAE0D3');
    scene.fog = new THREE.Fog('#EAE0D3', 28, 60);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 90);
    camera.position.set(0, 7.2, 11.2);
    camera.lookAt(0, 1.0, -0.4);

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    // Warm golden-hour cozy living room lighting
    const hemi = new THREE.HemisphereLight('#FFF8EC', '#8B684B', 1.15);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#FFE4BA', 1.55);
    sun.position.set(8.5, 13, 10.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 36;
    sun.shadow.bias = -0.0008;
    const d = 12.5;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);
    const fillLight = new THREE.DirectionalLight('#D8E8F5', 0.48);
    fillLight.position.set(-9, 6, -4);
    scene.add(fillLight);

    const wingMats = createCozyWingMaterials();
    const wingsGroup = new THREE.Group();
    scene.add(wingsGroup);
    const entitiesGroup = new THREE.Group();
    scene.add(entitiesGroup);

    let builtWingsKey = '';
    const entities = new Map<string, SmileyEntity>();

    const rebuildNearbyWings = (focusWing: number) => {
      const total = Math.max(1, totalWingsRef.current);
      const gridSet = new Set<string>();
      for (let i = 0; i < total; i++) {
        const info = getWingInfo(i);
        gridSet.add(`${info.gx},${info.gz}`);
      }
      // Show focus wing + any adjacent/nearby wings (prevents huge draw call blowup even at 1,000+ users!)
      const focusInfo = getWingInfo(focusWing);
      const nearbyIndices: number[] = [];
      for (let i = 0; i < total; i++) {
        const info = getWingInfo(i);
        if (Math.abs(info.gx - focusInfo.gx) <= 1 && Math.abs(info.gz - focusInfo.gz) <= 1) {
          nearbyIndices.push(i);
        }
      }
      const nextKey = `${nearbyIndices.join(',')}|${Array.from(gridSet).sort().join(';')}`;
      if (nextKey === builtWingsKey) return;
      builtWingsKey = nextKey;

      while (wingsGroup.children.length > 0) {
        const child = wingsGroup.children.pop()!;
        disposeCozyObject(child);
      }
      for (const idx of nearbyIndices) {
        const info = getWingInfo(idx);
        wingsGroup.add(buildCozyWing(info, gridSet, wingMats));
      }
    };

    const syncEntities = () => {
      const self = membersRef.current.find((m) => m.userId === selfUserIdRef.current);
      const focusWing = self?.wingIndex ?? 0;
      rebuildNearbyWings(focusWing);

      const focusInfo = getWingInfo(focusWing);
      const activeIds = new Set<string>();

      for (const m of membersRef.current) {
        // Only render full animated Smileys inside focus wing & immediate neighbor wings for butter-smooth FPS
        const mWing = getWingInfo(m.wingIndex);
        if (Math.abs(mWing.gx - focusInfo.gx) > 1 || Math.abs(mWing.gz - focusInfo.gz) > 1) {
          continue;
        }
        activeIds.add(m.userId);
        let ent = entities.get(m.userId);
        const sleepPt = getWingSleepSpot(m.wingIndex);
        const barSpots = getWingBarSpots(m.wingIndex);
        const desiredX =
          m.status === 'sleepy'
            ? sleepPt.x
            : m.status === 'rootbeer'
              ? m.x || barSpots[0].x
              : m.x;
        const desiredZ =
          m.status === 'sleepy'
            ? sleepPt.z
            : m.status === 'rootbeer'
              ? m.z || barSpots[0].z
              : m.z;
        const accId = m.customAccessory?.id || null;

        if (!ent) {
          const rig = buildSmileyCharacter(m.buddyColor, 'none');
          rig.root.scale.setScalar(0.84);
          rig.hitSphere.userData.memberUserId = m.userId;
          rig.bodyPivot.userData.memberUserId = m.userId;
          if (m.customAccessory) {
            rig.setCustomAccessory(m.customAccessory);
          }
          const nameSprite = makeNameTagSprite(
            m.buddyName,
            m.userId === selfUserIdRef.current,
            friendsSetRef.current.has(m.userId),
          );
          nameSprite.position.set(0, 2.05, 0);
          rig.root.add(nameSprite);

          entitiesGroup.add(rig.root);
          ent = {
            userId: m.userId,
            rig,
            nameSprite,
            bubbleSprite: null,
            mugProp: null,
            bubbleKey: '',
            color: m.buddyColor,
            accId,
            targetX: desiredX,
            targetZ: desiredZ,
            curX: desiredX,
            curZ: desiredZ,
            yaw: m.yaw,
            status: m.status,
            lastSpokeAt: 0,
          };
          entities.set(m.userId, ent);
        } else {
          if (ent.color !== m.buddyColor) {
            ent.color = m.buddyColor;
            ent.rig.setColor(m.buddyColor);
          }
          if (ent.accId !== accId) {
            ent.accId = accId;
            ent.rig.setCustomAccessory(m.customAccessory || null);
          }
          ent.targetX = desiredX;
          ent.targetZ = desiredZ;
          ent.yaw = m.yaw;
          ent.status = m.status;
        }

        // Show a cute frosted 3D root beer mug right in hand when hanging out at the Root Beer Bar!
        if (m.status === 'rootbeer' && !ent.mugProp) {
          const mug = buildRootBeerMugProp(1.05);
          mug.position.set(1.05, -0.05, 0.58);
          ent.rig.root.add(mug);
          ent.mugProp = mug;
        } else if (m.status !== 'rootbeer' && ent.mugProp) {
          ent.rig.root.remove(ent.mugProp);
          disposeCozyObject(ent.mugProp);
          ent.mugProp = null;
        }

        // Speech bubble or Zzz bubble!
        const bubbleActive = m.lastBubble && Date.now() - m.lastBubble.at < 7500;
        const nextBubbleKey = bubbleActive
          ? `chat:${m.lastBubble!.at}:${m.lastBubble!.text}`
          : m.status === 'sleepy'
            ? 'sleep:zzz'
            : '';
        if (nextBubbleKey !== ent.bubbleKey) {
          if (ent.bubbleSprite) {
            ent.rig.root.remove(ent.bubbleSprite);
            ent.bubbleSprite.material.map?.dispose();
            ent.bubbleSprite.material.dispose();
            ent.bubbleSprite = null;
          }
          ent.bubbleKey = nextBubbleKey;
          if (bubbleActive && m.lastBubble) {
            const spr = makeSpeechBubbleSprite(m.lastBubble.text);
            spr.position.set(0, 2.75, 0);
            ent.rig.root.add(spr);
            ent.bubbleSprite = spr;
            ent.lastSpokeAt = m.lastBubble.at;
          } else if (m.status === 'sleepy') {
            const spr = makeSpeechBubbleSprite('Zzz... cozy nap');
            spr.position.set(0, 2.55, 0);
            ent.rig.root.add(spr);
            ent.bubbleSprite = spr;
          }
        }
      }

      // Remove out-of-range Smileys cleanly
      for (const [uid, ent] of entities) {
        if (!activeIds.has(uid)) {
          entitiesGroup.remove(ent.rig.root);
          ent.nameSprite.material.map?.dispose();
          ent.nameSprite.material.dispose();
          if (ent.bubbleSprite) {
            ent.bubbleSprite.material.map?.dispose();
            ent.bubbleSprite.material.dispose();
          }
          ent.rig.dispose();
          entities.delete(uid);
        }
      }
    };

    syncWorldRef.current = syncEntities;
    syncEntities();

    // Pointer interaction: click another Smiley to interact, or click floor to walk!
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // 1) Check if clicking a Smiley first
      const hits = raycaster.intersectObject(entitiesGroup, true);
      for (const h of hits) {
        let obj: THREE.Object3D | null = h.object;
        while (obj) {
          if (typeof obj.userData?.memberUserId === 'string') {
            const uid = obj.userData.memberUserId;
            if (uid !== selfUserIdRef.current) {
              setSelectedUserId(uid);
              return;
            }
          }
          obj = obj.parent;
        }
      }

      // 2) Otherwise walk your Smiley to that floor spot!
      const floorHits = raycaster.intersectObject(wingsGroup, true);
      for (const fh of floorHits) {
        if (fh.object.userData?.isFloor) {
          const selfEnt = entities.get(selfUserIdRef.current);
          const wx = fh.point.x;
          const wz = fh.point.z;
          const wingIdx =
            typeof fh.object.userData.wingIndex === 'number'
              ? fh.object.userData.wingIndex
              : 0;
          const yaw = selfEnt
            ? Math.atan2(wx - selfEnt.curX, wz - selfEnt.curZ)
            : 0;
          if (selfEnt) {
            selfEnt.targetX = wx;
            selfEnt.targetZ = wz;
            selfEnt.yaw = yaw;
          }
          moveSelfRef.current(wx, wz, yaw, wingIdx);
          setSelectedUserId(null);
          return;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    // Keyboard WASD/Arrow walking inside the house
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let disposed = false;
    let rafId = 0;
    let prev = performance.now();
    let elapsed = 0;
    let lastKeyMoveAt = 0;

    const animate = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      elapsed += dt;

      // Keyboard movement for your own Smiley
      const selfEnt = entities.get(selfUserIdRef.current);
      if (selfEnt) {
        let mx = 0;
        let mz = 0;
        if (keys.has('w') || keys.has('arrowup')) mz -= 1;
        if (keys.has('s') || keys.has('arrowdown')) mz += 1;
        if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
        if (keys.has('d') || keys.has('arrowright')) mx += 1;
        if (mx !== 0 || mz !== 0) {
          const speed = 4.5 * dt;
          const len = Math.hypot(mx, mz);
          selfEnt.targetX += (mx / len) * speed;
          selfEnt.targetZ += (mz / len) * speed;
          selfEnt.yaw = Math.atan2(mx, mz);
          if (now - lastKeyMoveAt > 140) {
            lastKeyMoveAt = now;
            const selfM = membersRef.current.find((m) => m.userId === selfUserIdRef.current);
            moveSelfRef.current(selfEnt.targetX, selfEnt.targetZ, selfEnt.yaw, selfM?.wingIndex ?? 0);
          }
        }
      }

      // Gently animate fireplace flames
      wingsGroup.traverse((obj) => {
        if (obj.userData?.isFlame) {
          obj.scale.y = 0.88 + Math.sin(elapsed * 9) * 0.16;
          obj.scale.x = 0.92 + Math.cos(elapsed * 7) * 0.1;
        }
      });

      // Animate all visible Smileys smoothly (talking hands, waving, sleepy curling, grooving!)
      for (const ent of entities.values()) {
        const vx = (ent.targetX - ent.curX) * 5;
        const vz = (ent.targetZ - ent.curZ) * 5;
        ent.curX = THREE.MathUtils.damp(ent.curX, ent.targetX, 6, dt);
        ent.curZ = THREE.MathUtils.damp(ent.curZ, ent.targetZ, 6, dt);

        const isTalkingNow = Date.now() - ent.lastSpokeAt < 5000;
        const isSleepy = ent.status === 'sleepy' && !isTalkingNow;
        const baseH = isSleepy ? 0.56 : 0.96 + Math.sin(elapsed * 2.6 + ent.curX) * 0.06;
        ent.rig.root.position.set(ent.curX, baseH, ent.curZ);
        ent.rig.root.rotation.y = THREE.MathUtils.damp(ent.rig.root.rotation.y, ent.yaw, 7, dt);

        const gesture: HandGesture = isSleepy
          ? 'sleep'
          : isTalkingNow
            ? 'clap'
            : ent.status === 'waving'
              ? 'wave'
              : ent.status === 'grooving'
                ? 'cheer'
                : 'idle';

        ent.rig.updateFace({
          expression: isSleepy ? 'idle' : isTalkingNow ? 'excited' : ent.status === 'waving' ? 'excited' : 'happy',
          elapsed,
          speaking: isTalkingNow,
          audioLevel: isTalkingNow ? 0.55 + Math.abs(Math.sin(elapsed * 12)) * 0.35 : 0,
        });
        const hAnim = ent.rig.updateHands({
          dt,
          elapsed,
          gesture,
          motion: ent.status === 'grooving' ? 'bounce_groove' : isTalkingNow ? 'wave_big' : '',
          motionProgress: (elapsed * 0.6) % 1,
          speaking: isTalkingNow,
          audioLevel: isTalkingNow ? 0.7 : 0,
          bodyVelX: vx,
          bodyVelY: 0,
          bodyVelZ: vz,
        });
        ent.rig.bodyPivot.position.set(hAnim.bodyOffsetX, hAnim.bodyOffsetY, hAnim.bodyOffsetZ);
        ent.rig.bodyPivot.rotation.set(hAnim.bodyRotX, hAnim.bodyRotY, hAnim.bodyRotZ);
        ent.rig.bodyPivot.scale.set(1, hAnim.squashY, 1);

        // Auto-clear expired speech bubbles visually
        if (ent.bubbleSprite && ent.bubbleKey.startsWith('chat:') && Date.now() - ent.lastSpokeAt > 7500) {
          ent.rig.root.remove(ent.bubbleSprite);
          ent.bubbleSprite.material.map?.dispose();
          ent.bubbleSprite.material.dispose();
          ent.bubbleSprite = null;
          ent.bubbleKey = '';
        }
      }

      // Smoothly follow your current wing center (warm cozy dollhouse overview angle)
      const selfM = membersRef.current.find((m) => m.userId === selfUserIdRef.current);
      const wingCenter = getWingInfo(selfM?.wingIndex ?? 0);
      const camTargetX = wingCenter.cx;
      const camTargetZ = wingCenter.cz;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetX, 3.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 7.6, 3.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetZ + WING_SIZE * 0.94, 3.2, dt);
      camera.lookAt(camTargetX, 0.9, camTargetZ - 0.5);
      sun.position.set(camTargetX + 8, 14, camTargetZ + 10);
      sun.target.position.set(camTargetX, 0, camTargetZ);
      sun.target.updateMatrixWorld();

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      while (wingsGroup.children.length > 0) {
        disposeCozyObject(wingsGroup.children.pop()!);
      }
      for (const ent of entities.values()) {
        ent.nameSprite.material.map?.dispose();
        ent.nameSprite.material.dispose();
        if (ent.bubbleSprite) {
          ent.bubbleSprite.material.map?.dispose();
          ent.bubbleSprite.material.dispose();
        }
        ent.rig.dispose();
      }
      wingMats.dispose();
      scene.environment = null;
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    if (hasProfanity(clean)) {
      setTalkSentNotice('Please keep chat friendly — no swearing!');
      window.setTimeout(() => setTalkSentNotice(null), 2800);
      return;
    }
    setDraft('');
    community.sendChat(clean);
  };

  if (!community.joined) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#0D2532] flex items-center gap-2">
            <Home className="w-6 h-6 text-[#C96F4B]" />
            <span>Cozy Community House</span>
          </h2>
          <p className="text-sm text-[#496A79] mt-1">
            Bring your custom <strong>{buddyName}</strong> into the shared sunlit living room! As more people join, new connected cozy wings open up automatically so it never feels crowded.
          </p>
        </div>

        {/* Live 3D preview of the house before joining */}
        <div className="relative rounded-3xl overflow-hidden border-2 border-[#E2CBB2] bg-[#E8F3FA] shadow-inner">
          <div ref={canvasWrapRef} className="w-full h-[250px] sm:h-[290px]" />
          <div className="absolute top-3 left-3 rounded-xl bg-white/95 border border-[#DFD2C2] px-3 py-1.5 text-xs font-extrabold text-[#6C4A2F] shadow-sm">
            {community.totalWings} {community.totalWings === 1 ? 'Cozy Wing' : 'Cozy Wings'} · {community.onlineCount} Online
          </div>
        </div>

        <button
          type="button"
          onClick={() => community.joinCommunity()}
          className="w-full min-h-[52px] rounded-2xl bg-[#C96F4B] hover:bg-[#B25C3B] text-white font-display text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-md transition-colors"
        >
          <DoorOpen className="w-5 h-5" />
          <span>Join Community as {buddyName}</span>
        </button>

        <div className="flex items-center justify-center gap-3 text-xs text-[#5C7A89]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full border border-black/15" style={{backgroundColor: buddyColor}} />
            <span>Real accounts only</span>
          </span>
          <span>·</span>
          <span>Smiley-to-Smiley chats</span>
          <span>·</span>
          <span>Co-op play with friends</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#0D2532] flex items-center gap-1.5">
            <Home className="w-5 h-5 text-[#C96F4B]" />
            <span>{currentWingInfo.name}</span>
          </h2>
          <p className="text-[11px] font-semibold text-[#5C7A89]">
            {wingMembers.length} in this wing · {community.totalWings} connected {community.totalWings === 1 ? 'wing' : 'wings'} · {community.onlineCount} online
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {community.activeCoopRoom && (
            <button
              type="button"
              onClick={onOpenCoopPlay}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#118C5F] text-white text-xs font-extrabold cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Back to Co-op</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive 3D Expanding Cozy Living Room */}
      <div className="relative rounded-3xl overflow-hidden border-2 border-[#E2CBB2] bg-[#E8F3FA] shadow-inner">
        <div ref={canvasWrapRef} className="w-full h-[270px] sm:h-[310px] select-none cursor-pointer" />

        {/* Status Mood Buttons */}
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
          {(
            [
              {id: 'waving', label: 'Wave', icon: Hand},
              {id: 'grooving', label: 'Groove', icon: Music},
              {id: 'sleepy', label: 'Sleepy', icon: Moon},
            ] as const
          ).map((st) => {
            const Icon = st.icon;
            const active = selfMember?.status === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => community.setStatus(st.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border shadow-sm cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#C96F4B] border-[#C96F4B] text-white'
                    : 'bg-white/95 border-[#DFD2C2] text-[#5C4430] hover:bg-white'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>

        {/* Floating interaction card when tapping another member's Smiley */}
        {selectedMember && (
          <div className="absolute top-2.5 left-2.5 right-2.5 sm:left-auto sm:w-64 rounded-2xl bg-white/95 border-2 border-[#0092AD] p-3 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                    style={{backgroundColor: selectedMember.buddyColor}}
                  />
                  <span className="font-display text-sm font-extrabold text-[#0D2532] truncate">
                    {selectedMember.buddyName}
                  </span>
                </div>
                <p className="text-[11px] text-[#5C7A89]">
                  with {selectedMember.username} · {selectedMember.online ? 'Online' : 'Resting'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="p-1 text-[#5C7A89] hover:text-[#0D2532] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  community.triggerSmileyTalk(selectedMember.userId);
                  setTalkSentNotice(`${buddyName} & ${selectedMember.buddyName} are chatting!`);
                  window.setTimeout(() => setTalkSentNotice(null), 2600);
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 rounded-xl bg-[#0092AD] hover:bg-[#00778E] text-white text-xs font-extrabold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Let Smileys Talk!</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                {friendIds.has(selectedMember.userId) ? (
                  <span className="inline-flex items-center justify-center gap-1 min-h-[34px] px-2 rounded-xl bg-[#E6F8F0] text-[#0D6B48] text-[11px] font-bold">
                    <Check className="w-3 h-3" />
                    <span>Friends</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => community.sendFriendRequest(selectedMember.userId)}
                    className="inline-flex items-center justify-center gap-1 min-h-[34px] px-2 rounded-xl bg-[#F4F9FC] border border-[#CFE0EA] text-[#0D2532] text-[11px] font-bold cursor-pointer hover:border-[#0092AD]"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Add Friend</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={!selectedMember.online}
                  onClick={() => {
                    community.inviteToCoop(selectedMember.userId);
                    setTalkSentNotice(`Co-op invite sent to ${selectedMember.username}!`);
                    window.setTimeout(() => setTalkSentNotice(null), 2600);
                  }}
                  className="inline-flex items-center justify-center gap-1 min-h-[34px] px-2 rounded-xl bg-[#FFF3E3] border border-[#F2CE54] text-[#8C4C00] text-[11px] font-bold cursor-pointer disabled:opacity-45"
                >
                  <Gamepad2 className="w-3 h-3" />
                  <span>Play Co-op</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {talkSentNotice && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 rounded-xl bg-[#0D2532] text-white px-3 py-1.5 text-xs font-bold shadow-md pointer-events-none whitespace-nowrap">
            {talkSentNotice}
          </div>
        )}
      </div>

      {/* Sub-navigation: Local Wing Chat | Friends | Explore Wings */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode('chat')}
          className={`min-h-[38px] rounded-xl text-xs font-extrabold border-2 flex items-center justify-center gap-1 cursor-pointer ${
            viewMode === 'chat'
              ? 'bg-[#0092AD] border-[#0092AD] text-white'
              : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#355A6B]'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Wing Chat</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('friends')}
          className={`min-h-[38px] rounded-xl text-xs font-extrabold border-2 flex items-center justify-center gap-1 cursor-pointer ${
            viewMode === 'friends'
              ? 'bg-[#0092AD] border-[#0092AD] text-white'
              : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#355A6B]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Friends ({community.friends.length})</span>
          {community.friendRequests.length > 0 && (
            <span className="ml-0.5 w-2 h-2 rounded-full bg-[#FF5D73]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setViewMode('wings')}
          className={`min-h-[38px] rounded-xl text-xs font-extrabold border-2 flex items-center justify-center gap-1 cursor-pointer ${
            viewMode === 'wings'
              ? 'bg-[#0092AD] border-[#0092AD] text-white'
              : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#355A6B]'
          }`}
        >
          <Home className="w-3.5 h-3.5" />
          <span>Rooms ({community.totalWings})</span>
        </button>
      </div>

      {viewMode === 'chat' && (
        <div className="space-y-2.5">
          <div className="h-[155px] overflow-y-auto rounded-2xl bg-[#F8FCFE] border border-[#DCE8F0] p-3 space-y-2 clean-scroll">
            {wingMessages.length === 0 ? (
              <p className="text-xs text-[#5C7A89] text-center py-6">
                Tap the wooden floor to walk, click any Smiley to chat, or say hi below!
              </p>
            ) : (
              wingMessages.map((msg) => (
                <div key={msg.id} className="text-xs leading-snug">
                  {msg.kind === 'system' ? (
                    <span className="text-[#6C8896] italic">{msg.text}</span>
                  ) : (
                    <div>
                      <span className="font-extrabold" style={{color: msg.fromColor || '#0D2532'}}>
                        {msg.fromBuddyName} / {msg.fromUsername}
                      </span>
                      {msg.kind === 'smiley_talk' && msg.toBuddyName && (
                        <span className="text-[10px] font-bold text-[#0092AD]">
                          {' '}→ {msg.toBuddyName}
                        </span>
                      )}
                      <span className="text-[#0D2532] font-medium">: {msg.text}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={160}
              placeholder={`Say something in ${currentWingInfo.name}...`}
              className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl bg-white border-2 border-[#CFE0EA] text-sm font-medium text-[#0D2532] focus:outline-none focus:border-[#0092AD]"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="min-w-[46px] min-h-[42px] rounded-xl bg-[#0092AD] hover:bg-[#00778E] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {viewMode === 'friends' && (
        <div className="space-y-2.5 max-h-[210px] overflow-y-auto clean-scroll">
          {community.friendRequests.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-[#B4460A]">Friend Requests</div>
              {community.friendRequests.map((req) => (
                <div key={req.id} className="rounded-xl bg-[#FFF6EC] border border-[#F7B98A] p-2.5 flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#0D2532]">
                    {req.fromBuddyName} <span className="text-[#5C7A89]">({req.fromUsername})</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => community.respondFriendRequest(req.id, true)}
                      className="px-2.5 py-1 rounded-lg bg-[#118C5F] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => community.respondFriendRequest(req.id, false)}
                      className="px-2 py-1 rounded-lg bg-white border border-[#CFE0EA] text-[#5C7A89] text-[11px] font-bold cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {community.friends.length === 0 ? (
            <p className="rounded-2xl bg-[#F6FAFD] border border-[#DCE8F0] p-3.5 text-xs text-[#5C7A89]">
              No friends yet—click any Smiley in the living room to let your Smileys talk, add them as friends, and play Co-op together!
            </p>
          ) : (
            community.friends.map((fr) => (
              <div key={fr.userId} className="rounded-2xl bg-white border border-[#DCE8F0] p-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                    style={{backgroundColor: fr.buddyColor}}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#0D2532] truncate">{fr.buddyName}</div>
                    <div className="text-[10px] font-semibold text-[#5C7A89]">
                      {fr.username} · {fr.online ? 'Online' : 'Away'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {fr.wingIndex !== null && fr.wingIndex !== currentWingIndex && (
                    <button
                      type="button"
                      onClick={() => community.switchWing(fr.wingIndex!)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#E3F6FA] text-[#006F85] text-[11px] font-bold cursor-pointer"
                    >
                      Visit
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!fr.online}
                    onClick={() => {
                      community.inviteToCoop(fr.userId);
                      setTalkSentNotice(`Co-op invite sent to ${fr.username}!`);
                      window.setTimeout(() => setTalkSentNotice(null), 2600);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FFF3E3] border border-[#F2CE54] text-[#8C4C00] text-[11px] font-bold cursor-pointer disabled:opacity-45"
                  >
                    Play
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {viewMode === 'wings' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[210px] overflow-y-auto clean-scroll">
          {Array.from({length: Math.max(1, community.totalWings)}, (_, idx) => {
            const info = getWingInfo(idx);
            const count = community.members.filter((m) => m.wingIndex === idx).length;
            const here = idx === currentWingIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  community.switchWing(idx);
                  setViewMode('chat');
                }}
                className={`rounded-2xl border-2 p-2.5 text-left transition-colors cursor-pointer ${
                  here ? 'bg-[#E6F8F0] border-[#118C5F]' : 'bg-white border-[#DCE8F0] hover:border-[#0092AD]'
                }`}
              >
                <div className="text-xs font-extrabold text-[#0D2532]">{info.name}</div>
                <div className="text-[10px] font-semibold text-[#5C7A89]">
                  {count} {count === 1 ? 'Smiley' : 'Smileys'} · {here ? 'You are here' : 'Walk in'}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
