export interface BuddyColorOption {
  id: string;
  name: string;
  hex: string;
  accentHex: string;
  softBg: string;
}

export interface HatItem {
  id: string;
  name: string;
  price: number;
  tagline: string;
  emoji: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface RoomThemeItem {
  id: string;
  name: string;
  price: number;
  tagline: string;
  swatch: string;
  bgGradient: string;
  faceFill: string;
  faceStroke: string;
  faceInk: string;
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  grassColor: number;
  waterColor: number;
  darkText?: boolean;
}

export interface DailyObsession {
  id: string;
  title: string;
  promptHint: string;
  greetingLine: string;
}

export interface JokeCard {
  id: string;
  title: string;
  setup: string;
  punchline: string;
}

export const BUDDY_COLORS: BuddyColorOption[] = [
  {id: 'sky', name: 'Sky Blue', hex: '#0CA4FD', accentHex: '#0077B6', softBg: '#DFF6FA'},
  {id: 'mint', name: 'Mint Pop', hex: '#14C998', accentHex: '#0D9470', softBg: '#DCF9F0'},
  {id: 'sunny', name: 'Sunny Gold', hex: '#FFB703', accentHex: '#D98C00', softBg: '#FFF4D6'},
  {id: 'coral', name: 'Coral Red', hex: '#FF5D73', accentHex: '#D6384F', softBg: '#FFE5E9'},
  {id: 'grape', name: 'Grape Purple', hex: '#8B5CF6', accentHex: '#6D28D9', softBg: '#EFE8FF'},
  {id: 'bubblegum', name: 'Bubblegum', hex: '#F472B6', accentHex: '#DB2777', softBg: '#FDE8F3'},
  {id: 'peach', name: 'Peach Fizz', hex: '#FB8500', accentHex: '#C96600', softBg: '#FFEEE0'},
  {id: 'aqua', name: 'Lagoon Aqua', hex: '#00B4D8', accentHex: '#0077B6', softBg: '#DCF4FA'},
];

export const ALLOWED_BUDDY_COLOR_HEXES = new Set(BUDDY_COLORS.map((c) => c.hex));

export function getBuddyColorOption(hex: string): BuddyColorOption {
  return BUDDY_COLORS.find((c) => c.hex.toLowerCase() === (hex || '').toLowerCase()) || BUDDY_COLORS[0];
}

export const HAT_CATALOG: HatItem[] = [
  {
    id: 'none',
    name: 'Classic Bare',
    price: 0,
    tagline: 'Pure glossy bubble-dome energy.',
    emoji: '✨',
    primaryColor: '#CBD5E1',
    secondaryColor: '#94A3B8',
  },
  {
    id: 'party',
    name: 'Party Cone',
    price: 25,
    tagline: 'Always dressed for random Tuesday confetti.',
    emoji: '🎉',
    primaryColor: '#FF5D8F',
    secondaryColor: '#FFD166',
  },
  {
    id: 'shades',
    name: 'Turbo Shades',
    price: 40,
    tagline: 'Instant +10 cool points, zero sun glare.',
    emoji: '😎',
    primaryColor: '#1E293B',
    secondaryColor: '#38BDF8',
  },
  {
    id: 'chef',
    name: 'Waffle Chef',
    price: 55,
    tagline: 'Certified inspector of syrup and pickles.',
    emoji: '👨‍🍳',
    primaryColor: '#FFFFFF',
    secondaryColor: '#E2E8F0',
  },
  {
    id: 'cowboy',
    name: 'Yeehaw Hat',
    price: 70,
    tagline: 'Fastest waffle wrangler on the island.',
    emoji: '🤠',
    primaryColor: '#B5651D',
    secondaryColor: '#D4A373',
  },
  {
    id: 'wizard',
    name: 'Star Wizard',
    price: 90,
    tagline: 'Summons floating pickles with dramatic flair.',
    emoji: '🧙',
    primaryColor: '#6D28D9',
    secondaryColor: '#FACC15',
  },
  {
    id: 'crown',
    name: 'Golden Crown',
    price: 120,
    tagline: 'Royalty of the Bouncy Island Playroom.',
    emoji: '👑',
    primaryColor: '#F59E0B',
    secondaryColor: '#EF4444',
  },
  {
    id: 'halo',
    name: 'Glow Halo',
    price: 150,
    tagline: 'Definitely innocent. Totally didn’t eat the waffles.',
    emoji: '😇',
    primaryColor: '#FDE047',
    secondaryColor: '#FEF9C3',
  },
];

export const ALLOWED_HAT_IDS = new Set(HAT_CATALOG.map((h) => h.id));

export function getHatById(id: string): HatItem {
  return HAT_CATALOG.find((h) => h.id === id) || HAT_CATALOG[0];
}

export const ROOM_THEMES: RoomThemeItem[] = [
  {
    id: 'sky',
    name: 'Warm Sky',
    price: 0,
    tagline: 'Breezy blue sky with drifting smileys.',
    swatch: 'linear-gradient(135deg, #F1F8FD 0%, #CEE7F7 100%)',
    bgGradient: 'linear-gradient(160deg, #F3F9FD 0%, #E1F1FA 46%, #CBE5F6 100%)',
    faceFill: '#EAF6FE',
    faceStroke: '#92CBE9',
    faceInk: '#6AAFD6',
    skyTop: 0x5fb8ff,
    skyBottom: 0xdff5ff,
    fogColor: 0xcbeeff,
    grassColor: 0x62cc5a,
    waterColor: 0x26b6e0,
  },
  {
    id: 'meadow',
    name: 'Mint Meadow',
    price: 45,
    tagline: 'Fresh mint picnic hills and clover vibes.',
    swatch: 'linear-gradient(135deg, #ECFDF5 0%, #A7F3D0 100%)',
    bgGradient: 'linear-gradient(160deg, #F0FDF8 0%, #D5F8EA 50%, #B4EFD7 100%)',
    faceFill: '#ECFEF6',
    faceStroke: '#6EE7B7',
    faceInk: '#10B981',
    skyTop: 0x3ec5a0,
    skyBottom: 0xe6fff5,
    fogColor: 0xd2f8ea,
    grassColor: 0x52c76c,
    waterColor: 0x1fb2c4,
  },
  {
    id: 'sunset',
    name: 'Sunset Beach',
    price: 65,
    tagline: 'Golden peaches, warm clouds, big grins.',
    swatch: 'linear-gradient(135deg, #FFF3E0 0%, #FFBE86 100%)',
    bgGradient: 'linear-gradient(160deg, #FFF8EC 0%, #FFE6C7 48%, #FFD2A6 100%)',
    faceFill: '#FFF8EF',
    faceStroke: '#F6AD7B',
    faceInk: '#E07A3F',
    skyTop: 0xff8c5a,
    skyBottom: 0xffe5b8,
    fogColor: 0xffdfb2,
    grassColor: 0x7bc24a,
    waterColor: 0x289cc9,
  },
  {
    id: 'bubblegum',
    name: 'Bubblegum Cloud',
    price: 80,
    tagline: 'Cotton-candy sky made for goofy jumps.',
    swatch: 'linear-gradient(135deg, #FDF2F8 0%, #F9A8D4 100%)',
    bgGradient: 'linear-gradient(160deg, #FFF5FA 0%, #FCE0EE 50%, #F9C6E1 100%)',
    faceFill: '#FFF2F8',
    faceStroke: '#F48FC0',
    faceInk: '#D94D90',
    skyTop: 0xff8cc6,
    skyBottom: 0xffe6f4,
    fogColor: 0xffdcf0,
    grassColor: 0x62c97f,
    waterColor: 0x45b6e5,
  },
  {
    id: 'galaxy',
    name: 'Starlight Cove',
    price: 110,
    tagline: 'Dreamy twilight sky full of island fireflies.',
    swatch: 'linear-gradient(135deg, #2B2D7A 0%, #6D44B8 100%)',
    bgGradient: 'linear-gradient(160deg, #E8ECFF 0%, #CFD5FC 48%, #B9C1F7 100%)',
    faceFill: '#EEF1FF',
    faceStroke: '#9BA5EA',
    faceInk: '#5B67C9',
    skyTop: 0x1e2458,
    skyBottom: 0x6455b8,
    fogColor: 0x464291,
    grassColor: 0x3b9c74,
    waterColor: 0x1d68a8,
  },
];

export const ALLOWED_THEME_IDS = new Set(ROOM_THEMES.map((t) => t.id));

export function getThemeById(id: string): RoomThemeItem {
  return ROOM_THEMES.find((t) => t.id === id) || ROOM_THEMES[0];
}

export const DAILY_OBSESSIONS: DailyObsession[] = [
  {
    id: 'flying-pickles',
    title: 'Flying Pickles',
    promptHint: 'Today you are hilariously obsessed with flying pickles and rate snacks by crunchiness.',
    greetingLine: 'Today is officially Flying Pickle Day! Do pickles deserve tiny capes?',
  },
  {
    id: 'tiny-hats',
    title: 'Tiny Hats for Everything',
    promptHint: 'Today you believe everyday objects like toasters and goldfish look way cooler in tiny hats.',
    greetingLine: 'Important update: I decided even waffles need tiny hats today.',
  },
  {
    id: 'waffle-olympics',
    title: 'Waffle Olympics',
    promptHint: 'Today you treat everything like an epic Olympic event with dramatic maple syrup medals.',
    greetingLine: 'Welcome to the Waffle Olympics! I’m already warming up my eyebrows.',
  },
  {
    id: 'bouncy-shoes',
    title: 'Invisible Bouncy Shoes',
    promptHint: 'Today you claim you are wearing invisible bouncy moon-shoes and keep bragging about high jumps.',
    greetingLine: 'Notice anything? Yup, invisible bouncy shoes. Watch this jump—boing!',
  },
  {
    id: 'cloud-shapes',
    title: 'Goofy Cloud Inspector',
    promptHint: 'Today you are convinced clouds look like giant snacks like pancakes, tacos, and sleepy frogs.',
    greetingLine: 'I just spotted a cloud shaped like a giant pancake waving at us!',
  },
  {
    id: 'dramatic-echoes',
    title: 'Dramatic Sound Effects',
    promptHint: 'Today you love adding silly playful sound words like zoop, bonk, and kerplunk.',
    greetingLine: 'Zoop! Kerplunk! I’m practicing my world-champion sound effects today!',
  },
  {
    id: 'cheese-castle',
    title: 'Pillow Fort Architect',
    promptHint: 'Today you are designing a ridiculous pillow fort complete with a trampoline doorbell.',
    greetingLine: 'We need a pillow fort with a trampoline doorbell immediately. Agree?',
  },
];

export const SECRET_JOKES: JokeCard[] = [
  {
    id: 'joke-waffle',
    title: 'The Syrup Mystery',
    setup: 'Why did the waffle get kicked out of school?',
    punchline: 'It kept waffling on every single test answer!',
  },
  {
    id: 'joke-pickle',
    title: 'Crunchy Royalty',
    setup: 'What do you call a pickle that tells jokes?',
    punchline: 'A pretty big dill-light!',
  },
  {
    id: 'joke-cloud',
    title: 'Sky Snack',
    setup: 'What does a cloud wear under its raincoat?',
    punchline: 'Thunderwear!',
  },
  {
    id: 'joke-banana',
    title: 'Speedy Fruit',
    setup: 'Why do bananas always wear sunscreen at the beach?',
    punchline: 'Because otherwise they peel!',
  },
  {
    id: 'joke-dino',
    title: 'Tiny Arms',
    setup: 'Why can’t a T-Rex clap its hands?',
    punchline: 'Because they’re all... way too silly to reach!',
  },
  {
    id: 'joke-pizza',
    title: 'Cheesy Classic',
    setup: 'Why did the mushroom get invited to every party?',
    punchline: 'Because he’s a fungi!',
  },
  {
    id: 'joke-ghost',
    title: 'Spooky Giggle',
    setup: 'What’s a ghost’s favorite dessert after a jump scare?',
    punchline: 'I-scream!',
  },
  {
    id: 'joke-toaster',
    title: 'Breakfast Hero',
    setup: 'Why did the toast look so excited this morning?',
    punchline: 'It finally got a jam-packed schedule!',
  },
];

export const ALLOWED_JOKE_IDS = new Set(SECRET_JOKES.map((j) => j.id));

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date = new Date()): string {
  const yday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getTodayDateKey(yday);
}

export function getDailyObsession(date = new Date()): DailyObsession {
  const dayNum = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000,
  );
  return DAILY_OBSESSIONS[((dayNum % DAILY_OBSESSIONS.length) + DAILY_OBSESSIONS.length) % DAILY_OBSESSIONS.length];
}

export function sanitizeBuddyName(input: string): string {
  const cleaned = input
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/[^a-zA-Z0-9 '\-]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 18);
  return cleaned.length >= 2 ? cleaned : 'Smiley';
}
