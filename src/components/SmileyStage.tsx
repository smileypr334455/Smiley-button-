import type {Expression, PlacedRoomItem} from '../types';
import {MonitorUp, Camera, PictureInPicture2, Square, X} from 'lucide-react';
import {BuddyRoom3D} from './BuddyRoom3D';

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
  roomItems?: PlacedRoomItem[];
  onChangeRoomItems?: (items: PlacedRoomItem[]) => void;
}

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
  roomItems = [],
  onChangeRoomItems,
}: SmileyStageProps) {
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
      <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-[#496A79] mb-3">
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

      {/* Simple customizable 3D Room with real GLB furniture — no tiny circle trapping Smiley! */}
      <BuddyRoom3D
        buddyName={buddyName}
        buddyColor={buddyColor}
        equippedHat={equippedHat}
        expression={expression}
        isSpeaking={isSpeaking}
        isListening={isListening}
        roomItems={roomItems}
        onChangeRoomItems={onChangeRoomItems || (() => {})}
        onPoke={onPoke}
        compact={compact}
      />

      {/* Spoken line bubble right beneath the room */}
      <div className="mt-4 w-full max-w-md px-2 text-center">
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
              {!isListening && !isThinking && `Tap ${buddyName} to poke · Tap Room to add shelves`}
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
