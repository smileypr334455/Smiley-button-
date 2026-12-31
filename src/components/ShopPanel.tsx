import {useState} from 'react';
import {
  Check,
  Coins,
  Flame,
  Gamepad2,
  Gift,
  Lock,
  Palette,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type {CompanionState} from '../types';
import {
  BUDDY_COLORS,
  HAT_CATALOG,
  ROOM_THEMES,
  SECRET_JOKES,
  getDailyObsession,
  getTodayDateKey,
  sanitizeBuddyName,
} from '../lib/catalog';
import {HatIconSvg} from './HatIconSvg';

interface ShopPanelProps {
  state: CompanionState;
  onSaveBuddyName: (name: string) => void;
  onSelectColor: (hex: string) => void;
  onBuyOrEquipHat: (hatId: string) => void;
  onBuyOrEquipTheme: (themeId: string) => void;
  onClaimDailyStreak: () => void;
  onUnlockJoke: () => void;
  onChatAboutObsession: (obsessionTitle: string) => void;
  onGoPlay: () => void;
}

export function ShopPanel({
  state,
  onSaveBuddyName,
  onSelectColor,
  onBuyOrEquipHat,
  onBuyOrEquipTheme,
  onClaimDailyStreak,
  onUnlockJoke,
  onChatAboutObsession,
  onGoPlay,
}: ShopPanelProps) {
  const [nameInput, setNameInput] = useState(state.buddyName || 'Smiley');
  const [savedFlag, setSavedFlag] = useState(false);

  const obsession = getDailyObsession();
  const todayKey = getTodayDateKey();
  const alreadyClaimed = state.lastCheckInDate === todayKey;
  const nextStreakReward = Math.min(75, 25 + Math.max(0, state.streakCount) * 5);

  const lockedJokes = SECRET_JOKES.filter((j) => !state.unlockedJokes.includes(j.id));
  const unlockedJokeCards = SECRET_JOKES.filter((j) => state.unlockedJokes.includes(j.id));

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeBuddyName(nameInput);
    setNameInput(clean);
    onSaveBuddyName(clean);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Top Economy & Streak Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-[#FFF8DB] border border-[#F2CE54] px-3.5 py-2.5 flex items-center gap-2">
          <Coins className="w-5 h-5 text-[#D99B00] shrink-0" />
          <div>
            <div className="text-[11px] font-bold text-[#9A6F00]">Coins</div>
            <div className="font-display text-lg font-extrabold text-[#6E4D00] leading-none">
              {state.coins}
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-[#FFF0E5] border border-[#F7B98A] px-3.5 py-2.5 flex items-center gap-2">
          <Flame className="w-5 h-5 text-[#EA580C] shrink-0" />
          <div>
            <div className="text-[11px] font-bold text-[#B4460A]">Streak</div>
            <div className="font-display text-lg font-extrabold text-[#7C2D12] leading-none">
              {state.streakCount}d
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-[#E6F6FA] border border-[#A5DFEC] px-3.5 py-2.5 flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#0092AD] shrink-0" />
          <div>
            <div className="text-[11px] font-bold text-[#006F85]">Race Wins</div>
            <div className="font-display text-lg font-extrabold text-[#0D2532] leading-none">
              {state.highScoreWins}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoPlay}
          className="rounded-2xl bg-[#0092AD] hover:bg-[#00778E] text-white px-3 py-2.5 flex items-center justify-center gap-1.5 font-display text-sm font-bold cursor-pointer transition-colors"
        >
          <Gamepad2 className="w-4 h-4" />
          <span>Earn More</span>
        </button>
      </div>

      {/* Daily Wild Obsession & Streak Check-In */}
      <section className="rounded-3xl bg-[#F0F9FF] border-2 border-[#BCE3FA] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#007799]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Today&apos;s Wild Obsession</span>
            </div>
            <h3 className="mt-1 font-display text-xl font-extrabold text-[#0D2532]">
              {obsession.title}
            </h3>
            <p className="mt-1 text-sm text-[#496A79]">{obsession.greetingLine}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={alreadyClaimed}
            onClick={onClaimDailyStreak}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-bold transition-colors ${
              alreadyClaimed
                ? 'bg-[#E3F5EB] border border-[#96D9B4] text-[#0D6B48] cursor-default'
                : 'bg-[#F59E0B] hover:bg-[#D97706] text-white cursor-pointer'
            }`}
          >
            {alreadyClaimed ? (
              <>
                <Check className="w-4 h-4" />
                <span>Claimed Today!</span>
              </>
            ) : (
              <>
                <Gift className="w-4 h-4" />
                <span>Daily Check-In (+{nextStreakReward} coins)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChatAboutObsession(obsession.title)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border-2 border-[#BCE3FA] text-sm font-bold text-[#006F85] hover:bg-[#E4F4FE] cursor-pointer"
          >
            <span>Talk About It</span>
          </button>
        </div>
      </section>

      {/* Customize Buddy Name & Color */}
      <section className="rounded-3xl bg-white border border-[#DCE8F0] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="w-5 h-5 text-[#0092AD]" />
          <h3 className="font-display text-lg font-extrabold text-[#0D2532]">
            Name &amp; Color
          </h3>
        </div>

        <form onSubmit={handleRenameSubmit} className="flex gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            maxLength={18}
            placeholder="Pick a fun name..."
            aria-label="Buddy name"
            className="flex-1 min-w-0 min-h-[46px] px-3.5 rounded-xl bg-[#F7FBFD] border-2 border-[#CFE0EA] text-sm font-bold text-[#0D2532] focus:outline-none focus:border-[#0092AD]"
          />
          <button
            type="submit"
            className="min-h-[46px] px-4 rounded-xl bg-[#0092AD] hover:bg-[#00778E] text-white text-sm font-bold shrink-0 cursor-pointer"
          >
            {savedFlag ? 'Saved!' : 'Save'}
          </button>
        </form>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
          {BUDDY_COLORS.map((color) => {
            const active = state.buddyColor.toLowerCase() === color.hex.toLowerCase();
            return (
              <button
                key={color.id}
                type="button"
                title={color.name}
                aria-label={`Set color to ${color.name}`}
                onClick={() => onSelectColor(color.hex)}
                className={`group flex flex-col items-center gap-1 p-1.5 rounded-2xl border-2 transition-all cursor-pointer ${
                  active ? 'border-[#0D2532] bg-[#F0F7FB]' : 'border-transparent hover:border-[#CFE0EA]'
                }`}
              >
                <span
                  className="w-8 h-8 rounded-full shadow-inner border-2 border-white flex items-center justify-center"
                  style={{backgroundColor: color.hex}}
                >
                  {active && <Check className="w-4 h-4 text-white stroke-[3]" />}
                </span>
                <span className="text-[10px] font-bold text-[#4B6B7A] truncate max-w-full">
                  {color.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Silly Hats Shop */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-extrabold text-[#0D2532]">
            Silly Hats Shop
          </h3>
          <span className="text-xs font-semibold text-[#5C7A89]">
            Worn on stage &amp; in 3D Playroom!
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {HAT_CATALOG.map((hat) => {
            const owned = state.ownedHats.includes(hat.id);
            const equipped = state.equippedHat === hat.id;
            const canAfford = state.coins >= hat.price;
            return (
              <div
                key={hat.id}
                className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                  equipped
                    ? 'bg-[#E6F8F0] border-[#118C5F]'
                    : 'bg-[#F9FCFE] border-[#DCE8F0]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#DCE8F0] flex items-center justify-center shrink-0">
                      <HatIconSvg hatId={hat.id} className="w-10 h-10" />
                    </div>
                    {!owned && (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#8A6200] bg-[#FFF4CC] px-2 py-0.5 rounded-lg">
                        <Coins className="w-3 h-3" />
                        {hat.price}
                      </span>
                    )}
                    {equipped && (
                      <span className="text-[11px] font-extrabold text-[#0D6B48]">Wearing</span>
                    )}
                  </div>
                  <div className="mt-1.5 font-display text-sm font-extrabold text-[#0D2532]">
                    {hat.name}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#5C7A89]">
                    {hat.tagline}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!owned && !canAfford}
                  onClick={() => onBuyOrEquipHat(hat.id)}
                  className={`min-h-[38px] w-full rounded-xl text-xs font-bold transition-colors ${
                    equipped
                      ? 'bg-[#118C5F] text-white cursor-default'
                      : owned
                        ? 'bg-[#0092AD] hover:bg-[#00778E] text-white cursor-pointer'
                        : canAfford
                          ? 'bg-[#F59E0B] hover:bg-[#D97706] text-white cursor-pointer'
                          : 'bg-[#E5EDF2] text-[#7B93A0] cursor-not-allowed'
                  }`}
                >
                  {equipped ? 'Equipped' : owned ? 'Wear Hat' : `Buy (${hat.price})`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Infinite 3D Backgrounds Shop */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-[#0D2532]">
            Backgrounds &amp; Worlds
          </h3>
          <span className="text-xs font-semibold text-[#5C7A89]">
            {ROOM_THEMES.length} skies to unlock
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ROOM_THEMES.map((theme) => {
            const owned = state.ownedThemes.includes(theme.id);
            const equipped = state.equippedTheme === theme.id;
            const canAfford = state.coins >= theme.price;
            return (
              <div
                key={theme.id}
                className={`rounded-2xl border-2 p-3 flex items-center gap-3 ${
                  equipped ? 'bg-[#E6F8F0] border-[#118C5F]' : 'bg-[#F9FCFE] border-[#DCE8F0]'
                }`}
              >
                <div
                  className="w-12 h-12 rounded-xl border-2 border-white shadow-sm shrink-0"
                  style={{background: theme.swatch}}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-sm font-extrabold text-[#0D2532] truncate">
                    {theme.name}
                  </div>
                  <div className="text-[11px] text-[#5C7A89] truncate">{theme.tagline}</div>
                </div>
                <button
                  type="button"
                  disabled={!owned && !canAfford}
                  onClick={() => onBuyOrEquipTheme(theme.id)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-bold shrink-0 ${
                    equipped
                      ? 'bg-[#118C5F] text-white cursor-default'
                      : owned
                        ? 'bg-[#0092AD] hover:bg-[#00778E] text-white cursor-pointer'
                        : canAfford
                          ? 'bg-[#F59E0B] hover:bg-[#D97706] text-white cursor-pointer'
                          : 'bg-[#E5EDF2] text-[#7B93A0] cursor-not-allowed'
                  }`}
                >
                  {equipped ? 'Active' : owned ? 'Use' : `${theme.price}c`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Secret Collectible Joke Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-[#0D2532]">
            Secret Joke Cards ({unlockedJokeCards.length}/{SECRET_JOKES.length})
          </h3>
          {lockedJokes.length > 0 && (
            <button
              type="button"
              disabled={state.coins < 15}
              onClick={onUnlockJoke}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:bg-[#E5EDF2] disabled:text-[#7B93A0] text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Unlock Random (15c)</span>
            </button>
          )}
        </div>

        {unlockedJokeCards.length === 0 ? (
          <p className="rounded-2xl bg-[#F6FAFD] border border-[#DCE8F0] px-4 py-3 text-sm text-[#5C7A89]">
            Unlock silly collectible joke cards with coins you earn from talking or racing!
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {unlockedJokeCards.map((j) => (
              <div
                key={j.id}
                className="rounded-2xl bg-[#F8F5FF] border border-[#DDD6FE] px-4 py-3"
              >
                <div className="text-xs font-extrabold text-[#6D28D9]">{j.title}</div>
                <div className="mt-0.5 text-sm font-bold text-[#0D2532]">{j.setup}</div>
                <div className="mt-0.5 text-sm text-[#4C1D95]">{j.punchline}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
