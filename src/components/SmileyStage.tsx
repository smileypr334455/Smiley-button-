import type {Expression} from '../types';
import {MonitorUp, Camera, PictureInPicture2, Square, X} from 'lucide-react';
import {getBuddyColorOption, getHatById} from '../lib/catalog';

interface SmileyStageProps {
  expression: Expression;
  moodLabel: string;
  currentActivity: string;
  isSpeaking: boolean;
  isThinking: boolean;
  isListening: boolean;
  audioLevel: number;
  latestLine: string;
  activeMediaMode: 'none' | 'screen' | 'camera';
  activePreviewStream: MediaStream | null;
  onPoke: () => void;
  onStopSpeaking: () => void;
  onOpenScreen: () => void;
  isPipActive?: boolean;
  onTogglePip?: () => void;
  compact?: boolean;
  buddyName?: string;
  buddyColor?: string;
  equippedHat?: string;
}

// Map each emotion to the cleaned user-uploaded animated GIF / PNG
const EXPRESSION_MEDIA: Record<Expression, {src: string; alt: string}> = {
  happy: {src: '/smiley/happy.png', alt: 'Smiley smiling happily'},
  excited: {src: '/smiley/excited.gif', alt: 'Smiley looking excited and cheerful'},
  idle: {src: '/smiley/idle.gif', alt: 'Smiley blinking and chilling'},
  sad: {src: '/smiley/sad.gif', alt: 'Smiley looking sad and crying'},
  shocked: {src: '/smiley/shocked.gif', alt: 'Smiley shocked and screaming'},
  sigh: {src: '/smiley/sigh.gif', alt: 'Smiley sighing with a puff of air'},
  mad: {src: '/smiley/sigh.gif', alt: 'Smiley playfully annoyed and grumpy'},
};

const EXPRESSION_HALO: Record<Expression, string> = {
  happy: 'bg-[#DFF6FA]',
  excited: 'bg-[#D6F5FA]',
  idle: 'bg-[#E5F4F8]',
  sad: 'bg-[#E4EEF6]',
  shocked: 'bg-[#FFF0E0]',
  sigh: 'bg-[#E8F1F5]',
  mad: 'bg-[#FDE8E8]',
};

export function SmileyStage({
  expression,
  moodLabel,
  currentActivity,
  isSpeaking,
  isThinking,
  isListening,
  latestLine,
  activeMediaMode,
  onPoke,
  onStopSpeaking,
  onOpenScreen,
  isPipActive = false,
  onTogglePip,
  compact = false,
  buddyName = 'Smiley',
  buddyColor = '#0CA4FD',
  equippedHat = 'none',
}: SmileyStageProps) {
  const media = EXPRESSION_MEDIA[expression] || EXPRESSION_MEDIA.happy;
  const halo = EXPRESSION_HALO[expression] || EXPRESSION_HALO.happy;
  const colorOpt = getBuddyColorOption(buddyColor);
  const hat = getHatById(equippedHat);

  const statusText = isThinking
    ? 'Thinking...'
    : isSpeaking
      ? 'Speaking'
      : isListening
        ? 'Listening'
        : moodLabel;

  return (
    <div className="flex flex-col items-center justify-center w-full select-none">
      {/* Subtle unboxed status line */}
      <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-[#496A79] mb-3 sm:mb-4">
        <span className="font-semibold text-[#0D2532]">{buddyName}</span>
        <span aria-hidden="true">·</span>
        <span className="font-medium text-[#0D2532]">{statusText}</span>
        <span aria-hidden="true">·</span>
        <span className="truncate max-w-[160px] sm:max-w-xs">{currentActivity}</span>
        {activeMediaMode !== 'none' && (
          <>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenScreen}
              className="inline-flex items-center gap-1 text-[#00859E] font-medium hover:underline cursor-pointer"
            >
              {activeMediaMode === 'camera' ? (
                <Camera className="w-3.5 h-3.5" />
              ) : (
                <MonitorUp className="w-3.5 h-3.5" />
              )}
              <span>Watching {activeMediaMode}</span>
            </button>
          </>
        )}
      </div>

      {/* Main focal character stage — plays user's original animated expressions untouched */}
      <button
        type="button"
        onClick={onPoke}
        aria-label={`Tap ${buddyName} to poke and trigger a goofy reaction`}
        style={{
          borderColor: colorOpt.hex,
          boxShadow: `0 12px 32px -12px ${colorOpt.hex}55`,
        }}
        className={`relative flex items-center justify-center rounded-full border-4 transition-colors duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0092AD] ${halo} ${
          isListening ? 'ring-4 ring-[#00B8D4]/50' : ''
        } ${
          compact
            ? 'w-[228px] h-[228px] sm:w-[270px] sm:h-[270px]'
            : 'w-[250px] h-[250px] sm:w-[320px] sm:h-[320px] lg:w-[368px] lg:h-[368px]'
        }`}
      >
        {equippedHat !== 'none' && (
          <span
            aria-label={`Wearing ${hat.name}`}
            title={hat.name}
            className="absolute -top-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full bg-white border-2 border-[#DCE8F0] px-2.5 py-0.5 shadow-sm text-lg leading-none"
          >
            <span>{hat.emoji}</span>
          </span>
        )}
        <div className="relative z-10 flex items-center justify-center w-[92%] h-[92%]">
          <img
            src={media.src}
            alt={`${buddyName} ${media.alt.replace(/^Smiley\s+/i, '')}`}
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain drop-shadow-[0_14px_26px_rgba(0,106,130,0.18)]"
          />
        </div>
      </button>

      {/* Spoken line bubble right beneath Smiley */}
      <div className="mt-4 sm:mt-6 w-full max-w-md px-2 text-center">
        <p className="font-display text-base sm:text-lg lg:text-xl font-semibold leading-snug text-[#0D2532] text-balance">
          &ldquo;{latestLine}&rdquo;
        </p>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5 min-h-[34px]">
          {isSpeaking ? (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0D2532] bg-white border border-[#D4E4EE] hover:bg-[#EAF4FA] cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop voice</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-[#648291]">
              {!isListening && !isThinking && `Tap ${buddyName} to poke`}
            </span>
          )}

          {onTogglePip && (
            <button
              type="button"
              onClick={onTogglePip}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                isPipActive
                  ? 'bg-[#E6F8F0] border-[#118C5F] text-[#0D6B48]'
                  : 'bg-white/95 border-[#CFE0EA] text-[#0D2532] hover:border-[#0092AD]'
              }`}
            >
              {isPipActive ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>Close float</span>
                </>
              ) : (
                <>
                  <PictureInPicture2 className="w-3.5 h-3.5 text-[#0092AD]" />
                  <span>Float window</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
