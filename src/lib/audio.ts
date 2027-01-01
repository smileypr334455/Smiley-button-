import type {Expression, SfxType, VoiceSettings} from '../types';
import {getVoicePreset} from './voiceCatalog';

let sharedAudioCtx: AudioContext | null = null;
let currentBufferSource: AudioBufferSourceNode | null = null;
let streamSources: AudioBufferSourceNode[] = [];
let persistentAudioEl: HTMLAudioElement | null = null;
let currentObjectUrl: string | null = null;
let currentFetchAbort: AbortController | null = null;
let levelTimerId: number | null = null;
let audioUnlocked = false;
let activeSpeakSeq = 0;
let mediaSessionInitialized = false;
let pinnedFallbackVoiceURI: Partial<Record<'boy' | 'girl', string>> = {};
let quotaNoticeShown = false;

function ensureMediaSession(): void {
  if (mediaSessionInitialized || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return;
  }
  mediaSessionInitialized = true;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: 'Smiley Buddy',
      artist: 'Voice Companion',
      album: 'Locked Voice',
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
 * Unlocks both Web Audio and the reusable HTMLAudioElement inside a user
 * gesture so async TTS replies auto-play smoothly on iPhone, iPad, and desktop.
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

  const el = getPersistentAudioEl();
  if (el && !audioUnlocked) {
    audioUnlocked = true;
    if (!el.src) {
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
}

function clearLevelTimer(): void {
  if (levelTimerId !== null) {
    clearInterval(levelTimerId);
    levelTimerId = null;
  }
}

function startLevelPulse(seq: number, onLevel: (level: number) => void): void {
  clearLevelTimer();
  let t = 0;
  levelTimerId = window.setInterval(() => {
    if (seq !== activeSpeakSeq) {
      clearLevelTimer();
      return;
    }
    t += 0.35;
    const lvl = 0.45 + Math.abs(Math.sin(t * 2.1)) * 0.4 + Math.random() * 0.12;
    onLevel(Math.min(1, lvl));
  }, 85);
}

/** Immediately cancel any pending TTS request and stop active audio (zero overlap!). */
export function stopAllSpeech(onLevel?: (level: number) => void): void {
  activeSpeakSeq += 1;
  clearLevelTimer();

  if (currentFetchAbort) {
    try {
      currentFetchAbort.abort();
    } catch {
      // Ignore
    }
    currentFetchAbort = null;
  }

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

  if (streamSources.length > 0) {
    for (const s of streamSources) {
      try {
        s.onended = null;
        s.stop();
        s.disconnect();
      } catch {
        // Ignore already stopped source
      }
    }
    streamSources = [];
  }

  if (persistentAudioEl) {
    try {
      persistentAudioEl.onplay = null;
      persistentAudioEl.onended = null;
      persistentAudioEl.onerror = null;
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

/** Soft reusable warm master bus so cartoon Foley always sounds clean, round, and broadcast-warm (never harsh/AI-buzzy). */
function getCartoonMaster(ctx: AudioContext): AudioNode {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3800, ctx.currentTime);
  lp.Q.setValueAtTime(0.7, ctx.currentTime);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-16, ctx.currentTime);
  comp.knee.setValueAtTime(18, ctx.currentTime);
  comp.ratio.setValueAtTime(4, ctx.currentTime);
  comp.attack.setValueAtTime(0.004, ctx.currentTime);
  comp.release.setValueAtTime(0.14, ctx.currentTime);
  lp.connect(comp);
  comp.connect(ctx.destination);
  return lp;
}

function makeNoiseBuffer(ctx: AudioContext, duration: number, pink = false): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (pink) {
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2 + w * 0.12) * 2.2;
    } else {
      d[i] = w;
    }
  }
  return buf;
}

