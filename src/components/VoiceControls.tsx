import {useRef, useState} from 'react';
import {Mic, MicOff, Radio, Send, Volume2, VolumeX} from 'lucide-react';
import type {DeviceCapabilities} from '../types';

interface VoiceControlsProps {
  disabled: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  autoSpeak: boolean;
  handsFreeOn: boolean;
  liveTranscript: string;
  capabilities: DeviceCapabilities;
  onSendText: (text: string, source?: 'chat' | 'voice', reactionHint?: string) => void;
  onToggleListen: () => void;
  onToggleHandsFree: () => void;
  onToggleAutoSpeak: () => void;
}

const QUICK_PROMPTS: Array<{label: string; text: string; hint?: string; tint: string}> = [
  {
    label: 'Play Roblox',
    text: "Let's play Roblox right now!",
    hint: 'React like a funny stubborn friend—complain playfully or ask to pick next!',
    tint: 'bg-[#E5F5FC] text-[#005E78] border-[#BCE3F2]',
  },
  {
    label: 'Movie Night',
    text: 'Pick a movie for us to watch together!',
    hint: 'Share a fresh cheeky opinion, maybe disagree playfully, and rate snacks out of 11!',
    tint: 'bg-[#FFF3E3] text-[#8C4C00] border-[#F6D5A8]',
  },
  {
    label: 'Jumpscare!',
    text: 'BOO!! A giant spooky monster just popped out!',
    hint: 'Scream dramatically with shocked face!',
    tint: 'bg-[#FDECEC] text-[#9A2525] border-[#F5C5C5]',
  },
  {
    label: "I'm Sad",
    text: 'Something sad happened and I feel sad.',
    hint: 'React warmly and dramatically cry with them or cheer them up (match their age!).',
    tint: 'bg-[#ECF0FA] text-[#304A8A] border-[#C9D6F4]',
  },
  {
    label: 'Tell a Joke',
    text: 'Tell me your funniest goofy joke!',
    hint: 'Tell one short super silly kid-friendly joke!',
    tint: 'bg-[#E8F8F0] text-[#116847] border-[#BDE6D2]',
  },
];

export function VoiceControls({
  disabled,
  isListening,
  isTranscribing,
  autoSpeak,
  handsFreeOn,
  liveTranscript,
  capabilities,
  onSendText,
  onToggleListen,
  onToggleHandsFree,
  onToggleAutoSpeak,
}: VoiceControlsProps) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || disabled) return;
    setDraft('');
    onSendText(text, 'chat');
  };

  const canUseMic =
    capabilities.supportsSpeechRecognition ||
    (capabilities.supportsGetUserMedia && capabilities.supportsMediaRecorder);

  return (
    <div className="w-full space-y-3">
      {/* Big friendly quick-tap talk button for little kids */}
      <button
        type="button"
        onClick={onToggleListen}
        disabled={!canUseMic || isTranscribing}
        aria-label={isListening ? 'Tap when done talking' : 'Tap to talk to Smiley'}
        className={`w-full min-h-[58px] rounded-2xl px-5 font-display text-lg font-extrabold inline-flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-45 active:scale-[0.98] shadow-sm ${
          isListening
            ? 'bg-[#DC2626] text-white'
            : 'bg-[#0092AD] hover:bg-[#00778E] text-white'
        }`}
      >
        {isListening ? (
          <>
            <MicOff className="w-6 h-6 shrink-0" />
            <span>{isTranscribing ? 'Listening...' : 'Tap when done talking!'}</span>
          </>
        ) : (
          <>
            <Mic className="w-6 h-6 shrink-0" />
            <span>{isTranscribing ? 'Hearing your words...' : 'Tap to Talk to Smiley!'}</span>
          </>
        )}
      </button>

      {/* Always-On hands-free voice toggle */}
      {canUseMic && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onToggleHandsFree}
            className={`w-full min-h-[46px] px-4 rounded-2xl border-2 text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98] ${
              handsFreeOn
                ? 'bg-[#E6F8F0] border-[#118C5F] text-[#0D6B48]'
                : 'bg-white border-[#D4E4EE] text-[#285063] hover:border-[#0092AD]'
            }`}
          >
            <Radio className={`w-4 h-4 shrink-0 ${handsFreeOn ? 'text-[#118C5F]' : 'text-[#0092AD]'}`} />
            <span>
              {handsFreeOn
                ? 'Voice Mode ON — Tap to Turn Off'
                : 'Keep Voice Always On (Hands-Free)'}
            </span>
          </button>
          {handsFreeOn && (
            <p className="text-xs text-[#4C6D7D] text-center px-2">
              {capabilities.isIOS
                ? 'Stays on until you tap Turn Off. Smiley’s voice keeps playing if you leave the app; iPhone/iPad pauses the mic while hidden and resumes the moment you return.'
                : 'Stays on until you tap Turn Off—Smiley keeps listening after every reply and keeps playing in the background.'}
            </p>
          )}
        </div>
      )}

      {/* Live voice feedback row */}
      {(isListening || isTranscribing) && (
        <div className="px-4 py-2.5 rounded-2xl bg-[#E3F6FA] text-sm font-semibold text-[#005F73] text-center">
          {isTranscribing
            ? 'Got it! Thinking super fast...'
            : liveTranscript
              ? `"${liveTranscript}"`
              : 'Go ahead, I’m listening!'}
        </div>
      )}

      {/* Chunky colorful quick-play buttons */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 clean-scroll">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp.label}
            type="button"
            disabled={disabled}
            onClick={() => onSendText(qp.text, 'chat', qp.hint)}
            className={`shrink-0 whitespace-nowrap px-4 py-2.5 min-h-[44px] rounded-2xl border-2 text-sm font-bold active:scale-[0.97] disabled:opacity-50 transition-all cursor-pointer ${qp.tint}`}
          >
            {qp.label}
          </button>
        ))}
      </div>

      {/* Simple type box */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={disabled}
          placeholder="Or type here..."
          className="flex-1 min-w-0 min-h-[52px] px-4 rounded-2xl bg-white border-2 border-[#D4E4EE] text-base text-[#0D2532] placeholder:text-[#7B97A6] focus:outline-none focus:border-[#0092AD] disabled:opacity-60"
        />

        <button
          type="button"
          onClick={onToggleAutoSpeak}
          aria-label={autoSpeak ? 'Mute Smiley voice' : 'Unmute Smiley voice'}
          title={autoSpeak ? 'Voice on' : 'Voice muted'}
          className="min-w-[52px] min-h-[52px] rounded-2xl flex items-center justify-center bg-white border-2 border-[#D4E4EE] text-[#355A6B] hover:border-[#0092AD] cursor-pointer shrink-0"
        >
          {autoSpeak ? <Volume2 className="w-5 h-5 text-[#0092AD]" /> : <VolumeX className="w-5 h-5" />}
        </button>

        <button
          type="submit"
          disabled={disabled || !draft.trim()}
          aria-label="Send message"
          className="min-w-[56px] min-h-[52px] rounded-2xl flex items-center justify-center bg-[#0D2532] text-white hover:bg-[#193B4E] disabled:opacity-35 transition-all cursor-pointer shrink-0 active:scale-[0.96]"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}
