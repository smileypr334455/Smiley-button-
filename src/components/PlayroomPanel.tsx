import {forwardRef, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {
  Axe,
  Backpack,
  Beef,
  DoorOpen,
  Drumstick,
  Flame,
  Gem,
  Hammer,
  Hand,
  Heart,
  Maximize2,
  Minimize2,
  Moon,
  Mountain,
  Pickaxe,
  Shield,
  Sun,
  Sword,
  Target,
  Trash2,
  Trees,
  Utensils,
  Eye,
  Mic,
  MicOff,
  Send,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
  Crosshair,
  Users,
} from 'lucide-react';
import type {CoopPose, Expression, SfxType} from '../types';
import type {CoopSpeechEvent} from '../hooks/useCommunitySocket';
import {
  CRAFT_RECIPES,
  PlayroomEngine,
  type CraftRecipe,
  type PlayerAvatarKind,
  type PlayroomSnapshot,
  type SurvivalInventory,
  type ToolSlotId,
  type WorldContext,
} from '../lib/survivalEngine';

export interface PlayroomHandle {
  commandBuddy: (cmd: 'follow' | 'stay' | 'take') => void;
  triggerDrop: (userAsked?: boolean) => void;
  getWorldContext: () => WorldContext;
}

interface PlayroomPanelProps {
  buddyName: string;
  buddyColor: string;
  equippedHat: string;
  themeId: string;
  playerAvatar: PlayerAvatarKind;
  coins?: number;
  sfxEnabled: boolean;
  latestLine?: string;
  isListening?: boolean;
  isTranscribing?: boolean;
  isThinking?: boolean;
  isSpeaking?: boolean;
  onChangePlayerAvatar: (avatar: PlayerAvatarKind) => void;
  onToggleListen?: () => void;
  onToggleSfx?: () => void;
  onOpenShop?: () => void;
  onTalk?: (text: string, source?: 'chat' | 'voice') => void;
  onReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  onCoins?: (amount: number, reason: string) => void;
  onHandleReady?: (handle: PlayroomHandle | null) => void;
  onFullscreenChange?: (fullscreen: boolean) => void;
  coopPartnerName?: string | null;
  coopPartnerPose?: CoopPose | null;
  coopLastLine?: CoopSpeechEvent | null;
  onLocalCoopPose?: (pose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    bx: number;
    by: number;
    bz: number;
    byaw: number;
  }) => void;
  onLeaveCoop?: () => void;
}

