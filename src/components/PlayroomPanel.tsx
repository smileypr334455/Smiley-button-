import {useEffect, useRef, useState} from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Play,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {Expression, SfxType} from '../types';
import {PlayroomEngine, type PlayroomSnapshot} from '../lib/playroomEngine';
import {getHatById} from '../lib/catalog';

interface PlayroomPanelProps {
  buddyName: string;
  buddyColor: string;
  equippedHat: string;
  themeId: string;
  coins: number;
  sfxEnabled: boolean;
  highScoreWaffles: number;
  highScoreWins: number;
  onToggleSfx: () => void;
  onOpenShop: () => void;
  onReaction: (text: string, expression: Expression, sfx: SfxType) => void;
  onMatchFinish: (result: {
    winner: 'player' | 'buddy' | 'tie';
    playerScore: number;
    buddyScore: number;
    playerWaffles: number;
    playerPickles: number;
    coinsEarned: number;
  }) => void;
}

export function PlayroomPanel({
  buddyName,
  buddyColor,
  equippedHat,
  themeId,
  coins,
  sfxEnabled,
  highScoreWaffles,
  highScoreWins,
  onToggleSfx,
  onOpenShop,
  onReaction,
  onMatchFinish,
}: PlayroomPanelProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PlayroomEngine | null>(null);
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickActiveRef = useRef(false);
  const [knobOffset, setKnobOffset] = useState({x: 0, y: 0});
  const [dockOpen, setDockOpen] = useState(true);
  const [lastReward, setLastReward] = useState<number | null>(null);

  const onReactionRef = useRef(onReaction);
  const onMatchFinishRef = useRef(onMatchFinish);
  onReactionRef.current = onReaction;
  onMatchFinishRef.current = onMatchFinish;

  const [snap, setSnap] = useState<PlayroomSnapshot>({
    phase: 'idle',
    timeLeft: 45,
    playerScore: 0,
    buddyScore: 0,
    playerWaffles: 0,
    playerPickles: 0,
    winner: null,
    statusLine: 'Tap Start Race to jump in!',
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
      sfxEnabled,
      onSnapshot: (s) => setSnap(s),
      onReaction: (text, expr, sfx) => onReactionRef.current(text, expr, sfx),
      onFinish: (res) => {
        setLastReward(res.coinsEarned);
        onMatchFinishRef.current(res);
      },
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount engine once; appearance updates flow through updateAppearance below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.updateAppearance({
      buddyName,
      buddyColor,
      equippedHat,
      themeId,
      sfxEnabled,
    });
  }, [buddyName, buddyColor, equippedHat, themeId, sfxEnabled]);

  const handleStart = () => {
    setLastReward(null);
    engineRef.current?.startRace();
  };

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

  const hat = getHatById(equippedHat);

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Unobstructed 3D viewport (no backdrop-filter over WebGL!) */}
      <div className="relative w-full h-[64dvh] min-h-[400px] max-h-[680px] rounded-[2rem] overflow-hidden border-2 border-[#B7D9EE] bg-[#9CD8FF] shadow-md select-none touch-none">
        <div ref={mountRef} className="w-full h-full" />

        {/* Clean minimal top score bar */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-2xl bg-white/95 border border-[#CFE0EA] px-3 py-1.5 shadow-sm">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{backgroundColor: buddyColor.toLowerCase() === '#ff5d73' ? '#14C998' : '#FF5D73'}}
            />
            <span className="text-xs sm:text-sm font-extrabold text-[#0D2532]">
              You: {snap.playerScore}
            </span>
            <span className="text-[#94A3B8]">·</span>
            <span className="w-3 h-3 rounded-full shrink-0" style={{backgroundColor: buddyColor}} />
            <span className="text-xs sm:text-sm font-extrabold text-[#0D2532] truncate max-w-[110px]">
              {buddyName}: {snap.buddyScore}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-2xl bg-white/95 border border-[#CFE0EA] px-3 py-1.5 text-xs sm:text-sm font-extrabold text-[#0D2532] shadow-sm tabular-nums">
              {snap.timeLeft}s
            </div>
            <div className="hidden sm:inline-flex items-center gap-1 rounded-2xl bg-[#FFF8DB] border border-[#F2CE54] px-3 py-1.5 text-xs sm:text-sm font-extrabold text-[#7D5700] shadow-sm">
              <Coins className="w-4 h-4 text-[#D99B00]" />
              <span>{coins}</span>
            </div>
          </div>
        </div>

        {/* Center Start CTA when idle */}
        {snap.phase === 'idle' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-14 px-4">
            <div className="pointer-events-auto flex flex-col items-center gap-2.5 rounded-3xl bg-white/95 border-2 border-[#CFE0EA] px-6 py-4 shadow-lg max-w-sm text-center">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0D2532]">
                Bouncy Waffle Race!
              </h2>
              <p className="text-xs sm:text-sm text-[#4B6B7A]">
                Race {buddyName} for golden waffles (+1) &amp; hit cyan jump pads to catch flying pickles (+2)!
              </p>
              <button
                type="button"
                onClick={handleStart}
                className="mt-1 inline-flex items-center gap-2 min-h-[48px] px-7 rounded-2xl bg-[#0092AD] hover:bg-[#00778E] active:scale-[0.98] text-white font-display text-base font-bold cursor-pointer shadow-sm"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Start Race</span>
              </button>
              <p className="text-[11px] font-semibold text-[#648291]">
                Move: WASD / Arrows or Thumb Pad · Jump: Space
              </p>
            </div>
          </div>
        )}

        {/* Race Finished card */}
        {snap.phase === 'finished' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
            <div className="pointer-events-auto rounded-3xl bg-white/98 border-2 border-[#CFE0EA] px-6 py-5 shadow-xl max-w-sm w-full text-center">
              <div className="text-3xl mb-1">
                {snap.winner === 'player' ? '🏆' : snap.winner === 'tie' ? '🤝' : '🎉'}
              </div>
              <h2 className="font-display text-2xl font-extrabold text-[#0D2532]">
                {snap.winner === 'player'
                  ? 'You Won!'
                  : snap.winner === 'tie'
                    ? 'Epic Tie!'
                    : `${buddyName} Wins!`}
              </h2>
              <p className="mt-1 text-sm font-bold text-[#4B6B7A]">
                You {snap.playerScore} — {buddyName} {snap.buddyScore}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-bold">
                <div className="rounded-xl bg-[#FFF6D6] py-2 text-[#855A00]">
                  🧇 {snap.playerWaffles} waffles
                </div>
                <div className="rounded-xl bg-[#EDF8DF] py-2 text-[#3F6B0A]">
                  🥒 {snap.playerPickles} pickles
                </div>
                <div className="rounded-xl bg-[#E4F7FB] py-2 text-[#006F85]">
                  +{lastReward ?? 0} coins
                </div>
              </div>
              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center gap-2 min-h-[46px] px-5 rounded-2xl bg-[#0092AD] hover:bg-[#00778E] text-white font-display font-bold text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Rematch!</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="inline-flex items-center gap-2 min-h-[46px] px-4 rounded-2xl bg-[#FFF4CC] border border-[#EBC448] text-[#7D5700] font-bold text-sm cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Shop</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* On-screen mobile/iPad controls during active race */}
        {snap.phase === 'playing' && (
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
              className="absolute bottom-5 left-5 w-28 h-28 rounded-full bg-white/45 border-2 border-white/80 flex items-center justify-center cursor-pointer"
            >
              <div
                className="w-12 h-12 rounded-full bg-white border-2 border-[#0092AD] shadow-md pointer-events-none"
                style={{transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`}}
              />
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                engineRef.current?.triggerJump();
              }}
              className="absolute bottom-7 right-6 w-20 h-20 rounded-full bg-[#0092AD] active:bg-[#00778E] active:scale-95 border-4 border-white text-white font-display font-extrabold text-sm shadow-lg cursor-pointer"
            >
              JUMP
            </button>
          </>
        )}
      </div>

      {/* Collapsible compact bottom dock */}
      <div className="rounded-2xl bg-white border border-[#DCE8F0] px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2 text-xs sm:text-sm text-[#4B6B7A]">
            <span className="text-base" aria-hidden="true">
              {hat.emoji}
            </span>
            <span className="truncate font-semibold text-[#0D2532]">{snap.statusLine}</span>
          </div>
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold text-[#4B6B7A] hover:bg-[#EDF5FA] shrink-0 cursor-pointer"
          >
            <span>{dockOpen ? 'Hide' : 'Controls'}</span>
            {dockOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>

        {dockOpen && (
          <div className="mt-3 pt-3 border-t border-[#E6F0F6] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#4B6B7A]">
              <span className="rounded-lg bg-[#F0F7FB] px-2.5 py-1">Best Waffles: {highScoreWaffles}</span>
              <span className="rounded-lg bg-[#F0F7FB] px-2.5 py-1">Wins: {highScoreWins}</span>
              <span className="sm:hidden inline-flex items-center gap-1 rounded-lg bg-[#FFF8DB] px-2.5 py-1 text-[#7D5700]">
                <Coins className="w-3.5 h-3.5" />
                {coins}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleSfx}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-[#CFE0EA] text-xs font-bold text-[#0D2532] hover:bg-[#F1F8FC] cursor-pointer"
              >
                {sfxEnabled ? <Volume2 className="w-4 h-4 text-[#0092AD]" /> : <VolumeX className="w-4 h-4 text-[#648291]" />}
                <span>{sfxEnabled ? 'SFX On' : 'SFX Off'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenShop}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#FFF4CC] border border-[#EBC448] text-xs font-bold text-[#7D5700] hover:bg-[#FFECA8] cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Hats &amp; Colors</span>
              </button>
              {snap.phase !== 'idle' && (
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#0092AD] text-white text-xs font-bold hover:bg-[#00778E] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