/** Play a classic woody xylophone/glockenspiel mallet chime (fundamental + struck overtone). */
function playMalletNote(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  peak = 0.16,
  metallic = false,
): void {
  const fOsc = ctx.createOscillator();
  const fGain = ctx.createGain();
  fOsc.type = 'sine';
  fOsc.frequency.setValueAtTime(freq, start);
  fGain.gain.setValueAtTime(0.0001, start);
  fGain.gain.linearRampToValueAtTime(peak, start + 0.004);
  fGain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  fOsc.connect(fGain).connect(dest);
  fOsc.start(start);
  fOsc.stop(start + dur + 0.02);

  // Classic wooden marimba (3.0x) or bright glockenspiel (2.756x) ping!
  const oOsc = ctx.createOscillator();
  const oGain = ctx.createGain();
  oOsc.type = 'sine';
  oOsc.frequency.setValueAtTime(freq * (metallic ? 2.756 : 3.0), start);
  oGain.gain.setValueAtTime(0.0001, start);
  oGain.gain.linearRampToValueAtTime(peak * (metallic ? 0.36 : 0.28), start + 0.002);
  oGain.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.38);
  oOsc.connect(oGain).connect(dest);
  oOsc.start(start);
  oOsc.stop(start + dur * 0.42 + 0.02);
}

/** Play a breathy classic cartoon slide-whistle swoop. */
function playSlideWhistle(
  ctx: AudioContext,
  dest: AudioNode,
  fStart: number,
  fEnd: number,
  start: number,
  dur: number,
  peak = 0.14,
  vibHz = 0,
  vibDepth = 0,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(fStart, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(80, fEnd), start + dur);

  if (vibHz > 0 && vibDepth > 0) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(vibHz, start);
    lfoGain.gain.setValueAtTime(vibDepth, start);
    lfo.connect(lfoGain).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + dur + 0.03);
  }

  // Gentle air breath texture layered under the pure whistle
  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, dur, true);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(fStart, start);
  bp.frequency.exponentialRampToValueAtTime(Math.max(120, fEnd), start + dur);
  bp.Q.setValueAtTime(5.5, start);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(peak * 0.32, start);
  nGain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.015);
  gain.gain.setValueAtTime(peak * 0.9, start + dur * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  osc.connect(gain).connect(dest);
  noise.connect(bp).connect(nGain).connect(dest);
  osc.start(start);
  osc.stop(start + dur + 0.03);
  noise.start(start);
  noise.stop(start + dur + 0.03);
}

