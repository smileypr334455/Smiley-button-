import {Check, LogOut, Minus, Volume2, X} from 'lucide-react';
import type {DeviceCapabilities, UserProfile, VoiceSettings} from '../types';
import {PWAInstallButton} from './PWAInstallButton';

interface DeviceGuidePanelProps {
  user: UserProfile;
  capabilities: DeviceCapabilities;
  voiceSettings: VoiceSettings;
  onUpdateVoice: (patch: Partial<VoiceSettings>) => void;
  onUpdateBirthYear: (year: number) => void;
  onSignOut: () => void;
  onTestVoice: () => void;
}

const CURRENT_YEAR = new Date().getFullYear();
const BIRTH_YEARS = Array.from({length: 98}, (_, i) => CURRENT_YEAR - 2 - i);

function describeTone(age: number): string {
  if (age <= 6) return 'Super sweet, gentle, and simple words';
  if (age <= 9) return 'Silly, friendly, and light goofy teasing';
  if (age <= 12) return 'Cheeky best-friend banter and playful roasts';
  return 'Witty cartoon roommate energy and strong opinions';
}

export function DeviceGuidePanel({
  user,
  capabilities,
  voiceSettings,
  onUpdateVoice,
  onUpdateBirthYear,
  onSignOut,
  onTestVoice,
}: DeviceGuidePanelProps) {
  const platformLabel =
    capabilities.platform === 'iphone'
      ? 'iPhone'
      : capabilities.platform === 'ipad'
        ? 'iPad'
        : capabilities.platform === 'android'
          ? 'Android'
          : 'Desktop';

  const statusRow = (label: string, state: 'yes' | 'partial' | 'no', detail: string) => (
    <li className="flex items-start gap-3 py-3 border-b border-[#E5EFF4] last:border-b-0">
      <span className="mt-0.5 shrink-0">
        {state === 'yes' && <Check className="w-4 h-4 text-[#0E8A5D]" aria-label="Supported" />}
        {state === 'partial' && <Minus className="w-4 h-4 text-[#B4690E]" aria-label="Limited" />}
        {state === 'no' && <X className="w-4 h-4 text-[#B83232]" aria-label="Not supported" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-[#0D2532]">{label}</p>
          <span className="text-xs text-[#607E8D] shrink-0">
            {state === 'yes' ? 'Supported' : state === 'partial' ? 'Limited' : 'Unavailable'}
          </span>
        </div>
        <p className="text-xs text-[#4D6D7D] mt-0.5 leading-relaxed">{detail}</p>
      </div>
    </li>
  );

  return (
    <div className="space-y-7">
      {/* Kid Account Card */}
      <section className="space-y-3 pb-5 border-b border-[#DCE8F0]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0D2532]">{user.username}</h2>
            <p className="text-sm text-[#496A79] mt-0.5">
              Age {user.age} · {describeTone(user.age)}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[44px] px-4 rounded-xl border border-[#F0CACA] bg-[#FDECEC] text-[#8F2424] text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#FADADA] cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-[#496A79]">Birth year (changes how Smiley talks)</span>
          <select
            value={user.birthYear}
            onChange={(e) => onUpdateBirthYear(Number(e.target.value))}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#F7FBFD] border-2 border-[#D4E4EE] text-sm font-semibold text-[#0D2532] focus:outline-none focus:border-[#0092AD] cursor-pointer"
          >
            {BIRTH_YEARS.map((y) => (
              <option key={y} value={y}>
                {y} ({CURRENT_YEAR - y} years old)
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* Voice customization */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#0D2532]">Smiley&apos;s voice</h3>
          <button
            type="button"
            onClick={onTestVoice}
            className="min-h-[42px] px-4 rounded-xl bg-white border-2 border-[#CFE0EA] text-xs font-bold text-[#0D2532] inline-flex items-center gap-1.5 hover:border-[#0092AD] cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#0092AD]" />
            <span>Test voice</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-[#E7F0F5]">
          {(
            [
              {id: 'buddy', label: 'Buddy (Consistent)'},
              {id: 'cartoon', label: 'Cartoon (Consistent)'},
              {id: 'ai', label: 'AI Voice (Limited)'},
              {id: 'browser', label: 'Browser (Offline)'},
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateVoice({voiceMode: opt.id})}
              className={`py-2.5 px-2.5 text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[44px] ${
                voiceSettings.voiceMode === opt.id
                  ? 'bg-white text-[#0D2532] shadow-sm'
                  : 'text-[#4B6B7A] hover:text-[#0D2532]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-[#4C6D7D] leading-relaxed">
          {voiceSettings.voiceMode === 'ai'
            ? 'Google limits the free AI voice to a few lines per day—once full, it switches to Buddy automatically. Pick Buddy or Cartoon for a voice that never changes.'
            : voiceSettings.voiceMode === 'browser'
              ? 'Uses your device’s built-in offline voice.'
              : 'Uses the same crisp, lively voice on every reply with no daily limit or sudden voice switching.'}
        </p>

        <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-[#0D2532]">
          <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={voiceSettings.autoSpeak}
              onChange={(e) => onUpdateVoice({autoSpeak: e.target.checked})}
              className="w-5 h-5 accent-[#0092AD]"
            />
            <span>Auto-play voice</span>
          </label>
          <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={voiceSettings.sfxEnabled}
              onChange={(e) => onUpdateVoice({sfxEnabled: e.target.checked})}
              className="w-5 h-5 accent-[#0092AD]"
            />
            <span>Fun sound effects</span>
          </label>
        </div>

        {voiceSettings.voiceMode === 'browser' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <label className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#496A79]">
                <span>Goofy pitch</span>
                <span className="tabular-nums font-medium">{voiceSettings.browserPitch.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={2}
                step={0.05}
                value={voiceSettings.browserPitch}
                onChange={(e) => onUpdateVoice({browserPitch: Number(e.target.value)})}
                className="w-full accent-[#0092AD]"
              />
            </label>
            <label className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#496A79]">
                <span>Speed</span>
                <span className="tabular-nums font-medium">{voiceSettings.browserRate.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={1.5}
                step={0.05}
                value={voiceSettings.browserRate}
                onChange={(e) => onUpdateVoice({browserRate: Number(e.target.value)})}
                className="w-full accent-[#0092AD]"
              />
            </label>
          </div>
        )}
      </section>

      {/* Honest live capability checklist */}
      <section className="space-y-2 pt-4 border-t border-[#DCE8F0]">
        <h3 className="text-sm font-bold text-[#0D2532]">
          Device info ({platformLabel} · {capabilities.browser}
          {capabilities.isStandalone ? ' · App' : ''})
        </h3>
        <ul>
          {statusRow(
            'Free chat & goofy voice',
            'yes',
            'Uses the fast free-tier chat model and Smiley’s original voice, with a free unlimited backup voice if the daily AI voice limit fills up.',
          )}
          {statusRow(
            'Microphone talking',
            capabilities.supportsSpeechRecognition
              ? 'yes'
              : capabilities.supportsGetUserMedia && capabilities.supportsMediaRecorder
                ? 'partial'
                : 'no',
            capabilities.supportsSpeechRecognition
              ? 'Ready to tap and talk right away.'
              : 'Records a quick voice clip fallback when live mic text is unavailable.',
          )}
          {statusRow(
            'Always-on & background voice',
            capabilities.isIOS ? 'partial' : 'yes',
            capabilities.isIOS
              ? 'Hands-free mode stays on until you turn it off, keeps Smiley’s current reply playing on the lock screen, and resumes listening as soon as you return (Apple blocks background mics in Safari/PWAs).'
              : 'Hands-free mode stays on until you turn it off, keeps the screen awake, and plays audio in the background with media controls.',
          )}
          {statusRow(
            'Floating mini window (Picture-in-Picture)',
            capabilities.isIOS ? 'partial' : 'yes',
            capabilities.isIOS
              ? 'Tap Float Window to pop Smiley Buddy into a small FaceTime-style square that stays on screen when you leave the app (works on iPhone/iPad Safari 16+; tap the square to return and talk).'
              : 'Tap Float Window to pop Smiley Buddy into a mini window that floats above other apps and tabs.',
          )}
          {statusRow(
            'Live screen sharing (getDisplayMedia)',
            capabilities.supportsDisplayMedia
              ? capabilities.platform === 'ipad'
                ? 'partial'
                : 'yes'
              : 'no',
            capabilities.platform === 'iphone'
              ? 'Not supported by Apple on iPhone Safari. Use Upload Screenshot or Live Camera instead!'
              : capabilities.platform === 'ipad'
                ? 'Works while visible in the foreground or Stage Manager; pauses safely if backgrounded.'
                : 'Full browser screen, window, or tab sharing supported.',
          )}
        </ul>
      </section>

      {/* Install PWA */}
      <section className="pt-4 border-t border-[#DCE8F0] space-y-3">
        <h3 className="text-sm font-bold text-[#0D2532]">Save Smiley Buddy to Home Screen</h3>
        <PWAInstallButton />
        {capabilities.isStandalone && (
          <p className="text-xs font-medium text-[#0E8A5D]">
            Smiley Buddy is already installed on your device!
          </p>
        )}
      </section>
    </div>
  );
}
