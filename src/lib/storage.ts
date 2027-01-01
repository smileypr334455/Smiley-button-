import type {CompanionState} from '../types';

const STORAGE_KEY = 'bloop_companion_memory_v1';

export function formatTimeShort(date = new Date()): string {
  return date.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
}

export function formatDateTime(date = new Date()): string {
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const DEFAULT_STATE: CompanionState = {
  messages: [
    {
      id: 'welcome-1',
      role: 'bloop',
      text: "Hey hey hey! I'm Smiley! Don't expect me to agree with everything you say—I've got opinions, zero chill, and definitely way better taste in movies than you. What are we doing first?",
      timestamp: formatTimeShort(),
      expression: 'excited',
      sfx: 'boing',
      speechStyle: 'Bouncy goofy cartoon buddy greeting full of playful energy',
      source: 'chat',
    },
  ],
  observations: [],
  activities: [],
  personalityTraits: [
    'Loves goofy cartoon chaos and snacks',
    'Playfully stubborn when picking games or movies',
    'Easily jumpscared by horror stuff',
  ],
  memoryFacts: [],
  currentMood: 'Goofy & ready',
  currentExpression: 'excited',
  currentActivity: 'Hanging out',
  voiceSettings: {
    autoSpeak: true,
    voiceMode: 'boy',
    sfxEnabled: true,
    voicePresetId: 'smiley_classic',
    voicePitch: 1.0,
    voiceSpeed: 1.0,
    voiceStyleNote: '',
  },
  buddyName: 'Smiley',
  buddyColor: '#0CA4FD',
  coins: 50,
  ownedHats: ['none'],
  equippedHat: 'none',
  ownedThemes: ['sky'],
  equippedTheme: 'sky',
  streakCount: 0,
  lastCheckInDate: '',
  unlockedJokes: [],
  highScoreWaffles: 0,
  highScoreWins: 0,
  playerAvatar: 'boy',
  roomItems: [
    {id: 'rug-1', kind: 'rug', x: 0, z: 0.4, rotY: 0},
    {id: 'shelf-1', kind: 'bookshelf', x: -3.2, z: -3.2, rotY: 0},
    {id: 'plant-1', kind: 'plant', x: 3.3, z: -3.1, rotY: 0},
  ],
  customAccessories: [],
  equippedCustomAccessoryId: null,
};

export function loadCompanionState(): CompanionState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<CompanionState>;
    return {
      messages:
        Array.isArray(parsed.messages) && parsed.messages.length > 0
          ? parsed.messages
          : DEFAULT_STATE.messages,
      observations: Array.isArray(parsed.observations) ? parsed.observations : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      personalityTraits:
        Array.isArray(parsed.personalityTraits) && parsed.personalityTraits.length > 0
          ? parsed.personalityTraits
          : DEFAULT_STATE.personalityTraits,
      memoryFacts: Array.isArray(parsed.memoryFacts) ? parsed.memoryFacts : [],
      currentMood: parsed.currentMood || DEFAULT_STATE.currentMood,
      currentExpression: parsed.currentExpression || DEFAULT_STATE.currentExpression,
      currentActivity: parsed.currentActivity || DEFAULT_STATE.currentActivity,
      voiceSettings: {
        autoSpeak: parsed.voiceSettings?.autoSpeak !== false,
        voiceMode:
          (parsed.voiceSettings?.voiceMode as string) === 'girl' ||
          (parsed.voiceSettings?.voiceMode as string) === 'cartoon'
            ? 'girl'
            : 'boy',
        sfxEnabled: parsed.voiceSettings?.sfxEnabled !== false,
        voicePresetId:
          typeof parsed.voiceSettings?.voicePresetId === 'string'
            ? parsed.voiceSettings.voicePresetId
            : (parsed.voiceSettings?.voiceMode as string) === 'girl'
              ? 'sunny_spark'
              : 'smiley_classic',
        voicePitch:
          typeof parsed.voiceSettings?.voicePitch === 'number' && Number.isFinite(parsed.voiceSettings.voicePitch)
            ? Math.max(0.75, Math.min(1.35, parsed.voiceSettings.voicePitch))
            : 1.0,
        voiceSpeed:
          typeof parsed.voiceSettings?.voiceSpeed === 'number' && Number.isFinite(parsed.voiceSettings.voiceSpeed)
            ? Math.max(0.8, Math.min(1.35, parsed.voiceSettings.voiceSpeed))
            : 1.0,
        voiceStyleNote:
          typeof parsed.voiceSettings?.voiceStyleNote === 'string'
            ? parsed.voiceSettings.voiceStyleNote.slice(0, 80)
            : '',
      },
      buddyName: parsed.buddyName || DEFAULT_STATE.buddyName,
      buddyColor: parsed.buddyColor || DEFAULT_STATE.buddyColor,
      coins: typeof parsed.coins === 'number' ? parsed.coins : DEFAULT_STATE.coins,
      ownedHats: Array.isArray(parsed.ownedHats) && parsed.ownedHats.length ? parsed.ownedHats : ['none'],
      equippedHat: parsed.equippedHat || 'none',
      ownedThemes: Array.isArray(parsed.ownedThemes) && parsed.ownedThemes.length ? parsed.ownedThemes : ['sky'],
      equippedTheme: parsed.equippedTheme || 'sky',
      streakCount: typeof parsed.streakCount === 'number' ? parsed.streakCount : 0,
      lastCheckInDate: parsed.lastCheckInDate || '',
      unlockedJokes: Array.isArray(parsed.unlockedJokes) ? parsed.unlockedJokes : [],
      highScoreWaffles: typeof parsed.highScoreWaffles === 'number' ? parsed.highScoreWaffles : 0,
      highScoreWins: typeof parsed.highScoreWins === 'number' ? parsed.highScoreWins : 0,
      playerAvatar: parsed.playerAvatar === 'girl' ? 'girl' : 'boy',
      roomItems: Array.isArray(parsed.roomItems) ? parsed.roomItems : DEFAULT_STATE.roomItems,
      customAccessories: Array.isArray(parsed.customAccessories) ? parsed.customAccessories : [],
      equippedCustomAccessoryId:
        typeof parsed.equippedCustomAccessoryId === 'string' ? parsed.equippedCustomAccessoryId : null,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveCompanionState(state: CompanionState): void {
  try {
    // Keep message and thumbnail sizes modest so localStorage stays healthy on Safari
    const safeState: CompanionState = {
      ...state,
      messages: state.messages.slice(-80).map((m) => ({
        ...m,
        imagePreview: undefined,
      })),
      observations: state.observations.slice(-24),
      activities: state.activities.slice(-40),
      personalityTraits: state.personalityTraits.slice(-20),
      memoryFacts: state.memoryFacts.slice(-30),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeState));
  } catch {
    // Quota fallback: strip thumbnails and retry
    try {
      const lighterState: CompanionState = {
        ...state,
        messages: state.messages.slice(-50).map((m) => ({...m, imagePreview: undefined})),
        observations: state.observations.slice(-16).map((o) => ({...o, thumbnail: undefined})),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lighterState));
    } catch {
      // Ignore storage full errors silently
    }
  }
}

export function clearCompanionState(): CompanionState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return {
    ...DEFAULT_STATE,
    messages: [
      {
        id: makeId(),
        role: 'bloop',
        text: "Whoa—memory wiped! I feel suspiciously fresh, like a brand new bowling ball. Okay, who are you again and do pickles belong on waffles?",
        timestamp: formatTimeShort(),
        expression: 'shocked',
        sfx: 'gasp',
        speechStyle: 'Playfully surprised goofy cartoon reset voice',
        source: 'chat',
      },
    ],
  };
}

export function exportMemoryJson(state: CompanionState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `smiley-memory-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