/** Play clean goofy classic cartoon SFX (Tom & Jerry / Hanna-Barbera Foley style via Web Audio). */
export function playCartoonSfx(sfx: SfxType): void {
  if (!sfx || sfx === 'none') return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const out = getCartoonMaster(ctx);

  switch (sfx) {
    case 'boing': {
      // Classic coiled bedspring / jaw-harp BOI-OI-OING!
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(245, now + 0.56);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(24, now);
      lfo.frequency.exponentialRampToValueAtTime(11, now + 0.56);
      lfoGain.gain.setValueAtTime(150, now);
      lfoGain.gain.exponentialRampToValueAtTime(16, now + 0.56);
      lfo.connect(lfoGain).connect(osc.frequency);

      const bp = ctx.createBiquadFilter();
      bp.type = 'peaking';
      bp.frequency.setValueAtTime(680, now);
      bp.Q.setValueAtTime(2.4, now);
      bp.gain.setValueAtTime(8, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

      osc.connect(bp).connect(gain).connect(out);
      lfo.start(now);
      osc.start(now);
      lfo.stop(now + 0.6);
      osc.stop(now + 0.6);
      break;
    }
    case 'cheer': {
      // Upbeat cartoon xylophone run + bright glockenspiel ding!
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, idx) => {
        playMalletNote(ctx, out, f, now + idx * 0.055, idx === notes.length - 1 ? 0.42 : 0.16, 0.15, idx >= 3);
      });
      break;
    }
    case 'scream': {
      // Classic cartoon startled slide-whistle panic swoop with frantic wobble + tiny woodblock knock!
      playMalletNote(ctx, out, 980, now, 0.045, 0.12, false);
      playSlideWhistle(ctx, out, 460, 1420, now, 0.24, 0.15, 22, 65);
      playSlideWhistle(ctx, out, 1360, 720, now + 0.24, 0.22, 0.12, 18, 45);
      break;
    }
    case 'gasp': {
      // Crisp cartoon double-take "BLOOP!" + eyebrow-raise slide chirp
      playSlideWhistle(ctx, out, 380, 1060, now, 0.13, 0.15);
      playMalletNote(ctx, out, 1180, now + 0.1, 0.09, 0.09, false);
      break;
    }
    case 'cry': {
      // Classic sad cartoon muted-trombone "wah, wah, wah-waaaaah"
      const segs: Array<[number, number, number, number]> = [
        [311, 293, 0, 0.22],
        [293, 277, 0.24, 0.22],
        [277, 250, 0.48, 0.46],
      ];
      for (const [f0, f1, off, dur] of segs) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f0, now + off);
        osc.frequency.linearRampToValueAtTime(f1, now + off + dur);
        const formant = ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(920, now + off);
        formant.frequency.exponentialRampToValueAtTime(420, now + off + dur);
        formant.Q.setValueAtTime(3.2, now + off);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + off);
        g.gain.linearRampToValueAtTime(0.18, now + off + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + off + dur);
        osc.connect(formant).connect(g).connect(out);
        osc.start(now + off);
        osc.stop(now + off + dur + 0.03);
      }
      break;
    }
    case 'sigh': {
      // Gentle cartoon slide-whistle deflation + warm breathy exhale
      playSlideWhistle(ctx, out, 480, 175, now, 0.42, 0.11);
      break;
    }
    case 'grump': {
      // Funny muffled cartoon tuba "bomp-bomp"
      const hits: Array<[number, number, number]> = [
        [146, 112, 0],
        [124, 92, 0.17],
      ];
      for (const [f0, f1, off] of hits) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f0, now + off);
        osc.frequency.exponentialRampToValueAtTime(f1, now + off + 0.14);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(380, now + off);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + off);
        g.gain.linearRampToValueAtTime(0.28, now + off + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.16);
        osc.connect(lp).connect(g).connect(out);
        osc.start(now + off);
        osc.stop(now + off + 0.18);
      }
      break;
    }
  }
}

/** Crisp papery crayon/pencil scratch stroke for Smiley's clipboard writing. */
export function playPencilScribble(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;
  const out = getCartoonMaster(ctx);
  const dur = 0.075;
  const src = ctx.createBufferSource();
  src.buffer = makeNoiseBuffer(ctx, dur, true);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1900 + Math.random() * 1100, now);
  filter.frequency.linearRampToValueAtTime(2400 + Math.random() * 700, now + dur);
  filter.Q.setValueAtTime(3.2, now);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.09, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter).connect(gain).connect(out);
  src.start(now);
}

/** Clean Hanna-Barbera zip/whoosh whistle when flipping the clipboard or tossing a prop. */
export function playWhooshSfx(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;
  const out = getCartoonMaster(ctx);
  playSlideWhistle(ctx, out, 280, 920, now, 0.14, 0.11);
  const air = ctx.createBufferSource();
  air.buffer = makeNoiseBuffer(ctx, 0.18, true);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(420, now);
  bp.frequency.exponentialRampToValueAtTime(2100, now + 0.15);
  bp.Q.setValueAtTime(1.8, now);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.11, now + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  air.connect(bp).connect(g).connect(out);
  air.start(now);
}

/** Hollow cartoon cheek-pop / bottle-plop when a prop magically pops in. */
export function playPopSfx(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;
  const out = getCartoonMaster(ctx);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(290, now);
  osc.frequency.exponentialRampToValueAtTime(860, now + 0.065);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
  osc.connect(gain).connect(out);
  osc.start(now);
  osc.stop(now + 0.09);
}

