export interface VoicePreset {
  id: string;
  label: string;
  geminiVoice: string;
  baseMode: 'boy' | 'girl';
  tagline: string;
  stylePrompt: string;
  defaultPitch: number;
  defaultSpeed: number;
  swatch: string;
}

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'smiley_classic',
    label: 'Classic Goofy',
    geminiVoice: 'Puck',
    baseMode: 'boy',
    tagline: 'Cheeky bouncy best friend energy',
    stylePrompt:
      'Cheeky, goofy, lively, playful animated boy companion voice (classic Smiley buddy energy) with big personality and smooth delivery',
    defaultPitch: 1.0,
    defaultSpeed: 1.0,
    swatch: '#0CA4FD',
  },
  {
    id: 'sunny_spark',
    label: 'Sunny Spark',
    geminiVoice: 'Leda',
    baseMode: 'girl',
    tagline: 'Bright, bubbly, giggling pal',
    stylePrompt:
      'Bright, goofy, lively, playful animated girl companion voice with warm smile, smooth tone, and bouncy energy',
    defaultPitch: 1.0,
    defaultSpeed: 1.0,
    swatch: '#FF5D8F',
  },
  {
    id: 'velvet_goof',
    label: 'Smooth Velvet',
    geminiVoice: 'Charon',
    baseMode: 'boy',
    tagline: 'Silky-smooth goofy radio host',
    stylePrompt:
      'Silky-smooth, velvety, overly confident radio host trying to be hilariously goofy and charming with buttery pacing',
    defaultPitch: 0.94,
    defaultSpeed: 0.97,
    swatch: '#6366F1',
  },
  {
    id: 'cozy_mellow',
    label: 'Cozy Mellow',
    geminiVoice: 'Aoede',
    baseMode: 'girl',
    tagline: 'Warm, buttery storyteller',
    stylePrompt:
      'Ultra-smooth, warm, cozy, slightly silly best-friend storyteller voice with relaxed melodic delivery',
    defaultPitch: 0.98,
    defaultSpeed: 0.96,
    swatch: '#14C998',
  },
  {
    id: 'squeak_pop',
    label: 'Bouncy Squeak',
    geminiVoice: 'Zephyr',
    baseMode: 'girl',
    tagline: 'Peppy cartoon sparkplug',
    stylePrompt:
      'Peppy, light, super cheerful cartoon buddy voice with playful squeaks of excitement and smooth crisp diction',
    defaultPitch: 1.08,
    defaultSpeed: 1.05,
    swatch: '#FFB703',
  },
  {
    id: 'dr_wobble',
    label: 'Dr. Wobble',
    geminiVoice: 'Fenrir',
    baseMode: 'boy',
    tagline: 'Dramatic goofy inventor',
    stylePrompt:
      'Big, dramatic, theatrical cartoon inventor voice who is goofy, expressive, warm, and super fun to listen to',
    defaultPitch: 0.92,
    defaultSpeed: 1.0,
    swatch: '#F97316',
  },
  {
    id: 'turbo_kid',
    label: 'Turbo Buddy',
    geminiVoice: 'Orus',
    baseMode: 'boy',
    tagline: 'Hype gamer sidekick',
    stylePrompt:
      'Energetic, smooth, friendly gamer sidekick voice with goofy dramatic reactions and upbeat rhythm',
    defaultPitch: 1.02,
    defaultSpeed: 1.06,
    swatch: '#22D3EE',
  },
  {
    id: 'bubble_cloud',
    label: 'Bubble Cloud',
    geminiVoice: 'Kore',
    baseMode: 'girl',
    tagline: 'Soft, dreamy, silly giggle',
    stylePrompt:
      'Gentle, silky-smooth, sweet daydreamer buddy voice with playful goofy charm and soft giggles',
    defaultPitch: 1.04,
    defaultSpeed: 0.97,
    swatch: '#A855F7',
  },
];

export const DEFAULT_VOICE_PRESET_ID = 'smiley_classic';

export function getVoicePreset(presetId?: string, fallbackMode?: 'boy' | 'girl'): VoicePreset {
  if (presetId) {
    const found = VOICE_PRESETS.find((v) => v.id === presetId);
    if (found) return found;
  }
  if (fallbackMode === 'girl') {
    return VOICE_PRESETS.find((v) => v.id === 'sunny_spark') || VOICE_PRESETS[0];
  }
  return VOICE_PRESETS[0];
}
