import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Brain,
  ChevronDown,
  Coins,
  Gamepad2,
  Home,
  MessageCircle,
  MessageSquareText,
  Mic,
  MicOff,
  MonitorUp,
  PictureInPicture2,
  Radio,
  Send,
  ShoppingBag,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AppTab,
  BodyMotion,
  ChatMessage,
  CompanionState,
  CustomAccessory,
  Expression,
  ScreenObservation,
  SfxType,
  UserProfile,
  VoiceSettings,
} from './types';
import {
  DEFAULT_STATE,
  exportMemoryJson,
  formatDateTime,
  formatTimeShort,
  makeId,
} from './lib/storage';
import {
  ROOM_THEMES,
  SECRET_JOKES,
  getDailyObsession,
  getTodayDateKey,
  getYesterdayDateKey,
  sanitizeBuddyName,
} from './lib/catalog';
import {detectDeviceCapabilities} from './lib/device';
import {getVoicePreset} from './lib/voiceCatalog';
import {playCartoonSfx, speakAsBloop, stopAllSpeech, unlockAudioForIOS} from './lib/audio';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {
  InfiniteSmileyWorld,
  type InfiniteWorldHandle,
} from './components/InfiniteSmileyWorld';
import {
  PROP_LIBRARY,
  autoDetectPropFromConversation,
  extractListItemsFromText,
  type PropDefinition,
  type PropId,
} from './lib/propInteractions';
import {ChatFeed} from './components/ChatFeed';
import {ScreenPanel, type MovieSensitivity} from './components/ScreenPanel';
import {MemoryPanel} from './components/MemoryPanel';
import {DeviceGuidePanel} from './components/DeviceGuidePanel';
import {PlayroomPanel, type PlayroomHandle} from './components/PlayroomPanel';
import {ShopPanel} from './components/ShopPanel';
import {CommunityRoomPanel} from './components/CommunityRoomPanel';
import {FloatingMiniBuddy} from './components/FloatingMiniBuddy';
import {PWAInstallButton} from './components/PWAInstallButton';
import {AuthScreen} from './components/AuthScreen';
import {SmileyBackdrop} from './components/SmileyBackdrop';
import {useSmileyPip} from './hooks/useSmileyPip';
import {useCommunitySocket} from './hooks/useCommunitySocket';
import {hasProfanity} from './lib/profanity';

const AUTH_TOKEN_KEY = 'sb_auth_token';
const LAST_USERNAME_KEY = 'sb_last_username';

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore private-browsing storage restrictions
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore private-browsing storage restrictions
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: ((e: {error?: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const POKE_REACTIONS: Array<{
  text: string;
  expression: Expression;
  sfx: SfxType;
  mood: string;
}> = [
  {text: 'HEY! Quit poking my forehead, I just polished it!', expression: 'mad', sfx: 'grump', mood: 'Playfully annoyed'},
  {text: 'Boing!! Okay fine, that tickled a tiny bit.', expression: 'excited', sfx: 'boing', mood: 'Tickled & goofy'},
  {text: 'WHOA!! Don’t sneak up on me like that!', expression: 'shocked', sfx: 'gasp', mood: 'Startled silly'},
  {text: 'Pffft... you’re lucky I’m too nice to stay mad!', expression: 'sigh', sfx: 'sigh', mood: 'Unbothered'},
  {text: 'Whoa! Solid 11 out of 10 poke right there!', expression: 'happy', sfx: 'cheer', mood: 'Proud & goofy'},
];

function createThumbnailFromImage(dataUrl: string, maxWidth = 260): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.65));
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

function captureVideoFrame(
  video: HTMLVideoElement,
  maxWidth = 960,
): {full: string; thumb: string} | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const fullScale = Math.min(1, maxWidth / video.videoWidth);
  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = Math.max(1, Math.round(video.videoWidth * fullScale));
  fullCanvas.height = Math.max(1, Math.round(video.videoHeight * fullScale));
  const fctx = fullCanvas.getContext('2d');
  if (!fctx) return null;
  fctx.drawImage(video, 0, 0, fullCanvas.width, fullCanvas.height);

  const thumbScale = Math.min(1, 260 / video.videoWidth);
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = Math.max(1, Math.round(video.videoWidth * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(video.videoHeight * thumbScale));
  const tctx = thumbCanvas.getContext('2d');
  if (tctx) tctx.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);

  return {
    full: fullCanvas.toDataURL('image/jpeg', 0.78),
    thumb: thumbCanvas.toDataURL('image/jpeg', 0.62),
  };
}