/** Gentle sleepy cartoon snore-whistle when Smiley curls up on his pillow. */
export function playSnoreSfx(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;
  const out = getCartoonMaster(ctx);
  // Soft falling pillow puff + rising goofy cartoon "zzz-wheee" whistle
  playSlideWhistle(ctx, out, 210, 420, now, 0.34, 0.075, 16, 12);
  playSlideWhistle(ctx, out, 460, 220, now + 0.38, 0.36, 0.06);
}

/** Comedic tiny chair creak + soft cushion plop when Smiley sits down. */
export function playChairSitSfx(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;
  const out = getCartoonMaster(ctx);
  // Little cushion "fwoomp!"
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(175, now);
  osc.frequency.exponentialRampToValueAtTime(72, now + 0.14);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.22, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(g).connect(out);
  osc.start(now);
  osc.stop(now + 0.18);
  // Tiny playful wood squeak right after
  playSlideWhistle(ctx, out, 620, 490, now + 0.1, 0.08, 0.06, 28, 18);
}

/** Sparkling classic cartoon idea chimes (great for clipboard reveal / magic moments). */
export function playSparkleSfx(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;
  const out = getCartoonMaster(ctx);
  const freqs = [1046.5, 1318.5, 1568, 2093];
  freqs.forEach((f, i) => {
    playMalletNote(ctx, out, f, now + i * 0.048, 0.28, 0.085, true);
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

async function playViaWebAudio(
  bytes: Uint8Array,
  seq: number,
  onSpeakingChange: (speaking: boolean) => void,
  onLevel: (level: number) => void,
  voicePitch = 1.0,
  voiceSpeed = 1.0,
): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }
  if (ctx.state !== 'running' || seq !== activeSpeakSeq) return false;

  try {
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const buffer = await ctx.decodeAudioData(copy);
    if (seq !== activeSpeakSeq) return true;

    return await new Promise<boolean>((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const safeRate = Math.max(0.8, Math.min(1.35, voiceSpeed));
      const safePitch = Math.max(0.75, Math.min(1.35, voicePitch));
      source.playbackRate.value = safeRate;
      if (Math.abs(safePitch - 1) > 0.015) {
        const cents = Math.round(1200 * Math.log2(safePitch));
        source.detune.value = Math.max(-500, Math.min(500, cents));
      }
      source.connect(ctx.destination);
      currentBufferSource = source;

      onSpeakingChange(true);
      startLevelPulse(seq, onLevel);

      source.onended = () => {
        if (currentBufferSource === source) {
          currentBufferSource = null;
        }
        if (seq === activeSpeakSeq) {
          clearLevelTimer();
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
        clearLevelTimer();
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
      startLevelPulse(seq, onLevel);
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

async function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length > 0) return immediate;
  return await new Promise<SpeechSynthesisVoice[]>((resolve) => {
    const timer = window.setTimeout(() => {
      resolve(window.speechSynthesis.getVoices());
    }, 350);
    const onChanged = () => {
      clearTimeout(timer);
      window.speechSynthesis.removeEventListener?.('voiceschanged', onChanged);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', onChanged);
  });
}

function pickPinnedFallbackVoice(mode: 'boy' | 'girl', voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const savedUri = pinnedFallbackVoiceURI[mode];
  if (savedUri) {
    const found = voices.find((v) => v.voiceURI === savedUri);
    if (found) return found;
  }

  const enVoices = voices.filter((v) => /^en/i.test(v.lang));
  const pool = enVoices.length ? enVoices : voices;
  const preferred =
    mode === 'girl'
      ? pool.find((v) =>
          /samantha|aria|jenny|zira|victoria|karen|tessa|allison|ava|natural|female/i.test(v.name),
        ) || pool[0]
      : pool.find((v) =>
          /daniel|alex|david|guy|fred|thomas|oliver|aaron|natural|male/i.test(v.name),
        ) || pool[0];

  if (preferred) pinnedFallbackVoiceURI[mode] = preferred.voiceURI;
  return preferred || null;
}

async function playPinnedDeviceVoice(
  text: string,
  expression: Expression,
  mode: 'boy' | 'girl',
  seq: number,
  onSpeakingChange: (speaking: boolean) => void,
  onLevel: (level: number) => void,
  voicePitch = 1.0,
  voiceSpeed = 1.0,
): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  const voices = await waitForVoices();
  if (seq !== activeSpeakSeq) return true;
  return new Promise<boolean>((resolve) => {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voice = pickPinnedFallbackVoice(mode, voices);
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang || 'en-US';
      const basePitch = (mode === 'girl' ? 1.12 : 1.0) * Math.max(0.75, Math.min(1.35, voicePitch));
      const exprPitch =
        expression === 'excited'
          ? 0.08
          : expression === 'shocked'
            ? 0.12
            : expression === 'sad'
              ? -0.08
              : expression === 'mad'
                ? -0.04
                : 0;
      utter.pitch = Math.max(0.7, Math.min(1.45, basePitch + exprPitch));
      const exprRate = expression === 'excited' ? 1.06 : expression === 'sad' ? 0.94 : 1.0;
      utter.rate = Math.max(0.78, Math.min(1.35, exprRate * Math.max(0.8, Math.min(1.35, voiceSpeed))));

      utter.onstart = () => {
        if (seq !== activeSpeakSeq) {
          window.speechSynthesis.cancel();
          resolve(true);
          return;
        }
        onSpeakingChange(true);
        startLevelPulse(seq, onLevel);
      };
      utter.onend = () => {
        if (seq === activeSpeakSeq) {
          clearLevelTimer();
          onLevel(0);
          onSpeakingChange(false);
        }
        resolve(true);
      };
      utter.onerror = () => {
        if (seq === activeSpeakSeq) {
          clearLevelTimer();
          onLevel(0);
          onSpeakingChange(false);
        }
        resolve(false);
      };
      window.speechSynthesis.speak(utter);
    } catch {
      resolve(false);
    }
  });
}

async function playViaTtsStream(opts: {
  text: string;
  expression: Expression;
  speechStyle?: string;
  voiceMode: 'boy' | 'girl';
  voicePresetId: string;
  voiceStyleNote?: string;
  voicePitch: number;
  voiceSpeed: number;
  headers: Record<string, string>;
  seq: number;
  onSpeakingChange: (speaking: boolean) => void;
  onLevel: (level: number) => void;
}): Promise<boolean> {
  const {
    text,
    expression,
    speechStyle,
    voiceMode,
    voicePresetId,
    voiceStyleNote,
    voicePitch,
    voiceSpeed,
    headers,
    seq,
    onSpeakingChange,
    onLevel,
  } = opts;
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }
  if (ctx.state !== 'running') return false;

  const controller = new AbortController();
  currentFetchAbort = controller;
  const timeoutId = window.setTimeout(() => controller.abort(), 6500);
  let started = false;

  try {
    const res = await fetch('/api/tts/stream', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        text,
        style: speechStyle,
        expression,
        voiceMode,
        voicePresetId,
        voiceStyleNote,
      }),
      signal: controller.signal,
    });
    if (seq !== activeSpeakSeq) return true;
    if (!res.ok) return false;

    const audioFormat = res.headers.get('X-Audio-Format') || '';
    if (audioFormat !== 'pcm16') {
      // Cached complete WAV returned immediately!
      const buf = await res.arrayBuffer();
      if (seq !== activeSpeakSeq) return true;
      if (buf.byteLength < 64) return false;
      ensureMediaSession();
      setMediaPlaybackState('playing');
      return await playViaWebAudio(new Uint8Array(buf), seq, onSpeakingChange, onLevel, voicePitch, voiceSpeed);
    }

    if (!res.body) return false;
    const sampleRate = Number(res.headers.get('X-Sample-Rate') || '24000') || 24000;
    const reader = res.body.getReader();
    let carry = new Uint8Array(0);
    let nextPlayAt = ctx.currentTime + 0.04;
    const safeRate = Math.max(0.8, Math.min(1.35, voiceSpeed));
    const safePitch = Math.max(0.75, Math.min(1.35, voicePitch));
    const pitchCents = Math.abs(safePitch - 1) > 0.015 ? Math.max(-500, Math.min(500, Math.round(1200 * Math.log2(safePitch)))) : 0;

    while (true) {
      const {done, value} = await reader.read();
      if (seq !== activeSpeakSeq) {
        try {
          await reader.cancel();
        } catch {
          // Ignore
        }
        return true;
      }
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      const merged = new Uint8Array(carry.byteLength + value.byteLength);
      merged.set(carry, 0);
      merged.set(value, carry.byteLength);
      const usableLen = merged.byteLength - (merged.byteLength % 2);
      carry = merged.slice(usableLen);
      if (usableLen < 2) continue;

      const sampleCount = usableLen / 2;
      const view = new DataView(merged.buffer, merged.byteOffset, usableLen);
      const audioBuf = ctx.createBuffer(1, sampleCount, sampleRate);
      const ch = audioBuf.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        ch[i] = view.getInt16(i * 2, true) / 32768;
      }

      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.playbackRate.value = safeRate;
      if (pitchCents !== 0) {
        src.detune.value = pitchCents;
      }
      src.connect(ctx.destination);
      const startAt = Math.max(ctx.currentTime + 0.01, nextPlayAt);
      src.start(startAt);
      nextPlayAt = startAt + audioBuf.duration / (safeRate * Math.pow(2, pitchCents / 1200));
      streamSources.push(src);

      src.onended = () => {
        streamSources = streamSources.filter((s) => s !== src);
      };

      if (!started) {
        started = true;
        ensureMediaSession();
        setMediaPlaybackState('playing');
        onSpeakingChange(true);
        startLevelPulse(seq, onLevel);
      }
    }

    if (!started) return false;

    // Wait cleanly until the final scheduled PCM chunk finishes playing
    const waitMs = Math.max(0, (nextPlayAt - ctx.currentTime) * 1000);
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, waitMs + 30);
    });
    if (seq === activeSpeakSeq) {
      clearLevelTimer();
      onLevel(0);
      onSpeakingChange(false);
      setMediaPlaybackState('none');
    }
    return true;
  } catch {
    if (started) {
      if (seq === activeSpeakSeq) {
        clearLevelTimer();
        onLevel(0);
        onSpeakingChange(false);
        setMediaPlaybackState('none');
      }
      return true;
    }
    return false;
  } finally {
    clearTimeout(timeoutId);
    if (currentFetchAbort === controller) {
      currentFetchAbort = null;
    }
  }
}

