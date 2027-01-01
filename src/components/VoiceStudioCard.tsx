import {Check, RotateCcw, Volume2} from 'lucide-react';
import type {VoiceSettings} from '../types';
import {VOICE_PRESETS, getVoicePreset} from '../lib/voiceCatalog';

interface VoiceStudioCardProps {
  voiceSettings: VoiceSettings;
  onUpdateVoice: (patch: Partial<VoiceSettings>) => void;
  onTestVoice: () => void;
  title?: string;
}

export function VoiceStudioCard({
  voiceSettings,
  onUpdateVoice,
  onTestVoice,
  title = 'Goofy Smooth Voices',
}: VoiceStudioCardProps) {
  const activePreset = getVoicePreset(voiceSettings.voicePresetId, voiceSettings.voiceMode);
  const pitch =
    typeof voiceSettings.voicePitch === 'number'
      ? voiceSettings.voicePitch
      : activePreset.defaultPitch;
  const speed =
    typeof voiceSettings.voiceSpeed === 'number'
      ? voiceSettings.voiceSpeed
      : activePreset.defaultSpeed;
  const styleNote = voiceSettings.voiceStyleNote || '';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0D2532]">
            {title}
          </h3>
          <p className="text-xs text-[#5C7A89]">
            Pick a voice and tweak pitch, speed, and goofy vibe!
          </p>
        </div>
        <button
          type="button"
          onClick={onTestVoice}
          className="min-h-[42px] px-4 rounded-xl bg-[#0092AD] hover:bg-[#00778E] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          <Volume2 className="w-4 h-4" />
          <span>Test Voice</span>
        </button>
      </div>

      {/* 8 Goofy Smooth Voice Grid */}
      <div className="grid grid-cols-2 gap-2">
        {VOICE_PRESETS.map((preset) => {
          const active = activePreset.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onUpdateVoice({
                  voicePresetId: preset.id,
                  voiceMode: preset.baseMode,
                  voicePitch: preset.defaultPitch,
                  voiceSpeed: preset.defaultSpeed,
                })
              }
              className={`rounded-2xl border-2 p-2.5 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                active
                  ? 'bg-[#E8F6FB] border-[#0092AD] shadow-sm'
                  : 'bg-[#F8FCFE] border-[#DCE8F0] hover:border-[#8DCDE5]'
              }`}
            >
              <span
                className="w-7 h-7 rounded-xl shrink-0 border-2 border-white shadow-sm flex items-center justify-center mt-0.5"
                style={{backgroundColor: preset.swatch}}
              >
                {active && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-extrabold text-[#0D2532] truncate">
                  {preset.label}
                </span>
                <span className="block text-[10px] font-medium text-[#5C7A89] leading-tight">
                  {preset.tagline}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Editable Pitch & Smooth Speed Sliders */}
      <div className="rounded-2xl bg-[#F4F9FC] border border-[#DCE8F0] p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold text-[#355A6B]">
          <label className="space-y-1">
            <div className="flex justify-between">
              <span>Voice Pitch</span>
              <span className="text-[#007793]">{Math.round(pitch * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.75"
              max="1.35"
              step="0.02"
              value={pitch}
              onChange={(e) => onUpdateVoice({voicePitch: Number(e.target.value)})}
              className="w-full accent-[#0092AD]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between">
              <span>Talk Speed</span>
              <span className="text-[#007793]">{speed.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min="0.8"
              max="1.35"
              step="0.02"
              value={speed}
              onChange={(e) => onUpdateVoice({voiceSpeed: Number(e.target.value)})}
              className="w-full accent-[#0092AD]"
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={styleNote}
            onChange={(e) => onUpdateVoice({voiceStyleNote: e.target.value.slice(0, 80)})}
            maxLength={80}
            placeholder="Extra vibe (e.g. sleepy surfer, giggling squirrel...)"
            aria-label="Custom voice style note"
            className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-white border border-[#CFE0EA] text-xs font-semibold text-[#0D2532] placeholder:text-[#7B97A6] focus:outline-none focus:border-[#0092AD]"
          />
          <button
            type="button"
            onClick={() =>
              onUpdateVoice({
                voicePitch: activePreset.defaultPitch,
                voiceSpeed: activePreset.defaultSpeed,
                voiceStyleNote: '',
              })
            }
            title="Reset voice tweaks"
            className="min-h-[38px] px-2.5 rounded-xl bg-white border border-[#CFE0EA] text-[#496A79] hover:text-[#0D2532] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-[#0D2532]">
        <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[40px]">
          <input
            type="checkbox"
            checked={voiceSettings.autoSpeak}
            onChange={(e) => onUpdateVoice({autoSpeak: e.target.checked})}
            className="w-5 h-5 accent-[#0092AD]"
          />
          <span>Auto-play voice</span>
        </label>
        <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[40px]">
          <input
            type="checkbox"
            checked={voiceSettings.sfxEnabled}
            onChange={(e) => onUpdateVoice({sfxEnabled: e.target.checked})}
            className="w-5 h-5 accent-[#0092AD]"
          />
          <span>Fun sound effects</span>
        </label>
      </div>
    </div>
  );
}
