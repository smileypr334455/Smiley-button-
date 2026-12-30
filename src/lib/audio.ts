import type {Expression, SfxType, VoiceSettings} from '../types';

let sharedAudioCtx: AudioContext | null = null;
let currentBufferSource: AudioBufferSourceNode | null = null;
let persistentAudioEl: HTMLAudioElement | null = null;
let currentObjectUrl: string | null = null;
let audioUnlocked = false;
let activeSpeakSeq = 0;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let mediaSessionInitialized = false;

function ensureMediaSession(): void {
  if (mediaSessionInitialized || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return;
  }
  mediaSessionInitialized = true;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: 'Smiley Buddy',
      artist: 'Voice Companion',
      album: 'Always-On Voice',
      artwork: [
        {src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'},
        {src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png'},
      ],
    });
    navigator.mediaSession.setActionHandler('pause', () => stopAllSpeech());
    navigator.mediaSession.setActionHandler('stop', () => stopAllSpeech());
  } catch {
    // Ignore unsupported MediaSession actions
  }
}

function setMediaPlaybackState(state: 'playing' | 'paused' | 'none'): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = state;
  } catch {
    // Ignore
  }
}

// Tiny valid silent WAV (44 bytes + 1 sample) used to prime HTMLAudioElement on iOS/iPadOS
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

function getPersistentAudioEl(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!persistentAudioEl) {
    const el = new Audio();
    el.setAttribute('playsinline', 'true');
    el.preload = 'auto';
    persistentAudioEl = el;
  }
  return persistentAudioEl;
}

/**
 * Unlocks both Web Audio (AudioContext) and the reusable HTMLAudioElement
 * inside a user gesture so async TTS replies always auto-play reliably on
 * iPhone Safari, iPadOS Safari, and desktop browsers.
 */
export function unlockAudioForIOS(): void {
  if (typeof window === 'undefined') return;

  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!audioUnlocked) {
      try {
        // Play a 1-sample silent buffer to satisfy iOS WebKit Web Audio unlock
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore
      }
    }
  }

  // Prime the single reusable <audio> element once during the first user gesture
  const el = getPersistentAudioEl();
  if (el && !audioUnlocked) {
    audioUnlocked = true;
    const prevSrc = el.src;
    if (!prevSrc) {
      el.src = SILENT_WAV_DATA_URI;
      el.volume = 0.01;
      el.play()
        .then(() => {
          el.pause();
          el.currentTime = 0;
          el.volume = 1;
        })
        .catch(() => {
          el.volume = 1;
          audioUnlocked = false;
        });
    }
  }

  // Warm up speechSynthesis voice list silently (some browsers lazy-load voices)
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // Ignore
    }
  }
}

export function stopAllSpeech(onLevel?: (level: number) => void): void {
  activeSpeakSeq += 1;
  activeUtterance = null;
  if (currentBufferSource) {
    try {
      currentBufferSource.onended = null;
      currentBufferSource.stop();
      currentBufferSource.disconnect();
    } catch {
      // Ignore already stopped source
    }
    currentBufferSource = null;
  }

  if (persistentAudioEl) {
    try {
      persistentAudioEl.pause();
      persistentAudioEl.currentTime = 0;
    } catch {
      // Ignore
    }
  }

  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }

  setMediaPlaybackState('none');
  onLevel?.(0);
}

/** Play playful synthesized cartoon SFX via Web Audio API (zero external downloads). */
export function playCartoonSfx(sfx: SfxType): void {
  if (!sfx || sfx === 'none') return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;

  const makeTone = (
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    gainPeak = 0.14,
    offset = 0,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now + offset);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + offset + duration);
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.linearRampToValueAtTime(gainPeak, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + duration + 0.02);
  };

  switch (sfx) {
    case 'boing':
      makeTone('sine', 190, 560, 0.16, 0.16, 0);
      makeTone('sine', 520, 290, 0.14, 0.12, 0.14);
      makeTone('sine', 300, 480, 0.12, 0.09, 0.25);
      break;
    case 'cheer':
      makeTone('triangle', 440, 554, 0.12, 0.12, 0);
      makeTone('triangle', 554, 659, 0.12, 0.12, 0.09);
      makeTone('triangle', 659, 880, 0.24, 0.14, 0.18);
      break;
    case 'scream':
      makeTone('sawtooth', 480, 1180, 0.18, 0.09, 0);
      makeTone('triangle', 980, 620, 0.22, 0.11, 0.16);
      makeTone('sawtooth', 680, 1280, 0.15, 0.07, 0.34);
      break;
    case 'gasp':
      makeTone('sine', 280, 740, 0.14, 0.13, 0);
      break;
    case 'cry':
      makeTone('sine', 520, 390, 0.22, 0.1, 0);
      makeTone('sine', 440, 320, 0.24, 0.1, 0.24);
      makeTone('sine', 370, 240, 0.32, 0.09, 0.5);
      break;
    case 'sigh':
      makeTone('sine', 380, 145, 0.42, 0.1, 0);
      break;
    case 'grump':
      makeTone('sawtooth', 220, 130, 0.14, 0.07, 0);
      makeTone('sawtooth', 180, 110, 0.18, 0.07, 0.16);
      break;
  }
}