/**
 * Locked-voice TTS playback.
 * Streams raw PCM first for near-instant speech startup (~0.5–1s), falling back
 * to cached/unary /api/tts with the EXACT SAME locked Boy or Girl voice profile.
 */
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

  const preset = getVoicePreset(settings.voicePresetId, settings.voiceMode);
  const lockedVoiceMode: 'boy' | 'girl' = preset.baseMode;
  const voicePitch =
    typeof settings.voicePitch === 'number' && Number.isFinite(settings.voicePitch)
      ? Math.max(0.75, Math.min(1.35, settings.voicePitch))
      : preset.defaultPitch;
  const voiceSpeed =
    typeof settings.voiceSpeed === 'number' && Number.isFinite(settings.voiceSpeed)
      ? Math.max(0.8, Math.min(1.35, settings.voiceSpeed))
      : preset.defaultSpeed;
  const voiceStyleNote =
    typeof settings.voiceStyleNote === 'string' ? settings.voiceStyleNote.trim().slice(0, 80) : '';

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmileyBuddy',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    // Fast path: progressive streaming PCM (starts speaking on the very first chunk!)
    if (typeof document === 'undefined' || !document.hidden) {
      const streamed = await playViaTtsStream({
        text,
        expression,
        speechStyle,
        voiceMode: lockedVoiceMode,
        voicePresetId: preset.id,
        voiceStyleNote,
        voicePitch,
        voiceSpeed,
        headers,
        seq,
        onSpeakingChange,
        onLevel,
      });
      if (streamed || seq !== activeSpeakSeq) return;
    }

    let data: {audioBase64?: string; mimeType?: string; provider?: string; voice?: string} | null =
      null;

    // Fallback: unary /api/tts with the EXACT SAME locked voice preset
    let quotaHit = false;
    let retryHours = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      if (seq !== activeSpeakSeq) return;
      const controller = new AbortController();
      currentFetchAbort = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            text,
            style: speechStyle,
            expression,
            voiceMode: lockedVoiceMode,
            voicePresetId: preset.id,
            voiceStyleNote,
          }),
          signal: controller.signal,
        });
        if (seq !== activeSpeakSeq) return;
        if (res.status === 429) {
          quotaHit = true;
          const errJson = (await res.json().catch(() => ({}))) as {retryAfterSec?: number};
          if (errJson.retryAfterSec && errJson.retryAfterSec >= 60) {
            const hrs = Math.max(1, Math.round(errJson.retryAfterSec / 3600));
            retryHours = errJson.retryAfterSec >= 3600 ? ` (~${hrs}h)` : ` (~${Math.ceil(errJson.retryAfterSec / 60)}m)`;
          }
          break;
        }
        if (!res.ok) {
          throw new Error(`TTS HTTP ${res.status}`);
        }
        const json = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          provider?: string;
          voice?: string;
        };
        if (!json.audioBase64) {
          throw new Error('No audio returned');
        }
        data = json;
        break;
      } catch {
        if (seq !== activeSpeakSeq) return;
        if (attempt === 1) break;
        await new Promise((r) => window.setTimeout(r, 200));
      } finally {
        clearTimeout(timeoutId);
        if (currentFetchAbort === controller) {
          currentFetchAbort = null;
        }
      }
    }

    if (quotaHit || !data?.audioBase64) {
      if (seq !== activeSpeakSeq) return;
      if (quotaHit && !quotaNoticeShown) {
        quotaNoticeShown = true;
        onFallbackNotice?.(
          `Free Gemini voice hit its daily limit${retryHours} — using your pinned backup ${preset.label} voice until reset.`,
        );
      }
      const spokeBackup = await playPinnedDeviceVoice(
        text,
        expression,
        lockedVoiceMode,
        seq,
        onSpeakingChange,
        onLevel,
        voicePitch,
        voiceSpeed,
      );
      if (spokeBackup || seq !== activeSpeakSeq) return;
      throw new Error('No voice available');
    }

    const bytes = base64ToBytes(data.audioBase64);
    const mimeType = data.mimeType || 'audio/mpeg';

    ensureMediaSession();

    if (typeof document !== 'undefined' && document.hidden) {
      setMediaPlaybackState('playing');
      const playedElBg = await playViaPersistentElement(bytes, mimeType, seq, onSpeakingChange, onLevel);
      if (playedElBg || seq !== activeSpeakSeq) {
        if (seq === activeSpeakSeq) setMediaPlaybackState('none');
        return;
      }
    }

    setMediaPlaybackState('playing');
    const playedWebAudio = await playViaWebAudio(bytes, seq, onSpeakingChange, onLevel, voicePitch, voiceSpeed);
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
    onSpeakingChange(false);
    onFallbackNotice?.('Tap once or press Replay under Smiley’s message to hear his voice.');
  } catch {
    if (seq !== activeSpeakSeq) return;
    setMediaPlaybackState('none');
    onSpeakingChange(false);
    onFallbackNotice?.(
      `Voice paused for a moment — tap Replay to play again (${preset.label} voice stayed locked).`,
    );
  }
}
