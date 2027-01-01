import {useRef, useState} from 'react';
import {
  Camera,
  Eye,
  ImagePlus,
  MonitorOff,
  MonitorUp,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import type {DeviceCapabilities, ScreenObservation} from '../types';

export type MovieSensitivity = 'chill' | 'normal' | 'hype';

interface ScreenPanelProps {
  capabilities: DeviceCapabilities;
  mediaMode: 'none' | 'screen' | 'camera';
  previewVideoRef: React.RefObject<HTMLVideoElement | null>;
  isAnalyzing: boolean;
  autoIntervalSec: number;
  movieMode: boolean;
  movieSensitivity: MovieSensitivity;
  screenError: string | null;
  wasPausedByBackground: boolean;
  observations: ScreenObservation[];
  onStartScreen: () => void;
  onStartCamera: () => void;
  onStopMedia: () => void;
  onLookNow: (note?: string) => void;
  onUploadImage: (file: File, note?: string) => void;
  onChangeInterval: (sec: number) => void;
  onToggleMovieMode: () => void;
  onChangeMovieSensitivity: (sens: MovieSensitivity) => void;
  onAskAboutHistory: () => void;
}

const INTERVAL_OPTIONS = [
  {label: 'Manual', value: 0},
  {label: '8s', value: 8},
  {label: '15s', value: 15},
  {label: '30s', value: 30},
];

const SENSITIVITY_OPTIONS: Array<{label: string; value: MovieSensitivity}> = [
  {label: 'Chill', value: 'chill'},
  {label: 'Normal', value: 'normal'},
  {label: 'Hype', value: 'hype'},
];

export function ScreenPanel({
  capabilities,
  mediaMode,
  previewVideoRef,
  isAnalyzing,
  autoIntervalSec,
  movieMode,
  movieSensitivity,
  screenError,
  wasPausedByBackground,
  observations,
  onStartScreen,
  onStartCamera,
  onStopMedia,
  onLookNow,
  onUploadImage,
  onChangeInterval,
  onToggleMovieMode,
  onChangeMovieSensitivity,
  onAskAboutHistory,
}: ScreenPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onUploadImage(file, note.trim() || undefined);
    setNote('');
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-xl sm:text-2xl font-bold text-[#0D2532]">
          Show Smiley your screen
        </h2>
        <p className="text-sm text-[#496A79] leading-relaxed">
          Share your screen so Smiley can react to games, videos, or whatever you&apos;re up to—and remember what it actually saw.
        </p>
      </div>

      {/* Honest platform notice */}
      {capabilities.platform === 'iphone' && (
        <div className="p-4 rounded-2xl bg-[#FFF6E6] border border-[#F3D8A4] flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#B4690E] shrink-0 mt-0.5" />
          <div className="text-sm text-[#6B4108] space-y-1">
            <p className="font-semibold">iPhone Safari limit</p>
            <p>
              Apple does not allow live screen sharing (<code className="text-xs font-mono">getDisplayMedia</code>) on iPhone browsers. Use{' '}
              <strong>Upload Screenshot</strong> or <strong>Live Camera</strong> below—Smiley reacts the exact same way and remembers what it sees!
            </p>
          </div>
        </div>
      )}

      {capabilities.platform === 'ipad' && (
        <div className="p-4 rounded-2xl bg-[#E9F6FA] border border-[#C6E5EE] text-sm text-[#1E4F61] space-y-1">
          <p className="font-semibold">iPadOS &amp; Stage Manager tip</p>
          <p>
            Screen sharing works best when Smiley stays visible in the foreground or in a Stage Manager window beside another app. If iPadOS suspends the tab, capture pauses gracefully and you can resume in one tap.
          </p>
        </div>
      )}

      {wasPausedByBackground && (
        <div className="p-4 rounded-2xl bg-[#FFF6E6] border border-[#F3D8A4] text-sm text-[#6B4108]">
          Your browser backgrounded or interrupted Smiley, so live screen watching paused safely. Start sharing again whenever you&apos;re ready!
        </div>
      )}

      {screenError && (
        <div className="p-4 rounded-2xl bg-[#FDECEC] border border-[#F5C2C2] text-sm text-[#8F2424]">
          {screenError}
        </div>
      )}

      {typeof window !== 'undefined' &&
        (() => {
          try {
            return window.self !== window.top;
          } catch {
            return true;
          }
        })() &&
        mediaMode === 'none' &&
        !screenError &&
        capabilities.platform !== 'iphone' && (
          <div className="p-3.5 rounded-2xl bg-[#EEF7FB] border border-[#C6E2EE] text-xs text-[#245264]">
            Tip: Inside an embedded preview frame, some browsers block live screen sharing. If clicking <strong>Share screen</strong> doesn&apos;t open the picker, open the app in its own browser tab—or use <strong>Live camera</strong> / <strong>Upload screenshot</strong> right here!
          </div>
        )}

      {/* Action controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {mediaMode === 'screen' ? (
          <button
            type="button"
            onClick={onStopMedia}
            className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#DC2626] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#B91C1C] cursor-pointer"
          >
            <MonitorOff className="w-4 h-4" />
            <span>Stop screen</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartScreen}
            disabled={!capabilities.supportsDisplayMedia}
            className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#0092AD] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#00778E] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <MonitorUp className="w-4 h-4" />
            <span>Share screen</span>
          </button>
        )}

        {mediaMode === 'camera' ? (
          <button
            type="button"
            onClick={onStopMedia}
            className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#DC2626] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#B91C1C] cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Stop camera</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartCamera}
            disabled={!capabilities.supportsGetUserMedia}
            className="min-h-[48px] px-4 py-3 rounded-2xl bg-white border border-[#CFE0EA] text-[#0D2532] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:border-[#0092AD] disabled:opacity-40 cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[#0092AD]" />
            <span>Live camera</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isAnalyzing}
          className="min-h-[48px] px-4 py-3 rounded-2xl bg-white border border-[#CFE0EA] text-[#0D2532] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:border-[#0092AD] disabled:opacity-50 cursor-pointer"
        >
          <ImagePlus className="w-4 h-4 text-[#0092AD]" />
          <span>Upload screenshot</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Optional context note */}
      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Optional note (e.g., 'Look at this boss fight!' or 'Is this scary?')"
        className="w-full min-h-[44px] px-4 rounded-xl bg-white border border-[#D4E4EE] text-sm text-[#0D2532] placeholder:text-[#7B97A6] focus:outline-none focus:border-[#0092AD]"
      />

      {/* Live preview frame */}
      <div className="rounded-3xl bg-[#0D2532] overflow-hidden relative aspect-video flex items-center justify-center">
        <video
          ref={previewVideoRef}
          autoPlay
          muted
          playsInline
          className={`w-full h-full object-contain ${mediaMode === 'none' ? 'hidden' : 'block'}`}
        />
        {mediaMode === 'none' && (
          <div className="text-center px-6 py-8 text-[#B7CFD9] space-y-2">
            <MonitorUp className="w-9 h-9 mx-auto text-[#4DBFD1]" />
            <p className="text-sm font-medium text-white">No live share active</p>
            <p className="text-xs max-w-xs mx-auto">
              Start screen share, open your camera, or upload a screenshot so Smiley can react out loud.
            </p>
          </div>
        )}
      </div>

      {/* Live analyze bar + Movie Auto-React */}
      {mediaMode !== 'none' && (
        <div className="space-y-3 pt-1">
          <div className="rounded-2xl p-4 bg-[#EDF8FC] border border-[#BFE2EE] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={onToggleMovieMode}
                className={`min-h-[42px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  movieMode
                    ? 'bg-[#0092AD] text-white hover:bg-[#00778E]'
                    : 'bg-white border border-[#CFE0EA] text-[#0D2532] hover:border-[#0092AD]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>{movieMode ? 'Movie Auto-React: ON' : 'Movie Auto-React: OFF'}</span>
              </button>

              {movieMode && (
                <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#CFE0EA]">
                  {SENSITIVITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeMovieSensitivity(opt.value)}
                      className={`px-3 py-1.5 min-h-[32px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        movieSensitivity === opt.value
                          ? 'bg-[#0092AD] text-white'
                          : 'text-[#4B6B7A] hover:text-[#0D2532]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="text-xs text-[#2E5E70] leading-relaxed">
              {movieMode
                ? 'Watching your screen & audio! Smiley reacts naturally to cool wallpapers, apps, games, and big movie moments—no need to ask him first.'
                : 'Turn on Movie Auto-React so Smiley comments naturally on cool wallpapers, apps, and movie scenes automatically.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => {
                onLookNow(note.trim() || undefined);
                setNote('');
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0D2532] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#193B4E] disabled:opacity-50 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>{isAnalyzing ? 'Looking closely...' : 'Look right now'}</span>
            </button>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#E7F0F5]">
              <span className="text-xs text-[#4B6B7A] px-2 font-medium">Timer</span>
              {INTERVAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeInterval(opt.value)}
                  className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    autoIntervalSec === opt.value
                      ? 'bg-white text-[#0D2532] shadow-sm'
                      : 'text-[#4B6B7A] hover:text-[#0D2532]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Recent real observations preview */}
      <div className="pt-4 border-t border-[#DCE8F0] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#0D2532]">
            Actually seen ({observations.length})
          </h3>
          {observations.length > 0 && (
            <button
              type="button"
              onClick={onAskAboutHistory}
              className="text-xs font-semibold text-[#00859E] hover:underline cursor-pointer"
            >
              Ask Smiley what happened
            </button>
          )}
        </div>
        {observations.length === 0 ? (
          <p className="text-sm text-[#5C7A89]">
            No screen observations saved yet. Smiley only remembers what it genuinely sees.
          </p>
        ) : (
          <ul className="space-y-3">
            {observations
              .slice()
              .reverse()
              .slice(0, 4)
              .map((obs) => (
                <li
                  key={obs.id}
                  className="flex items-start gap-3 pb-3 border-b border-[#E7F0F5] last:border-b-0"
                >
                  {obs.thumbnail && (
                    <img
                      src={obs.thumbnail}
                      alt="Captured screen thumbnail"
                      referrerPolicy="no-referrer"
                      className="w-20 h-12 rounded-lg object-cover shrink-0 bg-[#E7F0F5]"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0D2532]">{obs.summary}</p>
                    <p className="text-xs text-[#648291] mt-0.5 tabular-nums">
                      {obs.timestamp} · via {obs.source}
                    </p>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}