function speakWithBrowserFallback(
  text: string,
  expression: Expression,
  settings: VoiceSettings,
  onSpeakingChange: (speaking: boolean) => void,
  onLevel: (level: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve(false);
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }

    // Strip asterisks or extra punctuation that sounds odd in speech synthesis
    const spokenText = text.replace(/\*[^*]*\*/g, '').replace(/\s+/g, ' ').trim();
    const utter = new SpeechSynthesisUtterance(spokenText || text);

    // Prefer the cleanest, most natural English voices (avoid robotic novelty voices)
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /google us english|samantha|ava|allison|nicky|aaron|alex/i.test(v.name)) ||
      voices.find((v) => v.lang === 'en-US' && !/novelty|bad news|bells|boing|bubbles|cellos|deranged|fred|good news|hysterical|junior|organ|pipe|ralph|trinoids|whisper|zarvox|albert/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) utter.voice = preferred;

    // Gentle, smooth pitch so the backup voice sounds warm instead of weird/chipmunk
    let pitch = 1.08;
    let rate = 1.02;
    if (expression === 'shocked') {
      pitch = 1.18;
      rate = 1.08;
    } else if (expression === 'sad') {
      pitch = 0.94;
      rate = 0.92;
    } else if (expression === 'sigh' || expression === 'mad') {
      pitch = 0.96;
      rate = 0.97;
    } else if (expression === 'excited') {
      pitch = 1.14;
      rate = 1.06;
    }

    // Only nudge pitch gently if user explicitly adjusted sliders in browser mode
    if (settings.voiceMode === 'browser') {
      pitch = Math.min(1.3, Math.max(0.85, settings.browserPitch));
      rate = Math.min(1.25, Math.max(0.85, settings.browserRate));
    }

    utter.pitch = pitch;
    utter.rate = rate;

    // Keep a module reference so iOS Safari / Chromium never garbage-collect mid-speech
    activeUtterance = utter;

    utter.onstart = () => {
      if (activeUtterance !== utter) return;
      onSpeakingChange(true);
      onLevel(0.6);
    };
    utter.onend = () => {
      if (activeUtterance !== utter) return;
      activeUtterance = null;
      onLevel(0);
      onSpeakingChange(false);
      resolve(true);
    };
    utter.onerror = () => {
      if (activeUtterance !== utter) return;
      activeUtterance = null;
      onLevel(0);
      onSpeakingChange(false);
      resolve(false);
    };

    try {
      window.speechSynthesis.speak(utter);
    } catch {
      if (activeUtterance === utter) activeUtterance = null;
      onLevel(0);
      onSpeakingChange(false);
      resolve(false);
    }
  });
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Play WAV bytes via unlocked AudioContext first (best auto-play on iOS/iPadOS/desktop). */
async function playViaWebAudio(
  bytes: Uint8Array,
  seq: number,
  onSpeakingChange: (speaking: boolean) => void,
  onLevel: (level: number) => void,
): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }
  if (ctx.state !== 'running' || seq !== activeSpeakSeq) return false;

  try {
    // Pass a standalone ArrayBuffer copy so decoding never detaches the original bytes
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const buffer = await ctx.decodeAudioData(copy);
    if (seq !== activeSpeakSeq) return true; // Superseded by a newer reply

    return await new Promise<boolean>((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      currentBufferSource = source;

      onSpeakingChange(true);
      onLevel(0.7);

      source.onended = () => {
        if (currentBufferSource === source) {
          currentBufferSource = null;
        }
        if (seq === activeSpeakSeq) {
          onLevel(0);
          onSpeakingChange(false);
        }
        resolve(true);
      };

      source.start(0);
    });
  } catch {
    return false;
  }
}

