import {useEffect, useRef, useState, type FormEvent} from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Hand,
  Loader2,
  Mic,
  MicOff,
  Send,
  ShoppingBag,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {Expression, SfxType} from '../types';
import {
  PlayroomEngine,
  type PlayerAvatarKind,
  type PlayroomSnapshot,
  type WorldContext,
} from '../lib/playroomEngine';

export interface PlayroomHandle {
  commandBuddy: (cmd: 'follow' | 'stay' | 'take') => void;
  getWorldContext: () => WorldContext;
  pulseSpeaking: (active: boolean) => void;
  triggerDrop: (inviteBuddy?: boolean) => boolean;
}

interface PlayroomPanelProps {
  buddyName: string;
  buddyColor: string;
  equippedHat: string;
  themeId: string;
  playerAvatar: PlayerAvatarKind;
  coins: number;
  sfxEnabled: boolean;
  latestLine: string;
  isListening: boolean;
  isTranscribing: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  onChangePlayerAvatar: (avatar: PlayerAvatarKind) => void;
  onToggleListen: () => void;
  onToggleSfx: () => void;
  onOpenShop: () => void;
  onTalk: (text: string, source: 'chat' | 'voice') => void;
  onReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  onCoins: (amount: number, reason: string) => void;
  onHandleReady: (handle: PlayroomHandle | null) => void;
}