const EMPTY_INV: SurvivalInventory = {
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

const INITIAL_SNAP: PlayroomSnapshot = {
  loadProgress: 0,
  isReady: false,
  loadError: null,
  zone: 'Camp Clearing',
  cameraMode: 'first',
  buddyMode: 'follow',
  playerAvatar: 'boy',
  activeSlot: 'hands',
  inventory: EMPTY_INV,
  health: 100,
  maxHealth: 100,
  hunger: 100,
  buddyHealth: 100,
  buddyHunger: 92,
  dayNumber: 1,
  timeOfDay: 0.22,
  isNight: false,
  isDusk: false,
  campfireLit: false,
  campfireFuel: 0,
  nearCampfire: false,
  nearDoor: false,
  nearDoorOpen: false,
  nearRemovableStructure: null,
  nearTameable: null,
  nearTargetLabel: null,
  tamedCount: 0,
  wallsBuilt: 0,
  doorsBuilt: 0,
  monstersAlive: 0,
  kills: 0,
  isDead: false,
  buddyDistance: 4,
  statusLine: 'Loading survival forest...',
  promptHint: null,
  interactKind: null,
  buildMode: false,
  totalEntities: 0,
};

function canCraft(inv: SurvivalInventory, r: CraftRecipe): boolean {
  return (
    (r.cost.wood || 0) <= inv.wood &&
    (r.cost.stone || 0) <= inv.stone &&
    (r.cost.coal || 0) <= inv.coal
  );
}

export const PlayroomPanel = forwardRef<PlayroomHandle, PlayroomPanelProps>(
  function PlayroomPanel(
    {
      buddyName,
      buddyColor,
      equippedHat,
      themeId,
      playerAvatar,
      coins,
      sfxEnabled,
      latestLine,
      isListening = false,
      isTranscribing = false,
      isThinking = false,
      onChangePlayerAvatar,
      onToggleListen,
      onToggleSfx,
      onOpenShop,
      onTalk,
      onReaction,
      onCoins,
      onHandleReady,
      onFullscreenChange,
      coopPartnerName,
      coopPartnerPose,
      coopLastLine,
      onLocalCoopPose,
      onLeaveCoop,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const engineRef = useRef<PlayroomEngine | null>(null);
    const onReactionRef = useRef(onReaction);
    const onCoinsRef = useRef(onCoins);
    const onHandleReadyRef = useRef(onHandleReady);
    const onLocalCoopPoseRef = useRef(onLocalCoopPose);
    onLocalCoopPoseRef.current = onLocalCoopPose;
    const stickRef = useRef<{pointerId: number; startX: number; startY: number} | null>(null);
    const [stickKnob, setStickKnob] = useState({x: 0, y: 0});
    const [snap, setSnap] = useState<PlayroomSnapshot>({...INITIAL_SNAP, playerAvatar});
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [craftOpen, setCraftOpen] = useState(false);
    const [chatDraft, setChatDraft] = useState('');
    const [chatOpen, setChatOpen] = useState(false);

    onReactionRef.current = onReaction;
    onCoinsRef.current = onCoins;
    onHandleReadyRef.current = onHandleReady;

    useImperativeHandle(
      ref,
      () => ({
        commandBuddy: (cmd) => engineRef.current?.commandBuddy(cmd),
        triggerDrop: (userAsked = true) => engineRef.current?.triggerDrop(userAsked),
        getWorldContext: () =>
          engineRef.current?.getWorldContext() || {
            zone: 'Camp Clearing',
            buddyMode: 'follow',
            playerAvatar,
            playerHolding: 'Bare Hands',
            buddyHunger: 90,
            playerHunger: 100,
            playerHealth: 100,
            isNight: false,
            dayNumber: 1,
            campfireLit: false,
            tamedCount: 0,
            wallsBuilt: 0,
            monstersNearby: 0,
            nearbyAnimal: null,
            buddyDistanceMeters: 4,
            recentEvent: null,
            buddyRefusedNote: null,
            survivalSummary: 'Day 1 (DAY)',
          },
      }),
      [playerAvatar],
    );

    useEffect(() => {
      onFullscreenChange?.(isFullscreen);
      return () => {
        onFullscreenChange?.(false);
      };
    }, [isFullscreen, onFullscreenChange]);

    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        if (e.code === 'Escape') {
          if (craftOpen) setCraftOpen(false);
          else if (isFullscreen) setIsFullscreen(false);
        } else if (e.code === 'KeyC') {
          setCraftOpen((v) => !v);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [craftOpen, isFullscreen]);

    useEffect(() => {
      const el = mountRef.current;
      if (!el) return;
      const engine = new PlayroomEngine({
        container: el,
        buddyName,
        buddyColor,
        equippedHat,
        themeId,
        playerAvatar,
        sfxEnabled,
        onSnapshot: (next) => setSnap(next),
        onReaction: (text, expr, sfx) => onReactionRef.current(text, expr, sfx),
        onCoins: (amt, reason) => onCoinsRef.current?.(amt, reason),
      });
      engineRef.current = engine;
      const handle: PlayroomHandle = {
        commandBuddy: (cmd) => engine.commandBuddy(cmd),
        triggerDrop: (userAsked = true) => engine.triggerDrop(userAsked),
        getWorldContext: () => engine.getWorldContext(),
      };
      onHandleReadyRef.current?.(handle);
      return () => {
        onHandleReadyRef.current?.(null);
        engine.dispose();
        engineRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      engineRef.current?.updateAppearance({
        buddyName,
        buddyColor,
        equippedHat,
        sfxEnabled,
        playerAvatar,
      });
    }, [buddyName, buddyColor, equippedHat, sfxEnabled, playerAvatar]);

    useEffect(() => {
      engineRef.current?.setCoopFriend(coopPartnerPose || null);
    }, [coopPartnerPose]);

    useEffect(() => {
      if (!coopPartnerName) {
        engineRef.current?.setLocalPoseListener(null);
        return;
      }
      engineRef.current?.setLocalPoseListener((pose) => {
        onLocalCoopPoseRef.current?.(pose);
      });
      return () => {
        engineRef.current?.setLocalPoseListener(null);
      };
    }, [coopPartnerName]);

    const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (stickRef.current !== null) return;
      stickRef.current = {pointerId: e.pointerId, startX: e.clientX, startY: e.clientY};
      e.currentTarget.setPointerCapture(e.pointerId);
    };
    const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!stickRef.current || e.pointerId !== stickRef.current.pointerId) return;
      e.stopPropagation();
      const dx = e.clientX - stickRef.current.startX;
      const dy = e.clientY - stickRef.current.startY;
      const maxR = 38;
      const dist = Math.hypot(dx, dy);
      const scale = dist > maxR ? maxR / dist : 1;
      const kx = dx * scale;
      const ky = dy * scale;
      setStickKnob({x: kx, y: ky});
      engineRef.current?.setTouchMove(kx / maxR, ky / maxR);
    };
    const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!stickRef.current || e.pointerId !== stickRef.current.pointerId) return;
      e.stopPropagation();
      stickRef.current = null;
      setStickKnob({x: 0, y: 0});
      engineRef.current?.setTouchMove(0, 0);
    };

    const inv = snap.inventory;
    const inventorySlots: Array<{
      id: ToolSlotId;
      label: string;
      owned: boolean;
      count?: number;
      keyHint: string;
      craftable?: boolean;
    }> = [
      {id: 'hands', label: 'Hands', owned: true, keyHint: '1'},
      {id: 'axe', label: 'Axe', owned: inv.hasAxe, keyHint: '2', craftable: true},
      {id: 'pickaxe', label: 'Pick', owned: inv.hasPickaxe, keyHint: '3', craftable: true},
      {id: 'sword', label: 'Sword', owned: inv.hasSword, keyHint: '4', craftable: true},
      {id: 'bow', label: 'Bow', owned: inv.hasBow, count: inv.hasBow ? inv.arrows : undefined, keyHint: '5', craftable: true},
      {id: 'torch', label: 'Torch', owned: inv.hasTorch, keyHint: '6', craftable: true},
      {id: 'raw_meat', label: 'Raw', owned: inv.rawMeat > 0, count: inv.rawMeat, keyHint: 'R'},
      {id: 'cooked_meat', label: 'Cooked', owned: inv.cookedMeat > 0, count: inv.cookedMeat, keyHint: '7'},
      {id: 'wall', label: 'Wall', owned: inv.walls > 0, count: inv.walls, keyHint: '8', craftable: true},
      {id: 'door', label: 'Door', owned: inv.doors > 0, count: inv.doors, keyHint: '9', craftable: true},
      {id: 'campfire', label: 'Fire', owned: inv.campfires > 0, count: inv.campfires, keyHint: '0', craftable: true},
    ];

    return (
      <div
        className={`flex flex-col ${
          isFullscreen
            ? 'fixed inset-0 z-50 h-dvh w-screen bg-[#112432] rounded-none border-0 shadow-none'
            : 'h-[calc(100vh-140px)] min-h-[520px] rounded-3xl bg-white border border-[#DCE8F0] shadow-sm overflow-hidden'
        }`}
      >
        {/* Clean Survival HUD Header (zero backdrop-blur over WebGL!) */}
        <div className="px-3 py-2 bg-white border-b border-[#E6EEF4] flex flex-wrap items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-extrabold ${
                snap.isNight
                  ? 'bg-[#1D2A4A] text-white'
                  : snap.isDusk
                    ? 'bg-[#FFE7C9] text-[#8A4200]'
                    : 'bg-[#E5F4FD] text-[#0D2532]'
              }`}
            >
              {snap.isNight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-[#E59200]" />}
              Day {snap.dayNumber}
            </span>
            {coopPartnerName && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-extrabold bg-[#E6F8F0] border border-[#9CE0C2] text-[#0D6B48]">
                <Users className="w-3 h-3" />
                <span>Co-op: {coopPartnerName}</span>
                {onLeaveCoop && (
                  <button
                    type="button"
                    onClick={onLeaveCoop}
                    title="Leave Co-op"
                    className="ml-0.5 rounded-md px-1 hover:bg-[#C6F0DC] text-[#094D34] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            )}

            {/* Player HP & Hunger */}
            <div className="flex items-center gap-1.5 bg-[#FFF1F1] px-2 py-1 rounded-xl border border-[#F8D4D4]">
              <Heart className="w-3.5 h-3.5 text-[#DC2626] fill-current" />
              <span className="text-[11px] font-extrabold text-[#991B1B] tabular-nums">{snap.health}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-[#FFF5E6] px-2 py-1 rounded-xl border border-[#F7DFBA]">
              <Utensils className="w-3.5 h-3.5 text-[#C96B00]" />
              <span className="text-[11px] font-extrabold text-[#8A4600] tabular-nums">{snap.hunger}</span>
            </div>
            <div className="hidden sm:flex items-center gap-1 bg-[#EBF7FD] px-2 py-1 rounded-xl border border-[#CDE6F5] text-[11px] font-extrabold text-[#00718A]">
              <span>{buddyName}</span>
              <span className="tabular-nums">{snap.buddyHunger}%</span>
            </div>

            {/* Resources */}
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0D2532] bg-[#F2F6F9] px-2 py-1 rounded-xl">
              <span>W:{inv.wood}</span>
              <span>S:{inv.stone}</span>
              <span>C:{inv.coal}</span>
              {inv.rawMeat > 0 && <span className="text-[#B83232]">Raw:{inv.rawMeat}</span>}
              {inv.cookedMeat > 0 && <span className="text-[#A85A00]">Cook:{inv.cookedMeat}</span>}
              {snap.tamedCount > 0 && <span className="text-[#C02678]">Pets:{snap.tamedCount}</span>}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCraftOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0092AD] text-white text-xs font-extrabold cursor-pointer hover:bg-[#007D94]"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Craft</span>
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.toggleCameraMode()}
              title="Toggle First-Person / Third-Person (V)"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#EEF4F8] text-[#0D2532] text-xs font-bold cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{snap.cameraMode === 'first' ? '1P' : '3P'}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePlayerAvatar(playerAvatar === 'boy' ? 'girl' : 'boy')}
              className="hidden md:inline-flex px-2 py-1.5 rounded-xl bg-[#EEF4F8] text-[#0D2532] text-xs font-bold cursor-pointer capitalize"
            >
              {playerAvatar}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.skipToNight()}
              title="Test Night Monsters now"
              className="p-1.5 rounded-xl bg-[#EEF4F8] text-[#0D2532] cursor-pointer"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
            {onToggleSfx && (
              <button
                type="button"
                onClick={onToggleSfx}
                title={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                className="p-1.5 rounded-xl bg-[#EEF4F8] text-[#0D2532] cursor-pointer"
              >
                {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}
            {onOpenShop && (
              <button
                type="button"
                onClick={onOpenShop}
                title={coins !== undefined ? `Constamize (${coins} coins)` : 'Constamize'}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#FFF6DF] text-[#8A5A00] text-xs font-bold cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                {coins !== undefined && <span className="tabular-nums">{coins}</span>}
              </button>
            )}
            {onToggleListen && (
              <button
                type="button"
                onClick={onToggleListen}
                title={isListening ? 'Stop listening' : `Talk to ${buddyName}`}
                className={`p-1.5 rounded-xl cursor-pointer ${
                  isListening
                    ? 'bg-[#DC2626] text-white'
                    : isTranscribing || isThinking
                      ? 'bg-[#F59E0B] text-white'
                      : 'bg-[#00A8C6] text-white'
                }`}
              >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
            )}
            {onTalk && (
              <button
                type="button"
                onClick={() => setChatOpen((v) => !v)}
                title={`Type to ${buddyName}`}
                className="px-2 py-1.5 rounded-xl bg-[#EEF4F8] text-[#0D2532] text-xs font-bold cursor-pointer"
              >
                Talk
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              className="p-1.5 rounded-xl bg-[#EEF4F8] text-[#0D2532] cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* In-game Smiley caption & quick chat bar (stays inside the game!) */}
        {(latestLine || coopLastLine || chatOpen) && (
          <div className="px-3 py-1.5 bg-[#F4FAFE] border-b border-[#DCECF6] flex flex-wrap items-center justify-between gap-2 z-20">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0 max-w-full sm:max-w-[62%]">
              {latestLine && (
                <p className="text-xs font-bold text-[#0D2532] truncate">
                  <span className="text-[#00829B] mr-1">{buddyName}:</span>
                  {latestLine}
                </p>
              )}
              {coopLastLine && (
                <p className="text-xs font-bold text-[#0D6B48] truncate">
                  <span className="mr-1">
                    {coopLastLine.fromBuddyName} / {coopLastLine.fromUsername}
                    {coopLastLine.source === 'voice' ? ' (voice)' : ''}:
                  </span>
                  {coopLastLine.text}
                </p>
              )}
            </div>
            {chatOpen && onTalk && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const msg = chatDraft.trim();
                  if (!msg) return;
                  setChatDraft('');
                  onTalk(msg, 'chat');
                }}
                className="flex items-center gap-1.5 flex-1 min-w-[200px] max-w-md ml-auto"
              >
                <input
                  type="text"
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder={`Say anything to ${buddyName}...`}
                  className="flex-1 px-2.5 py-1 rounded-xl border border-[#C6DCE9] bg-white text-xs text-[#0D2532] focus:outline-none focus:border-[#0092AD]"
                />
                <button
                  type="submit"
                  className="p-1.5 rounded-xl bg-[#0092AD] text-white cursor-pointer"
                  aria-label="Send"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        )}

        {/* 3D Viewport */}
        <div className="relative flex-1 bg-[#1B3A4B] overflow-hidden select-none touch-none">
          <div ref={mountRef} className="w-full h-full" />

          {/* Subtle center crosshair dot for crisp First-Person aiming */}
          {snap.isReady && snap.cameraMode === 'first' && !craftOpen && !snap.isDead && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <Crosshair className="w-4 h-4 text-white/80 drop-shadow" />
            </div>
          )}

          {/* Status strip */}
          {snap.isReady && !craftOpen && (
            <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 max-w-[92%] px-3 py-1 rounded-xl bg-[#0D2532]/75 text-white text-[11px] font-bold text-center truncate">
              {snap.monstersAlive > 0
                ? `${snap.monstersAlive} night monster${snap.monstersAlive > 1 ? 's' : ''} out! Hide behind walls or fight!`
                : snap.statusLine}
            </div>
          )}

          {/* Contextual Interact Button (Open Door / Light Fire / Cook Meat / Tame Animal / Feed Smiley) */}
          {snap.isReady && snap.promptHint && !craftOpen && !snap.isDead && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() =>
                snap.interactKind === 'feed'
                  ? engineRef.current?.feedSmiley()
                  : engineRef.current?.triggerInteract()
              }
              className="absolute bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 rounded-2xl bg-[#FFB800] text-[#0D2532] font-extrabold text-xs shadow-lg cursor-pointer active:scale-95 z-20"
            >
              {snap.promptHint}
            </button>
          )}

          {/* Loading overlay */}
          {!snap.isReady && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#D6ECF9] z-30 px-6 text-center">
              <p className="font-display text-lg font-extrabold text-[#0D2532]">
                Building Survival Forest... {snap.loadProgress}%
              </p>
              <div className="mt-3 w-52 h-2.5 rounded-full bg-white overflow-hidden border border-[#BBD6E6]">
                <div
                  className="h-full bg-[#0092AD] transition-all duration-150"
                  style={{width: `${snap.loadProgress}%`}}
                />
              </div>
              {snap.loadError && (
                <p className="mt-3 text-xs font-bold text-[#B91C1C]">{snap.loadError}</p>
              )}
            </div>
          )}

          {/* Faint / Respawn overlay */}
          {snap.isDead && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0D2532]/85 z-30 text-white px-6 text-center">
              <p className="font-display text-2xl font-extrabold">You Fainted!</p>
              <p className="mt-1 text-sm text-white/80">Day {snap.dayNumber} · Stay fed and sheltered at night!</p>
              <button
                type="button"
                onClick={() => engineRef.current?.respawn()}
                className="mt-4 px-5 py-2.5 rounded-2xl bg-[#00B8D4] text-[#0D2532] font-extrabold text-sm cursor-pointer"
              >
                Respawn at Camp
              </button>
            </div>
          )}

          {/* Crafting Modal */}
          {craftOpen && (
            <div className="absolute inset-0 z-30 bg-[#0D2532]/75 flex items-center justify-center p-4">
              <div className="w-full max-w-lg rounded-3xl bg-white border-2 border-[#CFE0EA] p-4 shadow-2xl max-h-[85%] overflow-y-auto">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Hammer className="w-5 h-5 text-[#0092AD]" />
                    <h3 className="font-display text-lg font-extrabold text-[#0D2532]">Craft Tools & Base</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCraftOpen(false)}
                    className="p-1.5 rounded-full bg-[#EEF4F8] text-[#0D2532] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CRAFT_RECIPES.map((r) => {
                    const affordable = canCraft(inv, r);
                    const owned =
                      (r.id === 'axe' && inv.hasAxe) ||
                      (r.id === 'pickaxe' && inv.hasPickaxe) ||
                      (r.id === 'sword' && inv.hasSword) ||
                      (r.id === 'bow' && inv.hasBow) ||
                      (r.id === 'torch' && inv.hasTorch);
                    const costStr = Object.entries(r.cost)
                      .map(([k, v]) => `${v} ${k[0].toUpperCase()}${k.slice(1)}`)
                      .join(' · ');
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={!affordable || owned}
                        onClick={() => {
                          engineRef.current?.craft(r.id);
                        }}
                        className={`text-left p-3 rounded-2xl border transition cursor-pointer ${
                          owned
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] cursor-default'
                            : affordable
                              ? 'bg-[#F4FBFF] border-[#0092AD] hover:bg-[#E2F5FC]'
                              : 'bg-[#F5F7F9] border-[#E2E8EE] opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-sm text-[#0D2532]">{r.label}</span>
                          <span className="text-[11px] font-bold text-[#00829B]">
                            {owned ? 'Owned' : r.yieldLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#537080] mt-0.5">{r.desc}</p>
                        <p className="text-[11px] font-bold text-[#0D2532] mt-1">{costStr}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Left Touch Move Joystick — independent pointerId so right thumb can look around at the same time (Roblox style!) */}
          {snap.isReady && !craftOpen && (
            <div
              onPointerDown={handleStickDown}
              onPointerMove={handleStickMove}
              onPointerUp={handleStickUp}
              onPointerCancel={handleStickUp}
              style={{touchAction: 'none'}}
              className="absolute bottom-4 left-4 w-24 h-24 rounded-full bg-white/25 border-2 border-white/50 flex items-center justify-center z-20 md:opacity-65 select-none"
            >
              <div
                className="w-10 h-10 rounded-full bg-white/90 shadow-md pointer-events-none"
                style={{transform: `translate(${stickKnob.x}px, ${stickKnob.y}px)`}}
              />
            </div>
          )}

          {/* Right Action Buttons */}
          {snap.isReady && !craftOpen && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute bottom-4 right-4 flex flex-col gap-2 z-20 touch-none items-end"
            >
              {snap.nearRemovableStructure && !snap.isDead && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.removeNearestStructure()}
                  title="Delete nearby wall or door and return it to inventory (X)"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#DC2626] text-white font-extrabold text-xs shadow-lg active:scale-95 cursor-pointer hover:bg-[#B91C1C]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete {snap.nearRemovableStructure === 'wall' ? 'Wall' : 'Door'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.triggerPrimaryAction()}
                className="px-3.5 py-2.5 rounded-2xl bg-[#00A8C6] text-white font-extrabold text-xs shadow-lg active:scale-95 cursor-pointer w-full"
              >
                {snap.buildMode
                  ? 'Place'
                  : snap.activeSlot === 'raw_meat' || snap.activeSlot === 'cooked_meat'
                    ? 'Eat'
                    : snap.activeSlot === 'bow'
                      ? 'Shoot'
                      : 'Use / Hit'}
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerJump()}
                  className="px-3 py-2 rounded-2xl bg-white/90 text-[#0D2532] font-extrabold text-xs shadow cursor-pointer"
                >
                  Jump
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.feedSmiley()}
                  className="px-3 py-2 rounded-2xl bg-[#FFE9C7] text-[#8A4600] font-extrabold text-xs shadow cursor-pointer"
                >
                  Feed
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Bottom Inventory Bar (docked outside the 3D view so every item & resource is always visible!) */}
        <div className="bg-[#0F2634] border-t border-[#1E4054] px-2.5 py-2 flex flex-col gap-1.5 z-20">
          {/* Row 1: All Resources at a glance */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#CFE8F7]">
              <Backpack className="w-3.5 h-3.5 text-[#38C6DE]" />
              <span>Inventory</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-extrabold tabular-nums flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1A3B4F] text-[#B7F2B0]">
                <Trees className="w-3 h-3" /> Wood {inv.wood}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1A3B4F] text-[#D7E2EA]">
                <Mountain className="w-3 h-3" /> Stone {inv.stone}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1A3B4F] text-[#A8C6FF]">
                <Gem className="w-3 h-3" /> Coal {inv.coal}
              </span>
              {inv.arrows > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1A3B4F] text-[#FFE08A]">
                  <Target className="w-3 h-3" /> Arrows {inv.arrows}
                </span>
              )}
              {snap.tamedCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#3D1D3B] text-[#FF9BD1]">
                  <Heart className="w-3 h-3 fill-current" /> Pets {snap.tamedCount}
                </span>
              )}
            </div>
          </div>

          {/* Row 2: Equippable Hotbar Slots */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {inventorySlots.map((s) => {
              const active = snap.activeSlot === s.id;
              const Icon =
                s.id === 'hands'
                  ? Hand
                  : s.id === 'axe'
                    ? Axe
                    : s.id === 'pickaxe'
                      ? Pickaxe
                      : s.id === 'sword'
                        ? Sword
                        : s.id === 'bow'
                          ? Target
                          : s.id === 'torch' || s.id === 'campfire'
                            ? Flame
                            : s.id === 'wall'
                              ? Shield
                              : s.id === 'door'
                                ? DoorOpen
                                : s.id === 'raw_meat'
                                  ? Beef
                                  : s.id === 'cooked_meat'
                                    ? Drumstick
                                    : Utensils;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.owned) {
                      engineRef.current?.selectSlot(s.id);
                    } else if (s.craftable) {
                      setCraftOpen(true);
                    }
                  }}
                  title={
                    s.owned
                      ? `Equip ${s.label} (${s.keyHint})`
                      : s.craftable
                        ? `Tap to craft ${s.label}`
                        : `Hunt animals for ${s.label}`
                  }
                  className={`relative min-w-[54px] shrink-0 px-2 py-1.5 rounded-xl border flex flex-col items-center gap-0.5 cursor-pointer transition ${
                    active
                      ? 'bg-[#00C4E0] border-[#8AF0FF] text-[#0D2532] shadow-sm'
                      : s.owned
                        ? 'bg-[#1A3B4F] border-[#2E5973] text-white hover:bg-[#234C66]'
                        : 'bg-[#122938] border-[#1B3A4E] text-white/40 hover:text-white/70'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-1 text-[8px] font-bold leading-none ${
                      active ? 'text-[#0D2532]/70' : 'text-white/40'
                    }`}
                  >
                    {s.keyHint}
                  </span>
                  {s.count !== undefined && s.count > 0 && (
                    <span
                      className={`absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-black flex items-center justify-center tabular-nums ${
                        active ? 'bg-[#0D2532] text-[#8AF0FF]' : 'bg-[#FFB800] text-[#0D2532]'
                      }`}
                    >
                      {s.count}
                    </span>
                  )}
                  <Icon className="w-4 h-4 mt-0.5" />
                  <span className="text-[9px] font-extrabold leading-tight">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  },
);