export default function App() {
  // Auth token & user held in React memory; browser remembers device via signed HttpOnly cookie
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [guestSecondsLeft, setGuestSecondsLeft] = useState<number | null>(null);
  const [showGuestUpgrade, setShowGuestUpgrade] = useState(false);
  const [state, setState] = useState<CompanionState>(DEFAULT_STATE);

  const [tab, setTab] = useState<AppTab>('hangout');
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [handsFreeOn, setHandsFreeOn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [propsDrawerOpen, setPropsDrawerOpen] = useState(false);
  const [propCategory, setPropCategory] = useState<'all' | PropDefinition['category']>('all');
  const [activePropLabel, setActivePropLabel] = useState<string | null>(null);
  const [playFullscreen, setPlayFullscreen] = useState(false);

  // Screen / camera state
  const [mediaMode, setMediaMode] = useState<'none' | 'screen' | 'camera'>('none');
  const [autoIntervalSec, setAutoIntervalSec] = useState<number>(6);
  const [movieMode, setMovieMode] = useState<boolean>(true);
  const [movieSensitivity, setMovieSensitivity] = useState<MovieSensitivity>('normal');
  const [isAnalyzingScreen, setIsAnalyzingScreen] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [wasPausedByBackground, setWasPausedByBackground] = useState(false);

  const capabilities = useMemo(() => detectDeviceCapabilities(), []);
  const isOnline = useOnlineStatus();
  const community = useCommunitySocket(authToken);

  const streamRef = useRef<MediaStream | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const transcriptRef = useRef('');
  const pokeIdxRef = useRef(0);
  const stateRef = useRef(state);
  const tokenRef = useRef(authToken);
  const handsFreeRef = useRef(false);
  const wakeLockRef = useRef<{release: () => Promise<void>} | null>(null);
  const restartMicTimerRef = useRef<number | null>(null);
  const isSpeakingRef = useRef(false);
  const isThinkingRef = useRef(false);
  const chatSeqRef = useRef(0);
  const chatAbortRef = useRef<AbortController | null>(null);
  const isListeningRef = useRef(false);
  const isAnalyzingScreenRef = useRef(false);
  const prevTinyFrameRef = useRef<Uint8Array | null>(null);
  const tinyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastAutoReactAtRef = useRef<number>(0);
  const screenAudioCtxRef = useRef<AudioContext | null>(null);
  const screenAnalyserRef = useRef<AnalyserNode | null>(null);
  const startListeningRef = useRef<() => void>(() => {});
  const autoTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const skipNextSaveRef = useRef(false);
  const tabRef = useRef<AppTab>('hangout');
  const communityRef = useRef(community);
  communityRef.current = community;
  const lastHeardCoopIdRef = useRef<string | null>(null);
  const playroomHandleRef = useRef<PlayroomHandle | null>(null);
  const infiniteWorldRef = useRef<InfiniteWorldHandle | null>(null);

  stateRef.current = state;
  tokenRef.current = authToken;
  tabRef.current = tab;
  handsFreeRef.current = handsFreeOn;
  isSpeakingRef.current = isSpeaking;
  isThinkingRef.current = isThinking;
  isListeningRef.current = isListening;
  isAnalyzingScreenRef.current = isAnalyzingScreen;

  // Unlock Web Audio & reusable <audio> element on first tap/key
  useEffect(() => {
    const unlock = () => unlockAudioForIOS();
    window.addEventListener('pointerdown', unlock, {passive: true});
    window.addEventListener('keydown', unlock, {passive: true});
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Auto-restore remembered session from secure HttpOnly cookie OR saved device token
  useEffect(() => {
    let active = true;
    const savedToken = readStorage(AUTH_TOKEN_KEY);
    const headers: Record<string, string> = {'X-Requested-With': 'SmileyBuddy'};
    if (savedToken) {
      headers.Authorization = `Bearer ${savedToken}`;
    }
    fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'include',
      headers,
    })
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 401 && savedToken) {
            removeStorage(AUTH_TOKEN_KEY);
          }
          return;
        }
        const data = (await res.json()) as {
          token?: string;
          user?: UserProfile;
          memory?: CompanionState;
        };
        if (active && data.token && data.user && data.memory) {
          writeStorage(AUTH_TOKEN_KEY, data.token);
          if (!data.user.isGuest && data.user.username) {
            writeStorage(LAST_USERNAME_KEY, data.user.username);
          }
          skipNextSaveRef.current = true;
          setAuthToken(data.token);
          setUser(data.user);
          setState({...DEFAULT_STATE, ...data.memory});
          tokenRef.current = data.token;
          stateRef.current = {...DEFAULT_STATE, ...data.memory};
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Track remaining guest trial time and prompt account creation when time runs out
  useEffect(() => {
    if (!user?.isGuest || typeof user.guestExpiresAt !== 'number') {
      setGuestSecondsLeft(null);
      setShowGuestUpgrade(false);
      return;
    }
    const update = () => {
      const rem = Math.max(0, Math.ceil((user.guestExpiresAt! - Date.now()) / 1000));
      setGuestSecondsLeft(rem);
      if (rem === 0) {
        setShowGuestUpgrade(true);
      }
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [user?.isGuest, user?.guestExpiresAt]);

  // Debounced sync of the signed-in kid's memory to the server
  useEffect(() => {
    if (!authToken) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (saveTimerRef.current !== null) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const safeMemory: CompanionState = {
        ...stateRef.current,
        messages: stateRef.current.messages.slice(-80).map((m) => ({
          ...m,
          imagePreview: undefined,
        })),
        observations: stateRef.current.observations.slice(-20),
      };
      fetch('/api/memory', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmileyBuddy',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({memory: safeMemory}),
      }).catch(() => {});
    }, 900);

    return () => {
      if (saveTimerRef.current !== null) clearTimeout(saveTimerRef.current);
    };
  }, [state, authToken]);

  useEffect(() => {
    const vid = previewVideoRef.current;
    if (vid && streamRef.current && vid.srcObject !== streamRef.current) {
      vid.srcObject = streamRef.current;
      vid.play().catch(() => {});
    }
    const bgVid = bgVideoRef.current;
    if (bgVid && streamRef.current && bgVid.srcObject !== streamRef.current) {
      bgVid.srcObject = streamRef.current;
      bgVid.play().catch(() => {});
    }
  }, [tab, mediaMode]);

  const getLiveVideoEl = useCallback((): HTMLVideoElement | null => {
    const bg = bgVideoRef.current;
    if (bg && bg.videoWidth > 0 && bg.videoHeight > 0) return bg;
    const prev = previewVideoRef.current;
    if (prev && prev.videoWidth > 0 && prev.videoHeight > 0) return prev;
    return bg || prev || null;
  }, []);

  const showTransientNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  // When playing Co-op, speak incoming friend voice/chat messages out loud on this device!
  useEffect(() => {
    const ev = community.lastCoopSpeech;
    if (!ev || ev.id === lastHeardCoopIdRef.current) return;
    lastHeardCoopIdRef.current = ev.id;
    const label = ev.source === 'voice' ? ' (voice)' : '';
    showTransientNotice(`${ev.fromBuddyName} / ${ev.fromUsername}${label}: "${ev.text}"`);
    if (
      stateRef.current.voiceSettings.autoSpeak !== false &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      try {
        const synth = window.speechSynthesis;
        const utter = new SpeechSynthesisUtterance(
          `${ev.fromUsername} says: ${ev.text}`,
        );
        utter.rate = 1.02;
        utter.pitch = 1.04;
        utter.volume = 0.95;
        const voices = synth.getVoices();
        const pick =
          voices.find((v) => /^en(-|_)/i.test(v.lang) && /natural|samantha|aria|google|alex/i.test(v.name)) ||
          voices.find((v) => /^en(-|_)/i.test(v.lang));
        if (pick) utter.voice = pick;
        synth.speak(utter);
      } catch {
        // Ignore browser TTS unavailability
      }
    }
  }, [community.lastCoopSpeech, showTransientNotice]);

  // Surface server-side profanity blocks when outside the Community room tab
  const clearModNoticeRef = useRef(community.clearModerationNotice);
  clearModNoticeRef.current = community.clearModerationNotice;
  useEffect(() => {
    if (!community.moderationNotice) return;
    if (tabRef.current !== 'community') {
      showTransientNotice(community.moderationNotice);
      clearModNoticeRef.current();
    }
  }, [community.moderationNotice, showTransientNotice]);

  const stopMedia = useCallback(() => {
    if (autoTimerRef.current !== null) {
      clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (screenAudioCtxRef.current) {
      screenAudioCtxRef.current.close().catch(() => {});
      screenAudioCtxRef.current = null;
    }
    screenAnalyserRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      streamRef.current = null;
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }
    if (bgVideoRef.current) {
      bgVideoRef.current.srcObject = null;
    }
    setMediaMode('none');
  }, []);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    try {
      const nav = navigator as unknown as {
        wakeLock?: {request: (type: 'screen') => Promise<{release: () => Promise<void>}>};
      };
      if (!nav.wakeLock || document.hidden || wakeLockRef.current) return;
      wakeLockRef.current = await nav.wakeLock.request('screen');
    } catch {
      // Ignore if Wake Lock is unavailable or declined by OS power mode
    }
  }, []);

  const clearRestartMicTimer = useCallback(() => {
    if (restartMicTimerRef.current !== null) {
      clearTimeout(restartMicTimerRef.current);
      restartMicTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      handsFreeRef.current = false;
      clearRestartMicTimer();
      releaseWakeLock();
      stopAllSpeech();
      stopMedia();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
    };
  }, [clearRestartMicTimer, releaseWakeLock, stopMedia]);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmileyBuddy',
    };
    if (tokenRef.current) h.Authorization = `Bearer ${tokenRef.current}`;
    return h;
  }, []);

  const speakReply = useCallback(
    async (
      text: string,
      expression: Expression,
      speechStyle?: string,
      sfx?: SfxType,
      forcePlay = false,
    ) => {
      await speakAsBloop({
        text,
        expression,
        speechStyle,
        sfx,
        settings: stateRef.current.voiceSettings,
        authToken: tokenRef.current || undefined,
        forcePlay,
        onSpeakingChange: setIsSpeaking,
        onLevel: setAudioLevel,
        onFallbackNotice: showTransientNotice,
      });
    },
    [showTransientNotice],
  );

  const handleAuthenticated = useCallback(
    (token: string, profile: UserProfile, memory: CompanionState) => {
      writeStorage(AUTH_TOKEN_KEY, token);
      if (!profile.isGuest && profile.username) {
        writeStorage(LAST_USERNAME_KEY, profile.username);
      }
      skipNextSaveRef.current = true;
      setAuthToken(token);
      setUser(profile);
      setState(memory);
      setTab('hangout');
      tokenRef.current = token;
      stateRef.current = memory;

      // Auto-greet the kid right as they sign in!
      const last = memory.messages[memory.messages.length - 1];
      if (last && last.role === 'bloop' && memory.voiceSettings.autoSpeak) {
        window.setTimeout(() => {
          speakAsBloop({
            text: last.text,
            expression: last.expression || 'excited',
            speechStyle: last.speechStyle,
            sfx: last.sfx || 'boing',
            settings: memory.voiceSettings,
            authToken: token,
            onSpeakingChange: setIsSpeaking,
            onLevel: setAudioLevel,
            onFallbackNotice: showTransientNotice,
          });
        }, 120);
      }
    },
    [showTransientNotice],
  );

  const handleSignOut = useCallback(async () => {
    handsFreeRef.current = false;
    setHandsFreeOn(false);
    clearRestartMicTimer();
    releaseWakeLock();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    stopAllSpeech(setAudioLevel);
    setIsSpeaking(false);
    stopMedia();
    if (tokenRef.current) {
      fetch('/api/auth/signout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'SmileyBuddy',
          Authorization: `Bearer ${tokenRef.current}`,
        },
      }).catch(() => {});
    }
    removeStorage(AUTH_TOKEN_KEY);
    setAuthToken(null);
    setUser(null);
    setState(DEFAULT_STATE);
    setTab('hangout');
  }, [clearRestartMicTimer, releaseWakeLock, stopMedia]);

  const handleUpdateBirthYear = useCallback(
    async (birthYear: number) => {
      if (!tokenRef.current) return;
      try {
        const res = await fetch('/api/auth/profile', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({birthYear}),
        });
        const data = (await res.json()) as {user?: UserProfile; error?: string};
        if (!res.ok || !data.user) {
          showTransientNotice(data.error || 'Could not update birth year.');
          return;
        }
        setUser(data.user);
        showTransientNotice(`Updated! Smiley will now talk like you're ${data.user.age}!`);
      } catch {
        showTransientNotice('Could not update birth year.');
      }
    },
    [authHeaders, showTransientNotice],
  );

  const buildPayloadContext = useCallback(() => {
    const s = stateRef.current;
    return {
      currentMood: s.currentMood,
      currentActivity: s.currentActivity,
      personalityTraits: s.personalityTraits,
      memoryFacts: s.memoryFacts,
      recentObservations: s.observations.slice(-6).map((o) => ({
        timestamp: o.timestamp,
        summary: o.summary,
        source: o.source,
      })),
      recentActivities: s.activities.slice(-6).map((a) => ({
        title: a.title,
        note: a.note,
        timestamp: a.timestamp,
      })),
      chatHistory: s.messages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      })),
    };
  }, []);

  // Fast chat turn (~0.6s reply!)
  const handleSendText = useCallback(
    async (
      text: string,
      source: 'chat' | 'voice' = 'chat',
      reactionHint?: string,
      optionalObsessionHint?: string,
    ) => {
      const clean = text.trim();
      if (!clean || !tokenRef.current) return;
      unlockAudioForIOS();

      // Block swears cleanly before storing, speaking, or relaying to a Co-op partner
      if (hasProfanity(clean)) {
        showTransientNotice('Please keep chat friendly — no swearing!');
        return;
      }

      // If playing Co-op together, let your partner hear/see what you said (voice or chat)!
      if (communityRef.current.activeCoopRoom) {
        communityRef.current.sendCoopSpeech(clean, source);
      }

      // Cancel any older in-flight prompt so Smiley ALWAYS answers your newest message!
      const reqSeq = ++chatSeqRef.current;
      if (chatAbortRef.current) {
        try {
          chatAbortRef.current.abort();
        } catch {
          // Ignore
        }
        chatAbortRef.current = null;
      }
      stopAllSpeech(setAudioLevel);
      setIsSpeaking(false);

      const userMsg: ChatMessage = {
        id: makeId(),
        role: 'user',
        text: clean,
        timestamp: formatTimeShort(),
        source,
      };

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, userMsg],
      }));
      setIsThinking(true);
      if (tabRef.current !== 'play' && tabRef.current !== 'screen') {
        setTab('hangout');
      }

      let autoTriggeredProp = false;
      if (tabRef.current !== 'play') {
        const auto = autoDetectPropFromConversation(clean);
        if (auto?.propId === 'clipboard' && auto.listItems && auto.listItems.length >= 2) {
          infiniteWorldRef.current?.startClipboardSequence(auto.listItems);
          autoTriggeredProp = true;
        } else if (auto?.propId) {
          infiniteWorldRef.current?.triggerProp(auto.propId, {silent: true});
          autoTriggeredProp = true;
        }
      }

      let effectiveReactionHint = reactionHint;
      if (tabRef.current === 'play' && playroomHandleRef.current) {
        const lower = clean.toLowerCase();
        const ph = playroomHandleRef.current;
        if (/\b(come here|follow me|over here|come on|come over|with me)\b/i.test(lower)) {
          ph.commandBuddy('follow');
        } else if (/\b(stay here|wait here|hold on|stop following|stay)\b/i.test(lower)) {
          ph.commandBuddy('stay');
        } else if (/\b(take this|here take|have this|for you|pick (it |that |this )?up|grab (it |that |this |the ))\b/i.test(lower)) {
          ph.commandBuddy('take');
        } else if (/\bdrop (it|my|the|that|this)\b/i.test(lower)) {
          ph.triggerDrop(true);
        }
        const wc = ph.getWorldContext();
        const gameContextParts = [
          `We are inside the 3D Survival Forest game together right now (stay in character talking about surviving—do NOT ignore what we're doing!).`,
          `Area: ${wc.zone}. Day ${wc.dayNumber} (${wc.isNight ? 'NIGHT — monsters out!' : 'DAY'}).`,
          `Your mode: ${wc.buddyMode} (${wc.buddyDistanceMeters}m away from player).`,
          `Player is holding: ${wc.playerHolding || 'bare hands'}.`,
          `Status: ${wc.survivalSummary}.`,
          wc.buddyHunger < 35 ? `You are VERY HUNGRY (${wc.buddyHunger}%!) — ask the player for cooked meat or go eat near a lit campfire!` : '',
          wc.nearbyAnimal ? `Animated animal nearby: ${wc.nearbyAnimal}.` : '',
          wc.monstersNearby > 0 ? `DANGER: ${wc.monstersNearby} night monster(s) nearby!` : '',
          wc.recentEvent ? `Just happened: ${wc.recentEvent}.` : '',
          wc.buddyRefusedNote ? `Important: ${wc.buddyRefusedNote}.` : '',
          reactionHint || '',
        ]
          .filter(Boolean)
          .join(' ');
        effectiveReactionHint = gameContextParts;
      }

      // Attach a live frame from the shared screen/camera so Smiley ALWAYS sees what's on screen when chatting!
      let liveFrame: {full: string; thumb: string} | null = null;
      if (streamRef.current) {
        const liveVid = getLiveVideoEl();
        if (liveVid) {
          liveFrame = captureVideoFrame(liveVid, 480);
        }
      }

      const controller = new AbortController();
      chatAbortRef.current = controller;
      const fetchTimeout = window.setTimeout(() => controller.abort(), 12000);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders(),
          body: JSON.stringify({
            message: clean,
            reactionHint: effectiveReactionHint,
            buddyName: stateRef.current.buddyName || 'Smiley',
            ...(optionalObsessionHint ? {dailyObsession: optionalObsessionHint} : {}),
            ...(liveFrame
              ? {screenFrameBase64: liveFrame.full, screenMimeType: 'image/jpeg'}
              : {}),
            context: buildPayloadContext(),
          }),
          signal: controller.signal,
        });
        window.clearTimeout(fetchTimeout);
        if (chatAbortRef.current === controller) {
          chatAbortRef.current = null;
        }
        if (reqSeq !== chatSeqRef.current) return;

        const data = (await res.json()) as {
          error?: string;
          reply?: string;
          expression?: Expression;
          speechStyle?: string;
          sfx?: SfxType;
          didDisagree?: boolean;
          didObviousLie?: boolean;
          memoryNote?: string;
          moodLabel?: string;
          activityDetected?: string;
          prop?: string;
          motion?: BodyMotion;
        };
        if (reqSeq !== chatSeqRef.current) return;

        if (res.status === 401) {
          handleSignOut();
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || 'Smiley blinked! Try again.');
        }

        const expr: Expression = data.expression || 'happy';
        const replyText = data.reply || 'Boing! Say that again, buddy!';

        if (tabRef.current !== 'play' && !autoTriggeredProp) {
          const validReplyProp =
            data.prop && PROP_LIBRARY.some((p) => p.id === data.prop)
              ? (data.prop as PropId)
              : null;
          if (validReplyProp === 'clipboard') {
            const items = extractListItemsFromText(clean);
            const replyItems = items.length >= 2 ? items : extractListItemsFromText(replyText);
            infiniteWorldRef.current?.startClipboardSequence(
              replyItems.length >= 2 ? replyItems : ['Idea #1', 'Idea #2', 'Fun plan!'],
            );
          } else if (validReplyProp) {
            infiniteWorldRef.current?.triggerProp(validReplyProp, {silent: true});
          } else {
            const post = autoDetectPropFromConversation(clean, replyText);
            if (post?.propId === 'clipboard' && post.listItems && post.listItems.length >= 2) {
              infiniteWorldRef.current?.startClipboardSequence(post.listItems);
            } else if (post?.propId) {
              infiniteWorldRef.current?.triggerProp(post.propId, {silent: true});
            }
          }
        }

        if (tabRef.current !== 'play' && data.motion) {
          infiniteWorldRef.current?.triggerMotion(data.motion, 2.8);
        }

        const bloopMsg: ChatMessage = {
          id: makeId(),
          role: 'bloop',
          text: replyText,
          timestamp: formatTimeShort(),
          expression: expr,
          sfx: data.sfx,
          speechStyle: data.speechStyle,
          didDisagree: data.didDisagree,
          didObviousLie: data.didObviousLie,
          source: 'chat',
        };

        setState((prev) => {
          const nextFacts =
            data.memoryNote && !prev.memoryFacts.includes(data.memoryNote)
              ? [...prev.memoryFacts, data.memoryNote]
              : prev.memoryFacts;
          const nextActivities =
            data.activityDetected &&
            !prev.activities.some(
              (a) => a.title.toLowerCase() === data.activityDetected!.toLowerCase(),
            )
              ? [
                  ...prev.activities,
                  {
                    id: makeId(),
                    title: data.activityDetected,
                    timestamp: formatDateTime(),
                  },
                ]
              : prev.activities;

          return {
            ...prev,
            messages: [...prev.messages, bloopMsg],
            memoryFacts: nextFacts,
            activities: nextActivities,
            currentExpression: expr,
            currentMood: data.moodLabel || prev.currentMood,
            currentActivity: data.activityDetected || prev.currentActivity,
            coins: (prev.coins ?? 0) + 5,
          };
        });

        if (reqSeq !== chatSeqRef.current) return;
        setIsThinking(false);
        await speakReply(replyText, expr, data.speechStyle, data.sfx);
        if (reqSeq !== chatSeqRef.current) return;
        if (handsFreeRef.current && !document.hidden && !isListeningRef.current) {
          clearRestartMicTimer();
          restartMicTimerRef.current = window.setTimeout(() => {
            if (handsFreeRef.current && !document.hidden && !isThinkingRef.current && !isListeningRef.current) {
              startListeningRef.current();
            }
          }, 380);
        }
      } catch (err) {
        window.clearTimeout(fetchTimeout);
        if (chatAbortRef.current === controller) {
          chatAbortRef.current = null;
        }
        if (reqSeq !== chatSeqRef.current) return;
        setIsThinking(false);
        const isAbort = err instanceof Error && err.name === 'AbortError';
        showTransientNotice(
          isAbort
            ? 'Smiley took too long to reply — try asking again!'
            : err instanceof Error
              ? err.message
              : 'Oops! Try again.',
        );
        if (handsFreeRef.current && !document.hidden) {
          clearRestartMicTimer();
          restartMicTimerRef.current = window.setTimeout(() => {
            if (handsFreeRef.current && !document.hidden && !isListeningRef.current) {
              startListeningRef.current();
            }
          }, 1200);
        }
      }
    },
    [authHeaders, buildPayloadContext, clearRestartMicTimer, handleSignOut, showTransientNotice, speakReply],
  );

  // Fast vision analysis (supports silent smart movie auto-react!)
  const analyzeImageBase64 = useCallback(
    async (
      fullDataUrl: string,
      thumbDataUrl: string,
      source: 'screen' | 'camera' | 'upload',
      userNote?: string,
      options?: {autoReact?: boolean},
    ) => {
      const autoReact = Boolean(options?.autoReact);
      if (isAnalyzingScreenRef.current || !tokenRef.current) return;
      if (autoReact && (isSpeakingRef.current || isThinkingRef.current)) return;
      if (!autoReact) unlockAudioForIOS();
      isAnalyzingScreenRef.current = true;
      setIsAnalyzingScreen(true);
      if (!autoReact) setScreenError(null);

      try {
        const mimeMatch = fullDataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

        const res = await fetch('/api/screen/analyze', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            imageBase64: fullDataUrl,
            mimeType,
            source,
            userNote,
            autoReact,
            context: buildPayloadContext(),
          }),
        });

        const data = (await res.json()) as {
          error?: string;
          skipped?: boolean;
          reply?: string;
          observation?: string;
          expression?: Expression;
          speechStyle?: string;
          sfx?: SfxType;
          moodLabel?: string;
          detectedActivity?: string;
        };

        if (res.status === 401) {
          handleSignOut();
          return;
        }
        if (autoReact && (!res.ok || data.skipped)) {
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || 'Could not see that screen clearly.');
        }

        const expr: Expression = data.expression || 'happy';
        const reply = data.reply || 'WOAH, look at that!';
        const summary = data.observation || 'Looked at a screen together.';

        const obs: ScreenObservation = {
          id: makeId(),
          timestamp: formatDateTime(),
          isoTime: new Date().toISOString(),
          source,
          summary,
          reaction: reply,
          expression: expr,
          thumbnail: thumbDataUrl || undefined,
        };

        const bloopMsg: ChatMessage = {
          id: makeId(),
          role: 'bloop',
          text: reply,
          timestamp: formatTimeShort(),
          expression: expr,
          sfx: data.sfx,
          speechStyle: data.speechStyle,
          imagePreview: thumbDataUrl || undefined,
          source,
        };

        if (autoReact) {
          lastAutoReactAtRef.current = Date.now();
        }

        setState((prev) => ({
          ...prev,
          observations: [...prev.observations, obs],
          messages: [...prev.messages, bloopMsg],
          currentExpression: expr,
          currentMood: data.moodLabel || prev.currentMood,
          currentActivity: data.detectedActivity || prev.currentActivity,
        }));

        await speakReply(reply, expr, data.speechStyle, data.sfx);
      } catch (err) {
        if (!autoReact) {
          setScreenError(err instanceof Error ? err.message : 'Screen look failed.');
        }
      } finally {
        isAnalyzingScreenRef.current = false;
        setIsAnalyzingScreen(false);
      }
    },
    [authHeaders, buildPayloadContext, handleSignOut, speakReply],
  );

  const handleStartScreen = useCallback(async () => {
    unlockAudioForIOS();
    setScreenError(null);
    setWasPausedByBackground(false);
    if (!capabilities.supportsDisplayMedia) {
      setScreenError(
        'Live screen sharing is not available on this device. Use Upload Screenshot or Live Camera!',
      );
      return;
    }

    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    try {
      let stream: MediaStream;
      try {
        // Use clean simple constraints (some browsers/iPadOS reject frameRate objects inside getDisplayMedia)
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
      } catch (firstErr) {
        const firstName = firstErr instanceof Error ? firstErr.name : '';
        // Do NOT prompt a second time if the user cancelled or the browser/iframe blocked permission!
        if (
          firstName === 'NotAllowedError' ||
          firstName === 'AbortError' ||
          firstName === 'PermissionDeniedError' ||
          firstName === 'SecurityError'
        ) {
          throw firstErr;
        }
        // Only retry without audio if display audio wasn't supported
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
      }

      // Stop any previous share ONLY after the new stream is granted
      stopMedia();
      streamRef.current = stream;
      setMediaMode('screen');

      // Monitor shared movie/tab audio loudness without echoing it back to speakers
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        try {
          const Ctx =
            window.AudioContext ||
            (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
          if (Ctx) {
            const actx = new Ctx();
            const src = actx.createMediaStreamSource(new MediaStream([audioTrack]));
            const analyser = actx.createAnalyser();
            analyser.fftSize = 256;
            src.connect(analyser);
            screenAudioCtxRef.current = actx;
            screenAnalyserRef.current = analyser;
            showTransientNotice('Screen + audio connected! Smiley is watching with you.');
          }
        } catch {
          // Audio analyser unavailable; visual watcher still runs
        }
      } else {
        showTransientNotice('Screen connected! Smiley is watching.');
      }

      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          stopMedia();
          showTransientNotice('Screen sharing stopped.');
        };
      }

      const attachVideo = async (el: HTMLVideoElement | null) => {
        if (!el) return;
        el.srcObject = stream;
        await el.play().catch(() => {});
      };
      await Promise.all([attachVideo(bgVideoRef.current), attachVideo(previewVideoRef.current)]);

      // Wait for real video dimensions before capturing the first snapshot (max 2.5s)
      let attempts = 0;
      const tryFirstSnap = () => {
        if (!streamRef.current || streamRef.current !== stream) return;
        const liveVid = getLiveVideoEl();
        if (liveVid && liveVid.videoWidth > 0 && liveVid.videoHeight > 0) {
          const snap = captureVideoFrame(liveVid);
          if (snap) {
            analyzeImageBase64(snap.full, snap.thumb, 'screen', 'I just shared my screen!');
            return;
          }
        }
        attempts += 1;
        if (attempts < 12) {
          window.setTimeout(tryFirstSnap, 220);
        }
      };
      window.setTimeout(tryFirstSnap, 250);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message : '';
      if (name === 'SecurityError' || /permissions policy|disallowed by permissions|display-capture/i.test(msg)) {
        setScreenError(
          'This preview window blocks live screen sharing. Open Smiley Buddy in its own full browser tab (or use Live Camera / Upload Screenshot right here)!',
        );
      } else if (name === 'AbortError') {
        setScreenError('Screen sharing was cancelled.');
      } else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setScreenError(
          inIframe
            ? 'Screen sharing was blocked or cancelled. If no picker popped up, open Smiley Buddy in a standalone browser tab to share your screen—or use Live Camera / Upload Screenshot!'
            : 'Screen sharing permission was cancelled or blocked in your browser settings.',
        );
      } else if (name === 'NotFoundError') {
        setScreenError('No shareable screen or window was found on this device.');
      } else if (name === 'NotSupportedError') {
        setScreenError('Your browser does not support screen sharing here. Try Live Camera or Upload Screenshot!');
      } else {
        setScreenError(
          `Could not share screen${msg ? ` (${msg})` : ''}. Try opening in a full browser tab, or use Live Camera / Upload Screenshot!`,
        );
      }
    }
  }, [analyzeImageBase64, capabilities.supportsDisplayMedia, getLiveVideoEl, showTransientNotice, stopMedia]);

  const handleStartCamera = useCallback(async () => {
    unlockAudioForIOS();
    setScreenError(null);
    setWasPausedByBackground(false);
    try {
      stopMedia();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: 'environment'},
        audio: false,
      });
      streamRef.current = stream;
      setMediaMode('camera');

      const track = stream.getVideoTracks()[0];
      if (track) track.onended = () => stopMedia();
      if (bgVideoRef.current) {
        bgVideoRef.current.srcObject = stream;
        await bgVideoRef.current.play().catch(() => {});
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
        await previewVideoRef.current.play().catch(() => {});
      }
    } catch {
      setScreenError('Camera permission was turned off or unavailable.');
    }
  }, [stopMedia]);

  const handleLookNow = useCallback(
    (note?: string) => {
      const liveVid = getLiveVideoEl();
      if (!liveVid || mediaMode === 'none') return;
      const snap = captureVideoFrame(liveVid);
      if (!snap) {
        setScreenError('Almost ready—tap again in a second!');
        return;
      }
      analyzeImageBase64(snap.full, snap.thumb, mediaMode, note);
    },
    [analyzeImageBase64, getLiveVideoEl, mediaMode],
  );

  useEffect(() => {
    if (autoTimerRef.current !== null) {
      clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (mediaMode !== 'none' && autoIntervalSec > 0) {
      autoTimerRef.current = window.setInterval(() => {
        if (mediaMode === 'camera' && document.hidden) return;
        if (isAnalyzingScreenRef.current || isSpeakingRef.current || isThinkingRef.current) return;
        const liveVid = getLiveVideoEl();
        if (liveVid) {
          const snap = captureVideoFrame(liveVid, 720);
          if (snap) analyzeImageBase64(snap.full, snap.thumb, mediaMode, undefined, {autoReact: true});
        }
      }, autoIntervalSec * 1000);
    }
    return () => {
      if (autoTimerRef.current !== null) {
        clearInterval(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [autoIntervalSec, analyzeImageBase64, getLiveVideoEl, mediaMode]);

  // Smart Movie & Screen Auto-React: watches visual changes continuously (even across tabs & other apps!) via Web Worker ticker
  useEffect(() => {
    if (mediaMode === 'none' || !movieMode) {
      prevTinyFrameRef.current = null;
      return;
    }

    const threshold = movieSensitivity === 'hype' ? 7 : movieSensitivity === 'chill' ? 18 : 10;
    const cooldownMs = movieSensitivity === 'hype' ? 5000 : movieSensitivity === 'chill' ? 13000 : 7000;
    const audioPeakThreshold = movieSensitivity === 'hype' ? 42 : movieSensitivity === 'chill' ? 82 : 60;
    const freqBuf = new Uint8Array(128);

    const checkLiveFrame = () => {
      const video = getLiveVideoEl();
      if (!video || !video.videoWidth || !video.videoHeight) return;
      // Only skip while hidden for camera; KEEP watching shared screen across tabs & other apps!
      if (mediaMode === 'camera' && document.hidden) return;
      if (isAnalyzingScreenRef.current || isSpeakingRef.current || isThinkingRef.current) return;

      let audioSpike = false;
      const analyser = screenAnalyserRef.current;
      if (analyser) {
        analyser.getByteFrequencyData(freqBuf);
        let sum = 0;
        for (let i = 0; i < freqBuf.length; i++) sum += freqBuf[i];
        const avg = sum / freqBuf.length;
        if (avg >= audioPeakThreshold) audioSpike = true;
      }

      if (!tinyCanvasRef.current) {
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 18;
        tinyCanvasRef.current = c;
      }
      const c = tinyCanvasRef.current;
      const ctx = c.getContext('2d', {willReadFrequently: true});
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, 32, 18);
      const pixels = ctx.getImageData(0, 0, 32, 18).data;
      const luma = new Uint8Array(32 * 18);
      let avgBrightness = 0;
      for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
        const y = Math.round(pixels[p] * 0.299 + pixels[p + 1] * 0.587 + pixels[p + 2] * 0.114);
        luma[i] = y;
        avgBrightness += y;
      }
      avgBrightness /= luma.length;

      const prev = prevTinyFrameRef.current;
      prevTinyFrameRef.current = luma;
      if (!prev || avgBrightness < 8) return; // skip first frame or pitch-black transitions

      let diffSum = 0;
      for (let i = 0; i < luma.length; i++) {
        diffSum += Math.abs(luma[i] - prev[i]);
      }
      const meanDiff = diffSum / luma.length;

      if ((meanDiff >= threshold || audioSpike) && Date.now() - lastAutoReactAtRef.current >= cooldownMs) {
        const snap = captureVideoFrame(video, 720);
        if (snap) {
          analyzeImageBase64(snap.full, snap.thumb, mediaMode, undefined, {autoReact: true});
        }
      }
    };

    // Unthrottled Blob Web Worker ticker so live screen watching keeps running when you leave the tab
    let worker: Worker | null = null;
    let fallbackTimer: number | null = null;
    try {
      const code = `const id = setInterval(() => postMessage('t'), 1800); self.onmessage = () => clearInterval(id);`;
      const blobUrl = URL.createObjectURL(new Blob([code], {type: 'application/javascript'}));
      worker = new Worker(blobUrl);
      worker.onmessage = checkLiveFrame;
      URL.revokeObjectURL(blobUrl);
    } catch {
      fallbackTimer = window.setInterval(checkLiveFrame, 1800);
    }

    return () => {
      if (worker) {
        worker.postMessage('stop');
        worker.terminate();
      }
      if (fallbackTimer !== null) clearInterval(fallbackTimer);
    };
  }, [analyzeImageBase64, getLiveVideoEl, mediaMode, movieMode, movieSensitivity]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        // Keep handsFreeOn flag alive; only stop mic immediately when NOT in always-on voice mode
        if (!handsFreeRef.current && recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // Ignore
          }
        }
        // Keep screen sharing alive in movie/auto-react mode so Smiley can see your Home Screen wallpaper & apps!
        if (mediaMode === 'camera' && capabilities.isIOS) {
          stopMedia();
          setWasPausedByBackground(true);
        } else if (mediaMode === 'screen' && !movieMode && capabilities.isIOS) {
          stopMedia();
          setWasPausedByBackground(true);
        } else if (autoTimerRef.current !== null && !movieMode) {
          clearInterval(autoTimerRef.current);
          autoTimerRef.current = null;
        }
      } else if (handsFreeRef.current) {
        // Automatically re-acquire Wake Lock and resume listening when user returns
        acquireWakeLock();
        if (!isSpeakingRef.current && !isThinkingRef.current && !isListeningRef.current) {
          clearRestartMicTimer();
          restartMicTimerRef.current = window.setTimeout(() => {
            if (handsFreeRef.current && !document.hidden && !isSpeakingRef.current && !isListeningRef.current) {
              startListeningRef.current();
            }
          }, 450);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [acquireWakeLock, capabilities.isIOS, clearRestartMicTimer, mediaMode, movieMode, stopMedia]);

  const handleUploadImage = useCallback(
    async (file: File, note?: string) => {
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        const thumb = await createThumbnailFromImage(dataUrl, 260);
        await analyzeImageBase64(dataUrl, thumb, 'upload', note);
        setTab('hangout');
      };
      reader.readAsDataURL(file);
    },
    [analyzeImageBase64],
  );

  const startRecorderFallback = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, {mimeType})
        : new MediaRecorder(stream);
      recordedChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsListening(false);
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 400) return;

        setIsTranscribing(true);
        try {
          const reader = new FileReader();
          reader.onloadend = async () => {
            try {
              const base64 = typeof reader.result === 'string' ? reader.result : '';
              const res = await fetch('/api/transcribe', {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({audioBase64: base64, mimeType: blob.type || 'audio/webm'}),
              });
              const data = (await res.json()) as {text?: string; error?: string};
              if (!res.ok) throw new Error(data.error || 'Could not hear that.');
              if (data.text?.trim()) {
                await handleSendText(data.text.trim(), 'voice');
              } else {
                showTransientNotice("Didn't hear any words—try speaking closer!");
              }
            } catch (err) {
              showTransientNotice(err instanceof Error ? err.message : 'Mic hiccup.');
            } finally {
              setIsTranscribing(false);
            }
          };
          reader.readAsDataURL(blob);
        } catch {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsListening(true);
      setLiveTranscript('Listening...');
    } catch {
      showTransientNotice('Please allow the microphone to talk!');
    }
  }, [authHeaders, handleSendText, showTransientNotice]);

  const startListeningInternal = useCallback(() => {
    if (isListeningRef.current || recognitionRef.current) return;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') return;

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (Rec) {
      try {
        const rec = new Rec();
        rec.lang = 'en-US';
        rec.continuous = false;
        rec.interimResults = true;
        transcriptRef.current = '';
        setLiveTranscript('');

        rec.onresult = (e) => {
          let full = '';
          for (let i = 0; i < e.results.length; i++) {
            full += e.results[i][0].transcript;
          }
          transcriptRef.current = full.trim();
          setLiveTranscript(transcriptRef.current);
        };
        rec.onerror = (e: {error?: string}) => {
          recognitionRef.current = null;
          setIsListening(false);
          const errCode = e?.error || '';
          if (handsFreeRef.current && (errCode === 'no-speech' || errCode === 'aborted' || errCode === 'network')) {
            if (!document.hidden && !isSpeakingRef.current && !isThinkingRef.current) {
              clearRestartMicTimer();
              restartMicTimerRef.current = window.setTimeout(() => {
                if (handsFreeRef.current && !document.hidden && !isSpeakingRef.current && !isListeningRef.current) {
                  startListeningRef.current();
                }
              }, errCode === 'network' ? 1500 : 450);
            }
            return;
          }
          if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
            handsFreeRef.current = false;
            setHandsFreeOn(false);
            releaseWakeLock();
            showTransientNotice('Please allow microphone permission to keep voice mode on.');
            return;
          }
          if (capabilities.supportsGetUserMedia && capabilities.supportsMediaRecorder) {
            startRecorderFallback();
          }
        };
        rec.onend = () => {
          setIsListening(false);
          recognitionRef.current = null;
          const said = transcriptRef.current.trim();
          transcriptRef.current = '';
          setLiveTranscript('');
          if (said) {
            handleSendText(said, 'voice');
          } else if (handsFreeRef.current && !document.hidden && !isSpeakingRef.current && !isThinkingRef.current) {
            // Keep listening forever in always-on voice mode until manually turned off
            clearRestartMicTimer();
            restartMicTimerRef.current = window.setTimeout(() => {
              if (handsFreeRef.current && !document.hidden && !isSpeakingRef.current && !isListeningRef.current) {
                startListeningRef.current();
              }
            }, 400);
          }
        };

        recognitionRef.current = rec;
        rec.start();
        setIsListening(true);
        return;
      } catch {
        // Fallback below
      }
    }

    if (capabilities.supportsGetUserMedia && capabilities.supportsMediaRecorder) {
      startRecorderFallback();
    } else if (!handsFreeRef.current) {
      showTransientNotice('Microphone is not supported on this browser.');
    }
  }, [
    capabilities.isStandalone,
    capabilities.supportsGetUserMedia,
    capabilities.supportsMediaRecorder,
    clearRestartMicTimer,
    handleSendText,
    releaseWakeLock,
    showTransientNotice,
    startRecorderFallback,
  ]);

  startListeningRef.current = startListeningInternal;

  const handleToggleListen = useCallback(() => {
    unlockAudioForIOS();
    clearRestartMicTimer();
    stopAllSpeech(setAudioLevel);
    setIsSpeaking(false);

    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    startListeningInternal();
  }, [clearRestartMicTimer, isListening, startListeningInternal]);

  const handleToggleHandsFree = useCallback(() => {
    unlockAudioForIOS();
    if (handsFreeRef.current) {
      handsFreeRef.current = false;
      setHandsFreeOn(false);
      clearRestartMicTimer();
      releaseWakeLock();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsListening(false);
      showTransientNotice('Always-on voice mode turned off.');
      return;
    }

    handsFreeRef.current = true;
    setHandsFreeOn(true);
    acquireWakeLock();
    showTransientNotice('Always-on voice mode ON! It will stay on until you tap Turn Off.');
    if (!isListeningRef.current && !isSpeakingRef.current && !isThinkingRef.current) {
      startListeningInternal();
    }
  }, [acquireWakeLock, clearRestartMicTimer, releaseWakeLock, showTransientNotice, startListeningInternal]);

  const handlePoke = useCallback(() => {
    unlockAudioForIOS();
    const r = POKE_REACTIONS[pokeIdxRef.current % POKE_REACTIONS.length];
    pokeIdxRef.current += 1;

    setState((prev) => ({
      ...prev,
      currentExpression: r.expression,
      currentMood: r.mood,
      messages: [
        ...prev.messages,
        {
          id: makeId(),
          role: 'bloop',
          text: r.text,
          timestamp: formatTimeShort(),
          expression: r.expression,
          sfx: r.sfx,
          source: 'chat',
        },
      ],
    }));
    if (stateRef.current.voiceSettings.sfxEnabled) {
      playCartoonSfx(r.sfx);
    }
  }, []);

  const handleWorldReaction = useCallback(
    (text: string, expression: Expression, sfx: SfxType) => {
      setState((prev) => ({
        ...prev,
        currentExpression: expression,
        messages: [
          ...prev.messages,
          {
            id: makeId(),
            role: 'bloop',
            text,
            timestamp: formatTimeShort(),
            expression,
            sfx,
            source: 'chat',
          },
        ],
      }));
      if (stateRef.current.voiceSettings.autoSpeak && !isSpeakingRef.current) {
        speakReply(text, expression, 'Expressive goofy lively buddy voice', sfx);
      } else if (stateRef.current.voiceSettings.sfxEnabled && sfx !== 'none') {
        playCartoonSfx(sfx);
      }
    },
    [speakReply],
  );

  const handleTriggerProp = useCallback((propId: PropId) => {
    unlockAudioForIOS();
    setPropsDrawerOpen(false);
    setChatDrawerOpen(false);
    if (tabRef.current !== 'hangout') {
      setTab('hangout');
      window.setTimeout(() => infiniteWorldRef.current?.triggerProp(propId), 60);
    } else {
      infiniteWorldRef.current?.triggerProp(propId);
    }
  }, []);

  const handleChangePlayerAvatar = useCallback((avatar: 'boy' | 'girl') => {
    setState((prev) => ({...prev, playerAvatar: avatar}));
  }, []);

  const handleUpdateVoice = useCallback((patch: Partial<VoiceSettings>) => {
    if (patch.autoSpeak === false) {
      stopAllSpeech(setAudioLevel);
      setIsSpeaking(false);
    }
    setState((prev) => {
      const next = {
        ...prev,
        voiceSettings: {...prev.voiceSettings, ...patch},
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const handleAddActivity = useCallback(
    (title: string, note: string) => {
      setState((prev) => ({
        ...prev,
        currentActivity: title,
        activities: [
          ...prev.activities,
          {id: makeId(), title, note: note || undefined, timestamp: formatDateTime()},
        ],
        personalityTraits: !prev.personalityTraits.some((t) =>
          t.toLowerCase().includes(title.toLowerCase()),
        )
          ? [...prev.personalityTraits, `Remembers doing: ${title}`]
          : prev.personalityTraits,
      }));
      showTransientNotice(`Saved "${title}"!`);
    },
    [showTransientNotice],
  );

  const handleClearMemory = useCallback(async () => {
    if (!tokenRef.current) return;
    stopAllSpeech(setAudioLevel);
    setIsSpeaking(false);
    try {
      const res = await fetch('/api/memory/reset', {
        method: 'POST',
        headers: {Authorization: `Bearer ${tokenRef.current}`},
      });
      const data = (await res.json()) as {memory?: CompanionState};
      if (data.memory) {
        skipNextSaveRef.current = true;
        setState(data.memory);
        showTransientNotice('Fresh start!');
      }
    } catch {
      showTransientNotice('Could not reset memory right now.');
    }
  }, [showTransientNotice]);

  const handleAskAboutScreens = useCallback(() => {
    handleSendText(
      'What happened during our previous screen-sharing session? Tell me what you actually saw!',
      'chat',
    );
  }, [handleSendText]);

  const handleSaveBuddyName = useCallback(
    (rawName: string) => {
      const clean = sanitizeBuddyName(rawName);
      setState((prev) => ({...prev, buddyName: clean}));
      showTransientNotice(`Your buddy is now named ${clean}!`);
    },
    [showTransientNotice],
  );

  const handleSelectColor = useCallback((hex: string) => {
    setState((prev) => ({...prev, buddyColor: hex}));
  }, []);

  const handleSaveCustomAccessory = useCallback(
    (acc: CustomAccessory, equipNow: boolean) => {
      setState((prev) => {
        const list = prev.customAccessories || [];
        const exists = list.some((x) => x.id === acc.id);
        const nextList = exists
          ? list.map((x) => (x.id === acc.id ? acc : x))
          : [acc, ...list].slice(0, 20);
        if (prev.voiceSettings.sfxEnabled) playCartoonSfx('cheer');
        return {
          ...prev,
          customAccessories: nextList,
          equippedCustomAccessoryId: equipNow ? acc.id : prev.equippedCustomAccessoryId,
          equippedHat: equipNow ? 'none' : prev.equippedHat,
        };
      });
    },
    [],
  );

  const handleEquipCustomAccessory = useCallback((id: string | null) => {
    setState((prev) => ({
      ...prev,
      equippedCustomAccessoryId: id,
      equippedHat: id ? 'none' : prev.equippedHat,
    }));
  }, []);

  const handleDeleteCustomAccessory = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        customAccessories: (prev.customAccessories || []).filter((x) => x.id !== id),
        equippedCustomAccessoryId:
          prev.equippedCustomAccessoryId === id ? null : prev.equippedCustomAccessoryId,
      }));
      showTransientNotice('Deleted custom accessory.');
    },
    [showTransientNotice],
  );

  const handleBuyOrEquipTheme = useCallback(
    (themeId: string) => {
      const theme = ROOM_THEMES.find((t) => t.id === themeId);
      if (!theme) return;
      setState((prev) => {
        if (prev.ownedThemes.includes(themeId)) {
          return {...prev, equippedTheme: themeId};
        }
        if (prev.coins < theme.price) return prev;
        if (prev.voiceSettings.sfxEnabled) playCartoonSfx('cheer');
        showTransientNotice(`Switched room to ${theme.name}!`);
        return {
          ...prev,
          coins: prev.coins - theme.price,
          ownedThemes: [...prev.ownedThemes, themeId],
          equippedTheme: themeId,
        };
      });
    },
    [showTransientNotice],
  );

  const handleClaimDailyStreak = useCallback(() => {
    const todayKey = getTodayDateKey();
    const yesterdayKey = getYesterdayDateKey();
    setState((prev) => {
      if (prev.lastCheckInDate === todayKey) return prev;
      const nextStreak = prev.lastCheckInDate === yesterdayKey ? prev.streakCount + 1 : 1;
      const reward = Math.min(75, 25 + Math.max(0, nextStreak - 1) * 5);
      if (prev.voiceSettings.sfxEnabled) playCartoonSfx('cheer');
      showTransientNotice(`Daily check-in! +${reward} coins · ${nextStreak} day streak!`);
      return {
        ...prev,
        streakCount: nextStreak,
        lastCheckInDate: todayKey,
        coins: prev.coins + reward,
      };
    });
  }, [showTransientNotice]);

  const handleUnlockJoke = useCallback(() => {
    setState((prev) => {
      const locked = SECRET_JOKES.filter((j) => !prev.unlockedJokes.includes(j.id));
      if (locked.length === 0 || prev.coins < 15) return prev;
      const pick = locked[Math.floor(Math.random() * locked.length)];
      if (prev.voiceSettings.sfxEnabled) playCartoonSfx('boing');
      showTransientNotice(`Unlocked secret joke: "${pick.title}"!`);
      return {
        ...prev,
        coins: prev.coins - 15,
        unlockedJokes: [...prev.unlockedJokes, pick.id],
      };
    });
  }, [showTransientNotice]);

  const handlePlayroomReaction = useCallback(
    (text: string, expression: Expression, sfx: SfxType) => {
      setState((prev) => ({
        ...prev,
        currentExpression: expression,
        currentActivity: 'Exploring the 3D forest',
        messages: [
          ...prev.messages,
          {
            id: makeId(),
            role: 'bloop',
            text,
            timestamp: formatTimeShort(),
            expression,
            sfx,
            source: 'chat',
          },
        ],
      }));
      if (stateRef.current.voiceSettings.autoSpeak && !isSpeakingRef.current) {
        speakReply(text, expression, 'Excited friendly adventure buddy voice', sfx);
      }
    },
    [speakReply],
  );

  const handlePlayroomCoins = useCallback(
    (amount: number, reason: string) => {
      setState((prev) => ({
        ...prev,
        coins: prev.coins + amount,
      }));
      showTransientNotice(`+${amount} coins · ${reason}`);
    },
    [showTransientNotice],
  );

  const latestSmileyLine = useMemo(() => {
    for (let i = state.messages.length - 1; i >= 0; i--) {
      if (state.messages[i].role === 'bloop') return state.messages[i].text;
    }
    return `Hey! I'm ${state.buddyName || 'Smiley'}!`;
  }, [state.buddyName, state.messages]);

  const equippedCustomAccessory = useMemo(
    () =>
      (state.customAccessories || []).find((a) => a.id === state.equippedCustomAccessoryId) ||
      null,
    [state.customAccessories, state.equippedCustomAccessoryId],
  );

  const draw3DFrame = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number): boolean =>
      infiniteWorldRef.current?.drawPreviewFrame(ctx, width, height) ?? false,
    [],
  );

  const {
    canvasRef: pipCanvasRef,
    videoRef: pipVideoRef,
    isPipActive,
    isInAppFloat,
    pipError,
    closeFloat,
    togglePip,
  } = useSmileyPip({
    expression: state.currentExpression,
    moodLabel: state.currentMood,
    isSpeaking,
    isThinking,
    isListening,
    latestLine: latestSmileyLine,
    buddyName: state.buddyName || 'Smiley',
    buddyColor: state.buddyColor,
    equippedHat: state.equippedHat,
    draw3DFrame,
  });

  useEffect(() => {
    if (pipError) showTransientNotice(pipError);
  }, [pipError, showTransientNotice]);

  // Keep the user's live community Smiley synced whenever customization changes
  const communitySyncProfile = community.syncProfile;
  useEffect(() => {
    if (!authToken || !community.joined) return;
    const t = window.setTimeout(() => {
      communitySyncProfile();
    }, 1300);
    return () => window.clearTimeout(t);
  }, [
    authToken,
    community.joined,
    communitySyncProfile,
    state.buddyName,
    state.buddyColor,
    state.equippedCustomAccessoryId,
    state.customAccessories,
    state.playerAvatar,
    state.voiceSettings.voicePresetId,
  ]);

  const handleTestVoice = useCallback(() => {
    const preset = getVoicePreset(stateRef.current.voiceSettings.voicePresetId);
    const uname = user?.username || 'friend';
    speakReply(
      (user?.age ?? 10) <= 6
        ? `Hiii ${uname}! Yay, I'm using my ${preset.label} voice!`
        : `Yo ${uname}! Testing my ${preset.label} voice — ${preset.tagline}!`,
      'excited',
      stateRef.current.voiceSettings.voiceStyleNote || preset.stylePrompt,
      'boing',
      true,
    );
  }, [speakReply, user]);

  if (isCheckingSession) {
    return (
      <div className="relative min-h-dvh flex items-center justify-center px-4">
        <SmileyBackdrop themeId={state.equippedTheme} />
        <div className="relative z-10 rounded-3xl bg-white/95 border border-[#CFE0EA] px-6 py-5 shadow-md flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt="Smiley Buddy"
            className="w-10 h-10 rounded-xl object-cover"
          />
          <span className="font-display text-lg font-extrabold text-[#0D2532]">
            Waking up Smiley...
          </span>
        </div>
      </div>
    );
  }

  // Show kid-friendly Sign In / Sign Up screen when not signed in
  if (!authToken || !user) {
    return (
      <AuthScreen
        onAuthenticated={handleAuthenticated}
        initialUsername={readStorage(LAST_USERNAME_KEY) || ''}
      />
    );
  }

  // Show upgrade/sign-in gate when guest trial expires or guest taps Save Account
  if (user.isGuest && showGuestUpgrade) {
    const expired = (guestSecondsLeft ?? 0) === 0;
    return (
      <AuthScreen
        onAuthenticated={(tok, prof, mem) => {
          setShowGuestUpgrade(false);
          handleAuthenticated(tok, prof, mem);
        }}
        upgradeToken={authToken}
        upgradeReason={
          expired
            ? `Your 10-minute guest trial is up! Create a free account or sign in to keep ${state.buddyName || 'Smiley'} and keep playing.`
            : `Save your free account now so you never lose ${state.buddyName || 'Smiley'}, your custom accessories, or coins!`
        }
        onCancelUpgrade={expired ? undefined : () => setShowGuestUpgrade(false)}
      />
    );
  }

  const navItems: Array<{id: AppTab; label: string; icon: typeof MessageCircle}> = [
    {id: 'hangout', label: 'Talk', icon: MessageCircle},
    {id: 'community', label: 'House', icon: Home},
    {id: 'play', label: 'Play', icon: Gamepad2},
    {id: 'shop', label: 'Constamize', icon: ShoppingBag},
    {id: 'screen', label: 'Show', icon: MonitorUp},
    {id: 'memory', label: 'Memory', icon: Brain},
    {id: 'device', label: 'Account', icon: User},
  ];

  const displayName = state.buddyName || 'Smiley';
  const isPlayTab = tab === 'play';
  const isCommunityTab = tab === 'community';
  const showChrome = !(isPlayTab && playFullscreen);
  const canUseMic =
    capabilities.supportsSpeechRecognition ||
    (capabilities.supportsGetUserMedia && capabilities.supportsMediaRecorder);
  const filteredProps =
    propCategory === 'all'
      ? PROP_LIBRARY
      : PROP_LIBRARY.filter((p) => p.category === propCategory);

  const handleSubmitDock = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    handleSendText(text, 'chat');
  };

  return (
    <div className="relative min-h-dvh flex flex-col text-[#0D2532] overflow-x-clip">
      {/* Full-screen Infinite 3D Space (unmounted during Playroom & Community House to save GPU) */}
      {isPlayTab || isCommunityTab ? (
        <SmileyBackdrop themeId={state.equippedTheme} />
      ) : (
        <InfiniteSmileyWorld
          ref={infiniteWorldRef}
          buddyName={displayName}
          buddyColor={state.buddyColor}
          equippedHat={equippedCustomAccessory ? 'none' : state.equippedHat}
          customAccessory={equippedCustomAccessory}
          themeId={state.equippedTheme}
          expression={state.currentExpression}
          isSpeaking={isSpeaking}
          isListening={isListening}
          audioLevel={audioLevel}
          sfxEnabled={state.voiceSettings.sfxEnabled}
          panelOpen={tab !== 'hangout'}
          onPoke={handlePoke}
          onPhysicsReaction={handleWorldReaction}
          onPropReaction={handleWorldReaction}
          onClipboardComplete={(items) => {
            showTransientNotice(`Drew a silly portrait after listing: ${items.slice(0, 3).join(', ')}!`);
          }}
          onActivePropChange={setActivePropLabel}
        />
      )}

      {/* Keep PiP canvas & video sized so iOS/iPadOS Safari actually decodes frames before entering PiP */}
      <canvas
        ref={pipCanvasRef}
        width={480}
        height={480}
        className="fixed bottom-0 right-0 w-16 h-16 opacity-[0.02] pointer-events-none"
        aria-hidden="true"
      />
      <video
        ref={pipVideoRef}
        muted
        playsInline
        autoPlay
        className="fixed bottom-0 right-0 w-16 h-16 opacity-[0.02] pointer-events-none"
        aria-hidden="true"
      />

      {isInAppFloat && (
        <FloatingMiniBuddy
          buddyName={displayName}
          buddyColor={state.buddyColor}
          equippedHat={state.equippedHat}
          expression={state.currentExpression}
          moodLabel={state.currentMood}
          isSpeaking={isSpeaking}
          isListening={isListening}
          latestLine={latestSmileyLine}
          draw3DFrame={draw3DFrame}
          onPoke={() => {
            handlePoke();
            infiniteWorldRef.current?.pulsePoke();
          }}
          onStopSpeaking={() => {
            stopAllSpeech(setAudioLevel);
            setIsSpeaking(false);
          }}
          onClose={closeFloat}
        />
      )}

      {/* Minimal Top Bar — zero backdrop-blur over WebGL! Hidden in Playroom fullscreen */}
      {showChrome && (
        <header className="sticky top-0 z-30 bg-white/88 border-b border-[#CFE0EA]/90 pt-safe">
          <div className="max-w-7xl mx-auto h-13 sm:h-14 px-3.5 sm:px-6 flex items-center justify-between gap-3">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setTab('hangout');
                setPropsDrawerOpen(false);
                setChatDrawerOpen(false);
              }}
              className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0D2532] whitespace-nowrap shrink-0"
            >
              <img
                src="/pwa-192x192.png"
                alt="Smiley Buddy icon"
                className="w-8 h-8 rounded-xl object-cover shadow-sm border border-white/80"
              />
              <span>{displayName}</span>
            </a>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {user.isGuest && guestSecondsLeft !== null && (
                <button
                  type="button"
                  onClick={() => setShowGuestUpgrade(true)}
                  title="Save your account to keep Smiley forever!"
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-[11px] font-extrabold text-[#BE123C] hover:bg-[#FFE4E6] whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  <span>
                    Guest {Math.floor(guestSecondsLeft / 60)}:
                    {String(guestSecondsLeft % 60).padStart(2, '0')} · Save
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('shop')}
                title="Open Constamize & Daily Rewards"
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#FFF8DB] border border-[#F2CE54] text-xs font-extrabold text-[#7D5700] hover:bg-[#FFEFB0] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5 text-[#D99B00]" />
                <span>{state.coins}</span>
              </button>
              <button
                type="button"
                onClick={togglePip}
                aria-label={isPipActive ? 'Close floating mini window' : 'Pop out floating mini window'}
                className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isPipActive
                    ? 'bg-[#E6F8F0] border-[#118C5F] text-[#0D6B48]'
                    : 'bg-white border-[#CFE0EA] text-[#0D2532] hover:border-[#0092AD]'
                }`}
              >
                <PictureInPicture2 className={`w-4 h-4 ${isPipActive ? 'text-[#118C5F]' : 'text-[#0092AD]'}`} />
                <span className="hidden sm:inline">{isPipActive ? 'Floating' : 'Float'}</span>
              </button>
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => handleUpdateVoice({autoSpeak: !state.voiceSettings.autoSpeak})}
                aria-label={state.voiceSettings.autoSpeak ? 'Mute voice' : 'Unmute voice'}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-white border border-[#CFE0EA] text-xs font-bold text-[#0D2532] hover:border-[#0092AD] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {state.voiceSettings.autoSpeak ? (
                  <>
                    <Volume2 className="w-4 h-4 text-[#0092AD]" />
                    <span className="hidden sm:inline">Voice On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4 text-[#688695]" />
                    <span className="hidden sm:inline">Muted</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main
        className={
          isPlayTab || isCommunityTab
            ? `relative z-10 flex-1 max-w-7xl w-full mx-auto ${
                isPlayTab && playFullscreen ? '' : 'px-3 sm:px-6 pt-3 sm:pt-4 pb-20 sm:pb-24'
              } flex flex-col`
            : 'relative z-10 flex-1 w-full pointer-events-none flex flex-col justify-end pb-20'
        }
      >
        {notice && showChrome && (
          <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] sm:max-w-md px-4 py-2 rounded-2xl bg-white/95 border border-[#B5DCEF] text-xs sm:text-sm font-semibold text-[#005F73] shadow-md text-center">
            {notice}
          </div>
        )}

        {community.pendingCoopInvite && showChrome && (
          <div className="pointer-events-auto fixed top-16 right-4 z-50 w-[min(92vw,340px)] rounded-2xl bg-white border border-[#9CE0C2] shadow-xl p-3.5 flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-bold text-[#0D2532]">
                <span className="text-[#0D6B48] font-extrabold">
                  {community.pendingCoopInvite.fromUsername}
                </span>{' '}
                &amp; {community.pendingCoopInvite.fromBuddyName} invited you to Co-op Play!
              </div>
              <button
                type="button"
                onClick={() => community.respondCoopInvite(community.pendingCoopInvite!, false)}
                aria-label="Dismiss invite"
                className="p-1 rounded-lg text-[#5C7A89] hover:bg-[#EEF4F8] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const inv = community.pendingCoopInvite!;
                  community.respondCoopInvite(inv, true);
                  setTab('play');
                }}
                className="flex-1 py-2 rounded-xl bg-[#118C5F] hover:bg-[#0D6B48] text-white text-xs font-extrabold cursor-pointer"
              >
                Join Co-op!
              </button>
              <button
                type="button"
                onClick={() => community.respondCoopInvite(community.pendingCoopInvite!, false)}
                className="px-3 py-2 rounded-xl bg-[#EEF4F8] hover:bg-[#DFE9F0] text-[#355A6B] text-xs font-bold cursor-pointer"
              >
                Later
              </button>
            </div>
          </div>
        )}

        {isCommunityTab ? (
          <div className="flex-1 w-full">
            <CommunityRoomPanel
              user={user}
              buddyName={displayName}
              buddyColor={state.buddyColor}
              community={community}
              onOpenCoopPlay={() => setTab('play')}
            />
          </div>
        ) : isPlayTab ? (
          <div className="flex-1 w-full">
            <PlayroomPanel
              buddyName={displayName}
              buddyColor={state.buddyColor}
              equippedHat={state.equippedHat}
              themeId={state.equippedTheme}
              playerAvatar={state.playerAvatar}
              coins={state.coins}
              sfxEnabled={state.voiceSettings.sfxEnabled}
              latestLine={latestSmileyLine}
              isListening={isListening}
              isTranscribing={isTranscribing}
              isThinking={isThinking}
              isSpeaking={isSpeaking}
              onChangePlayerAvatar={handleChangePlayerAvatar}
              onToggleListen={handleToggleListen}
              onToggleSfx={() =>
                handleUpdateVoice({sfxEnabled: !state.voiceSettings.sfxEnabled})
              }
              onOpenShop={() => setTab('shop')}
              onTalk={handleSendText}
              onReaction={handlePlayroomReaction}
              onCoins={handlePlayroomCoins}
              onHandleReady={(h) => {
                playroomHandleRef.current = h;
              }}
              onFullscreenChange={setPlayFullscreen}
              coopPartnerName={community.activeCoopRoom?.partnerName || null}
              coopPartnerPose={community.partnerCoopPose}
              coopLastLine={community.lastCoopSpeech}
              onLocalCoopPose={community.sendCoopPose}
              onLeaveCoop={community.leaveCoop}
            />
          </div>
        ) : tab === 'hangout' ? (
          <div className="w-full max-w-2xl mx-auto px-3 sm:px-5 pb-3 flex flex-col gap-2">
            {/* Subtle caption so center infinite 3D world stays wide open for dragging & props */}
            {(latestSmileyLine || activePropLabel || isThinking) && !propsDrawerOpen && !chatDrawerOpen && (
              <div className="pointer-events-none flex flex-col items-center gap-1.5">
                {activePropLabel && (
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/92 border border-[#B7DCEF] px-3 py-1 text-[11px] font-extrabold text-[#007B93] shadow-sm">
                    <Sparkles className="w-3 h-3" />
                    <span>Playing with {activePropLabel}</span>
                  </div>
                )}
                <div className="rounded-2xl bg-white/90 border border-[#DCE8F0] px-4 py-2 shadow-sm max-w-[92%] sm:max-w-lg text-center">
                  <p className={`text-xs sm:text-sm font-bold line-clamp-2 ${isThinking ? 'text-[#007B93]' : 'text-[#0D2532]'}`}>
                    {isThinking ? `${displayName} is thinking...` : latestSmileyLine}
                  </p>
                </div>
              </div>
            )}

            {/* Collapsible 32-Prop Library Drawer */}
            {propsDrawerOpen && (
              <div className="pointer-events-auto rounded-3xl bg-white/96 border border-[#CFE0EA] shadow-xl p-3.5 sm:p-4 max-h-[46dvh] flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div>
                    <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0D2532]">
                      Prop Box ({PROP_LIBRARY.length} 3D Toys)
                    </h2>
                    <p className="text-[11px] text-[#5B7888]">
                      Tap any object and {displayName} plays with it right in space!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPropsDrawerOpen(false)}
                    aria-label="Close props drawer"
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-[#5B7888] hover:bg-[#EDF5FA] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 clean-scroll">
                  {(['all', 'think', 'play', 'cozy', 'adventure'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setPropCategory(cat)}
                      className={`shrink-0 px-3 py-1 rounded-xl text-xs font-bold capitalize border cursor-pointer ${
                        propCategory === cat
                          ? 'bg-[#0092AD] border-[#0092AD] text-white'
                          : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#3C5C6C] hover:bg-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 overflow-y-auto pr-1 clean-scroll">
                  {filteredProps.map((prop) => (
                    <button
                      key={prop.id}
                      type="button"
                      onClick={() => handleTriggerProp(prop.id)}
                      className="text-left rounded-2xl bg-[#F4F9FC] hover:bg-[#E4F4FC] active:scale-[0.98] border border-[#DCE8F0] hover:border-[#8DCDE5] px-3 py-2.5 transition-all cursor-pointer"
                    >
                      <div className="text-xs font-extrabold text-[#0D2532] truncate">
                        {prop.label}
                      </div>
                      <div className="text-[10px] font-semibold text-[#5E7C8B] capitalize">
                        {prop.glbUrl ? '3D Model' : 'Special Toy'} · {prop.category}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Expandable Chat History Drawer */}
            {chatDrawerOpen && (
              <div className="pointer-events-auto rounded-3xl bg-white/96 border border-[#CFE0EA] shadow-xl p-3.5 sm:p-4 max-h-[48dvh] flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-display text-sm sm:text-base font-extrabold text-[#0D2532]">
                    Chat History
                  </span>
                  <button
                    type="button"
                    onClick={() => setChatDrawerOpen(false)}
                    aria-label="Hide chat history"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold text-[#5B7888] hover:bg-[#EDF5FA] cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                    <span>Hide</span>
                  </button>
                </div>
                <div className="overflow-y-auto pr-1 clean-scroll">
                  <ChatFeed
                    messages={state.messages}
                    isThinking={isThinking}
                    buddyName={displayName}
                    username={user.username}
                    onReplay={(msg) =>
                      speakReply(msg.text, msg.expression || 'happy', msg.speechStyle, msg.sfx, true)
                    }
                  />
                </div>
              </div>
            )}

            {/* Live voice feedback row */}
            {(isListening || isTranscribing) && (
              <div className="pointer-events-none mx-auto px-4 py-1.5 rounded-2xl bg-[#E3F6FA] border border-[#9AD2EA] text-xs font-bold text-[#005F73] shadow-sm text-center">
                {isTranscribing
                  ? 'Got it! Thinking super fast...'
                  : liveTranscript
                    ? `"${liveTranscript}"`
                    : 'Go ahead, I’m listening!'}
              </div>
            )}

            {/* Compact Floating Free-Form Talk Bar (NO premade prompt clutter!) */}
            <div className="pointer-events-auto rounded-3xl bg-white/95 border border-[#CFE0EA] shadow-lg p-2 sm:p-2.5">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleToggleListen}
                  disabled={!canUseMic || isTranscribing}
                  aria-label={isListening ? 'Stop listening' : `Talk to ${displayName}`}
                  className={`shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45 ${
                    isListening
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#0092AD] hover:bg-[#00778E] text-white'
                  }`}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                {canUseMic && (
                  <button
                    type="button"
                    onClick={handleToggleHandsFree}
                    title={handsFreeOn ? 'Turn off hands-free voice mode' : 'Keep voice always on'}
                    aria-label={handsFreeOn ? 'Turn off hands-free voice mode' : 'Keep voice always on'}
                    className={`shrink-0 w-10 h-11 rounded-2xl flex items-center justify-center border transition-colors cursor-pointer ${
                      handsFreeOn
                        ? 'bg-[#E6F8F0] border-[#118C5F] text-[#0D6B48]'
                        : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#4B6B7A] hover:border-[#0092AD]'
                    }`}
                  >
                    <Radio className="w-4 h-4" />
                  </button>
                )}

                <form onSubmit={handleSubmitDock} className="flex-1 min-w-0 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Say anything to ${displayName}...`}
                    className="flex-1 min-w-0 h-11 rounded-2xl bg-[#F4F9FC] border border-[#DCE8F0] px-3.5 text-sm text-[#0D2532] placeholder:text-[#6B8796] focus:outline-none focus:border-[#0092AD]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    aria-label="Send message"
                    className="shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center bg-[#0D2532] hover:bg-[#193B4E] disabled:opacity-35 text-white cursor-pointer active:scale-95"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setPropsDrawerOpen((v) => !v);
                    setChatDrawerOpen(false);
                  }}
                  aria-label="Open props box"
                  title="32 interactive 3D props"
                  className={`shrink-0 h-11 px-2.5 sm:px-3 rounded-2xl border inline-flex items-center gap-1 text-xs font-extrabold cursor-pointer transition-colors ${
                    propsDrawerOpen
                      ? 'bg-[#FFF3CC] border-[#EBC448] text-[#6A4800]'
                      : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#355A6B] hover:border-[#0092AD]'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span className="hidden sm:inline">Props</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setChatDrawerOpen((v) => !v);
                    setPropsDrawerOpen(false);
                  }}
                  aria-label="Open chat history"
                  title="Chat history"
                  className={`shrink-0 h-11 px-2.5 sm:px-3 rounded-2xl border inline-flex items-center gap-1 text-xs font-extrabold cursor-pointer transition-colors ${
                    chatDrawerOpen
                      ? 'bg-[#E3F6FA] border-[#0092AD] text-[#005F73]'
                      : 'bg-[#F4F9FC] border-[#DCE8F0] text-[#355A6B] hover:border-[#0092AD]'
                  }`}
                >
                  <MessageSquareText className="w-4 h-4" />
                  <span className="hidden sm:inline">Chat</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Floating side drawer on desktop so Smiley stays visible & draggable on the left! */
          <div className="pointer-events-auto w-full max-w-xl mx-auto lg:mx-0 lg:ml-auto lg:mr-6 px-3 sm:px-5 pt-4 pb-3 flex flex-col justify-end lg:justify-start">
            <div className="bg-white/95 rounded-3xl p-4 sm:p-6 border border-[#DCE8F0] shadow-xl max-h-[calc(100dvh-9.5rem)] overflow-y-auto clean-scroll">
              {tab === 'shop' && (
                <ShopPanel
                  state={state}
                  onSaveBuddyName={handleSaveBuddyName}
                  onSelectColor={handleSelectColor}
                  onUpdateVoice={handleUpdateVoice}
                  onTestVoice={handleTestVoice}
                  onSaveCustomAccessory={handleSaveCustomAccessory}
                  onEquipCustomAccessory={handleEquipCustomAccessory}
                  onDeleteCustomAccessory={handleDeleteCustomAccessory}
                  onBuyOrEquipTheme={handleBuyOrEquipTheme}
                  onClaimDailyStreak={handleClaimDailyStreak}
                  onUnlockJoke={handleUnlockJoke}
                  onChatAboutObsession={(title) => {
                    const obs = getDailyObsession();
                    setTab('hangout');
                    handleSendText(
                      `Let's talk about ${title}!`,
                      'chat',
                      undefined,
                      `${obs.title} — ${obs.promptHint}`,
                    );
                  }}
                  onGoPlay={() => setTab('play')}
                />
              )}

              {tab === 'screen' && (
                <ScreenPanel
                  capabilities={capabilities}
                  mediaMode={mediaMode}
                  previewVideoRef={previewVideoRef}
                  isAnalyzing={isAnalyzingScreen}
                  autoIntervalSec={autoIntervalSec}
                  movieMode={movieMode}
                  movieSensitivity={movieSensitivity}
                  screenError={screenError}
                  wasPausedByBackground={wasPausedByBackground}
                  observations={state.observations}
                  onStartScreen={handleStartScreen}
                  onStartCamera={handleStartCamera}
                  onStopMedia={stopMedia}
                  onLookNow={handleLookNow}
                  onUploadImage={handleUploadImage}
                  onChangeInterval={setAutoIntervalSec}
                  onToggleMovieMode={() => setMovieMode((v) => !v)}
                  onChangeMovieSensitivity={setMovieSensitivity}
                  onAskAboutHistory={handleAskAboutScreens}
                />
              )}

              {tab === 'memory' && (
                <MemoryPanel
                  state={state}
                  onAddActivity={handleAddActivity}
                  onAskAboutScreens={handleAskAboutScreens}
                  onExport={() => exportMemoryJson(state)}
                  onClearMemory={handleClearMemory}
                />
              )}

              {tab === 'device' && (
                <DeviceGuidePanel
                  user={user}
                  capabilities={capabilities}
                  voiceSettings={state.voiceSettings}
                  onUpdateVoice={handleUpdateVoice}
                  onUpdateBirthYear={handleUpdateBirthYear}
                  onSignOut={handleSignOut}
                  onTestVoice={handleTestVoice}
                />
              )}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Icon Navigation Bar — shown on BOTH mobile & desktop, hidden in Playroom fullscreen */}
      {showChrome && (
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 border-t border-[#DCE8F0] pb-safe shadow-[0_-2px_12px_rgba(13,37,50,0.06)]"
        >
          <div className="max-w-3xl mx-auto grid grid-cols-7 h-16 px-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    if (item.id !== 'hangout') {
                      setPropsDrawerOpen(false);
                      setChatDrawerOpen(false);
                    }
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-2xl my-1 text-[10px] sm:text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'text-[#00859E] bg-[#E8F6FB]'
                      : 'text-[#5C7A89] hover:text-[#0D2532]'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-[2]'}`} />
                  <span className="truncate max-w-full px-0.5">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-50 inline-flex items-center gap-2 rounded-xl bg-[#B4690E] px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline right now</span>
        </div>
      )}
      {/* Always-mounted offscreen video so live screen sharing NEVER stops when switching tabs or chatting */}
      <video
        ref={bgVideoRef}
        autoPlay
        playsInline
        muted
        aria-hidden="true"
        className="pointer-events-none fixed -left-10 -top-10 w-px h-px opacity-0"
      />
    </div>
  );
}