export function PlayroomPanel({
  buddyName,
  buddyColor,
  equippedHat,
  themeId,
  playerAvatar,
  coins,
  sfxEnabled,
  latestLine,
  isListening,
  isTranscribing,
  isThinking,
  isSpeaking,
  onChangePlayerAvatar,
  onToggleListen,
  onToggleSfx,
  onOpenShop,
  onTalk,
  onReaction,
  onCoins,
  onHandleReady,
}: PlayroomPanelProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PlayroomEngine | null>(null);
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickActiveRef = useRef(false);
  const [knobOffset, setKnobOffset] = useState({x: 0, y: 0});
  const [dockOpen, setDockOpen] = useState(true);
  const [draft, setDraft] = useState('');

  const onReactionRef = useRef(onReaction);
  const onCoinsRef = useRef(onCoins);
  const onHandleReadyRef = useRef(onHandleReady);
  onReactionRef.current = onReaction;
  onCoinsRef.current = onCoins;
  onHandleReadyRef.current = onHandleReady;

  const [snap, setSnap] = useState<PlayroomSnapshot>({
    loadProgress: 5,
    isReady: false,
    loadError: null,
    zone: 'Campsite Clearing',
    buddyMode: 'follow',
    playerAvatar,
    playerHolding: null,
    playerHoldingKind: null,
    buddyHolding: null,
    buddyHoldingKind: null,
    nearbyItem: null,
    nearbyAnimal: null,
    buddyDistance: 3,
    itemsFound: 0,
    statusLine: 'Loading real 3D forest...',
    totalEntities: 0,
  });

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
      onSnapshot: (s) => setSnap(s),
      onReaction: (text, expr, sfx) => onReactionRef.current(text, expr, sfx),
      onCoins: (amount, reason) => onCoinsRef.current(amount, reason),
    });
    engineRef.current = engine;
    onHandleReadyRef.current({
      commandBuddy: (cmd) => engine.commandBuddy(cmd),
      getWorldContext: () => engine.getWorldContext(),
      pulseSpeaking: (active) => engine.pulseSpeaking(active),
      triggerDrop: (inviteBuddy = true) => engine.triggerDrop(inviteBuddy),
    });
    return () => {
      onHandleReadyRef.current(null);
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL scene once; appearance updates flow through updateAppearance below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.updateAppearance({
      buddyName,
      buddyColor,
      equippedHat,
      themeId,
      playerAvatar,
      sfxEnabled,
    });
  }, [buddyName, buddyColor, equippedHat, themeId, playerAvatar, sfxEnabled]);

  useEffect(() => {
    engineRef.current?.pulseSpeaking(isSpeaking);
  }, [isSpeaking]);

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const pad = stickRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({x: dx, y: dy});
    engineRef.current?.setTouchInput(dx / maxR, dy / maxR);
  };

  const releaseStick = () => {
    stickActiveRef.current = false;
    setKnobOffset({x: 0, y: 0});
    engineRef.current?.setTouchInput(0, 0);
  };

  const handleSubmitTalk = (e: FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || isThinking) return;
    setDraft('');
    onTalk(clean, 'chat');
  };

  const isBowEquipped =
    snap.playerHoldingKind === 'bow' || snap.playerHoldingKind === 'golden_bow';
  const buddyModeLabel =
    snap.buddyMode === 'fetch'
      ? 'Grabbing item'
      : snap.buddyMode === 'stay'
        ? 'Waiting'
        : snap.buddyMode === 'roam'
          ? 'Doing own thing'
          : 'Following';

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Unobstructed Open-World 3D Viewport (zero backdrop-filter over WebGL!) */}
      <div className="relative w-full h-[64dvh] min-h-[420px] max-h-[680px] rounded-[2rem] overflow-hidden border-2 border-[#B7D9EE] bg-[#9CD8FF] shadow-md select-none touch-none">
        <div ref={mountRef} className="w-full h-full" />

        {/* Clean Minimal Top HUD Bar */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/95 border border-[#CFE0EA] px-3 py-1.5 shadow-sm text-xs sm:text-sm font-bold text-[#0D2532]">
            <Compass className="w-4 h-4 text-[#0092AD] shrink-0" />
            <span>{snap.zone}</span>
            <span className="text-[#94A3B8]">·</span>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{backgroundColor: buddyColor}}
            />
            <span className="truncate max-w-[160px]">
              {buddyName}: {buddyModeLabel}
              {snap.buddyHolding ? ` (${snap.buddyHolding})` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {snap.playerHolding && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#EEF9FF] border border-[#9AD2EA] px-3 py-1.5 text-xs sm:text-sm font-extrabold text-[#00617C] shadow-sm">
                <Swords className="w-3.5 h-3.5" />
                <span>{snap.playerHolding}</span>
              </div>
            )}
            <div className="inline-flex items-center gap-1 rounded-2xl bg-[#FFF8DB] border border-[#F2CE54] px-3 py-1.5 text-xs sm:text-sm font-extrabold text-[#7D5700] shadow-sm">
              <Coins className="w-4 h-4 text-[#D99B00]" />
              <span>{coins}</span>
            </div>
          </div>
        </div>

        {/* Loading Progress Overlay */}
        {!snap.isReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#DCEFF9]/92 px-4">
            <div className="rounded-3xl bg-white border-2 border-[#CFE0EA] px-6 py-5 shadow-lg max-w-sm w-full text-center">
              <div className="flex items-center justify-center gap-2 text-[#007B93] font-display text-lg font-extrabold">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>{snap.loadError ? 'Load Issue' : 'Opening Forest World'}</span>
              </div>
              <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[#4B6B7A]">
                {snap.statusLine}
              </p>
              {!snap.loadError && (
                <div className="mt-3 h-2.5 w-full rounded-full bg-[#E5F2F8] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0092AD] transition-[width] duration-200"
                    style={{width: `${Math.max(8, snap.loadProgress)}%`}}
                  />
                </div>
              )}
              <p className="mt-2.5 text-[11px] text-[#6B8796]">
                Loading real characters, forest, weapons &amp; animated wildlife
              </p>
            </div>
          </div>
        )}

        {/* Latest Spoken Line Caption */}
        {snap.isReady && latestLine && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 max-w-[54%] hidden md:block">
            <div className="rounded-2xl bg-white/95 border border-[#CFE0EA] px-4 py-2 text-center shadow-sm">
              <p className="text-xs font-bold text-[#0D2532] line-clamp-2">
                {buddyName}: &ldquo;{latestLine}&rdquo;
              </p>
            </div>
          </div>
        )}

        {/* Touch Joystick + Gameplay Action Buttons */}
        {snap.isReady && (
          <>
            <div
              ref={stickRef}
              onPointerDown={(e) => {
                stickActiveRef.current = true;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                updateStickFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!stickActiveRef.current) return;
                updateStickFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={releaseStick}
              onPointerCancel={releaseStick}
              aria-label="Move joystick"
              className="absolute bottom-5 left-5 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/50 border-2 border-white/85 flex items-center justify-center cursor-pointer"
            >
              <div
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white border-2 border-[#0092AD] shadow-md pointer-events-none"
                style={{transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`}}
              />
            </div>

            <div className="absolute bottom-5 right-5 flex flex-col items-end gap-2">
              {snap.nearbyItem && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    engineRef.current?.triggerPickup();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-2xl bg-[#FACC15] active:scale-95 border-2 border-white text-[#4A3200] font-extrabold text-xs sm:text-sm shadow-md cursor-pointer"
                >
                  <Hand className="w-4 h-4" />
                  <span>Grab {snap.nearbyItem}</span>
                </button>
              )}

              <div className="flex items-center gap-2">
                {snap.playerHolding && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      engineRef.current?.triggerDrop(true);
                    }}
                    className="min-h-[48px] px-3.5 rounded-2xl bg-[#FFF4CC] active:scale-95 border-2 border-white text-[#6A4800] font-extrabold text-xs sm:text-sm shadow-md cursor-pointer"
                  >
                    Drop
                  </button>
                )}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    engineRef.current?.triggerAction();
                  }}
                  className="min-h-[54px] px-4 rounded-2xl bg-[#FF6B5B] active:scale-95 border-2 border-white text-white font-display font-extrabold text-xs sm:text-sm shadow-md cursor-pointer"
                >
                  {isBowEquipped ? 'SHOOT' : snap.playerHolding ? 'SWING' : 'ACTION'}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    engineRef.current?.triggerJump();
                  }}
                  className="w-16 h-16 rounded-full bg-[#0092AD] active:bg-[#00778E] active:scale-95 border-3 border-white text-white font-display font-extrabold text-xs shadow-lg cursor-pointer"
                >
                  JUMP
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Free-Form In-Game Talk Bar (NO premade chat buttons!) */}
      <div className="rounded-2xl bg-white border border-[#DCE8F0] px-3.5 sm:px-4 py-3 shadow-sm">
        <form onSubmit={handleSubmitTalk} className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleListen}
            disabled={isTranscribing || isThinking}
            aria-label={isListening ? 'Stop listening' : `Talk to ${buddyName}`}
            className={`shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-xl border font-bold cursor-pointer transition-colors ${
              isListening
                ? 'bg-[#FF4D6A] border-[#E03552] text-white'
                : 'bg-[#E9F6FC] border-[#B7DCEF] text-[#007B93] hover:bg-[#D7EFFA]'
            }`}
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isListening
                ? 'Listening... say anything!'
                : `Say anything to ${buddyName}...`
            }
            className="flex-1 min-w-0 h-11 rounded-xl bg-[#F4F9FC] border border-[#CFE0EA] px-3.5 text-sm text-[#0D2532] placeholder:text-[#6B8796] focus:outline-none focus:border-[#0092AD]"
          />

          <button
            type="submit"
            disabled={!draft.trim() || isThinking}
            className="shrink-0 inline-flex items-center gap-1.5 h-11 px-4 rounded-xl bg-[#0092AD] disabled:opacity-50 hover:bg-[#00778E] text-white font-display font-bold text-sm cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{isThinking ? '...' : 'Talk'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            aria-label={dockOpen ? 'Hide options' : 'Show options'}
            className="shrink-0 inline-flex items-center justify-center w-10 h-11 rounded-xl text-[#4B6B7A] hover:bg-[#EDF5FA] cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </form>

        {dockOpen && (
          <div className="mt-2.5 pt-2.5 border-t border-[#E6F0F6] flex flex-wrap items-center justify-between gap-2">
            {/* Real Boy / Girl Character Switcher */}
            <div className="inline-flex items-center gap-1 rounded-xl bg-[#F2F7FA] border border-[#DCE8F0] p-1">
              <button
                type="button"
                onClick={() => onChangePlayerAvatar('boy')}
                className={`min-h-[30px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  playerAvatar === 'boy'
                    ? 'bg-[#0092AD] text-white'
                    : 'text-[#3C5C6C] hover:bg-white'
                }`}
              >
                Boy
              </button>
              <button
                type="button"
                onClick={() => onChangePlayerAvatar('girl')}
                className={`min-h-[30px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  playerAvatar === 'girl'
                    ? 'bg-[#EC4899] text-white'
                    : 'text-[#3C5C6C] hover:bg-white'
                }`}
              >
                Girl
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#5C7988]">
              <span className="hidden lg:inline">
                WASD Move · Space Jump · F Grab · G Drop · Enter Swing/Shoot · Drag to Look
              </span>
              <button
                type="button"
                onClick={onToggleSfx}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl border border-[#CFE0EA] text-xs font-bold text-[#0D2532] hover:bg-[#F1F8FC] cursor-pointer"
              >
                {sfxEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#0092AD]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#648291]" />
                )}
              </button>
              <button
                type="button"
                onClick={onOpenShop}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl border border-[#EBC448] bg-[#FFF9E3] text-xs font-bold text-[#7D5700] hover:bg-[#FFF0BD] cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Shop</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