/** Fallback: play WAV via the single pre-unlocked reusable <audio> element. */
async function playViaPersistentElement(
  bytes: Uint8Array,
  mimeType: string,
  seq: number,
  onSpeakingChange: (speaking: boolean) => void,
  onLevel: (level: number) => void,
): Promise<boolean> {
  const el = getPersistentAudioEl();
  if (!el || seq !== activeSpeakSeq) return false;

  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }

  const blob = new Blob([bytes as unknown as BlobPart], {type: mimeType});
  const url = URL.createObjectURL(blob);
  currentObjectUrl = url;
  el.src = url;
  el.volume = 1;

  return new Promise<boolean>((resolve) => {
    const cleanup = (ok: boolean) => {
      el.onplay = null;
      el.onended = null;
      el.onerror = null;
      if (currentObjectUrl === url) {
        URL.revokeObjectURL(url);
        currentObjectUrl = null;
      }
      if (seq === activeSpeakSeq) {
        onLevel(0);
        onSpeakingChange(false);
      }
      resolve(ok);
    };

    el.onplay = () => {
      if (seq !== activeSpeakSeq) {
        el.pause();
        cleanup(true);
        return;
      }
      onSpeakingChange(true);
      onLevel(0.7);
    };
    el.onended = () => cleanup(true);
    el.onerror = () => cleanup(false);

    el.play().catch(() => cleanup(false));
  });
}

export interface SpeakOptions {
  text: string;
  expression: Expression;
  speechStyle?: string;
  sfx?: SfxType;
  settings: VoiceSettings;
  authToken?: string;
  forcePlay?: boolean;
  onSpeakingChange: (speaking: boolean) => void;
  onLevel: (level: number) => void;
  onFallbackNotice?: (msg: string) => void;
}

export async function speakAsBloop(opts: SpeakOptions): Promise<void> {
  const {
    text,
    expression,
    speechStyle,
    sfx,
    settings,
    authToken,
    forcePlay,
    onSpeakingChange,
    onLevel,
    onFallbackNotice,
  } = opts;

  unlockAudioForIOS();
  stopAllSpeech(onLevel);
  const seq = activeSpeakSeq;

  if (settings.sfxEnabled && sfx && sfx !== 'none') {
    playCartoonSfx(sfx);
  }

  if ((!settings.autoSpeak && !forcePlay) || !text.trim()) {
    onSpeakingChange(false);
    return;
  }

  // Instant browser voice only if user explicitly chose "Browser"
  if (settings.voiceMode === 'browser') {
    await speakWithBrowserFallback(text, expression, settings, onSpeakingChange, onLevel);
    return;
  }

  // Server voice chain: lively unlimited Buddy/Cartoon voice (retries once before ever using browser speech)
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmileyBuddy',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    let data: {audioBase64?: string; mimeType?: string; provider?: string} | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (seq !== activeSpeakSeq) return;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 16000);
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            text,
            style: speechStyle,
            expression,
            voiceMode: settings.voiceMode,
          }),
          signal: controller.signal,
        });
        if (seq !== activeSpeakSeq) return;
        if (!res.ok) {
          throw new Error(`TTS HTTP ${res.status}`);
        }
        const json = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          provider?: string;
        };
        if (!json.audioBase64) {
          throw new Error('No audio returned');
        }
        data = json;
        break;
      } catch (err) {
        if (attempt === 1 || seq !== activeSpeakSeq) throw err;
        await new Promise((r) => window.setTimeout(r, 350));
      } finally {
        clearTimeout(timeoutId);
      }
    }

    if (!data?.audioBase64 || seq !== activeSpeakSeq) return;

    const bytes = base64ToBytes(data.audioBase64);
    const mimeType = data.mimeType || 'audio/wav';

    ensureMediaSession();

    // When backgrounded/locked, prefer persistent <audio> so iOS/iPadOS keeps playback alive via MediaSession
    if (typeof document !== 'undefined' && document.hidden) {
      setMediaPlaybackState('playing');
      const playedElBg = await playViaPersistentElement(bytes, mimeType, seq, onSpeakingChange, onLevel);
      if (playedElBg || seq !== activeSpeakSeq) {
        if (seq === activeSpeakSeq) setMediaPlaybackState('none');
        return;
      }
    }

    setMediaPlaybackState('playing');
    const playedWebAudio = await playViaWebAudio(bytes, seq, onSpeakingChange, onLevel);
    if (playedWebAudio || seq !== activeSpeakSeq) {
      if (seq === activeSpeakSeq) setMediaPlaybackState('none');
      return;
    }

    const playedEl = await playViaPersistentElement(bytes, mimeType, seq, onSpeakingChange, onLevel);
    if (playedEl || seq !== activeSpeakSeq) {
      if (seq === activeSpeakSeq) setMediaPlaybackState('none');
      return;
    }
    setMediaPlaybackState('none');

    const playedBrowser = await speakWithBrowserFallback(
      text,
      expression,
      settings,
      onSpeakingChange,
      onLevel,
    );
    if (!playedBrowser && seq === activeSpeakSeq) {
      onFallbackNotice?.('Tap Play under Smiley’s reply to unlock auto-play voice.');
    }
  } catch {
    if (seq !== activeSpeakSeq) return;
    onFallbackNotice?.('Using backup voice for this reply.');
    await speakWithBrowserFallback(text, expression, settings, onSpeakingChange, onLevel);
  }
}
