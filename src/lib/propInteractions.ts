import type {Expression, SfxType} from '../types';
import type {HandGesture} from './smiley3d';

export type PropId =
  | 'clipboard'
  | 'magnifying'
  | 'notebook'
  | 'ball'
  | 'chair'
  | 'pillow'
  | 'mirror'
  | 'mic'
  | 'telescope'
  | 'backpack'
  | 'radio'
  | 'phone'
  | 'pan'
  | 'compass'
  | 'chest'
  | 'crown_prop'
  | 'potion'
  | 'star'
  | 'coin'
  | 'heart'
  | 'crystal'
  | 'snack'
  | 'key'
  | 'book'
  | 'scroll'
  | 'plant'
  | 'lamp'
  | 'stool'
  | 'couch'
  | 'crate'
  | 'bottle'
  | 'gem';

export interface PropDefinition {
  id: PropId;
  label: string;
  /** Optional real CC0 GLB path inside /public/models/props/. Bespoke props are articulated directly in Three.js. */
  glbUrl?: string;
  targetSize: number;
  category: 'play' | 'think' | 'cozy' | 'adventure';
  gesture: HandGesture;
  expression: Expression;
  sfx: SfxType;
  line: string;
  placement: 'holdRight' | 'holdLeft' | 'front' | 'under' | 'orbit' | 'freeBall' | 'clipboard';
}

/**
 * 32 interactive props (26 verified CC0 Quaternius GLB models + 6 bespoke articulated toys).
 * Every prop triggers real 3D animation, facial expressions, hand gestures, and reactions!
 */
export const PROP_LIBRARY: PropDefinition[] = [
  {
    id: 'clipboard',
    label: 'Clipboard',
    targetSize: 1.5,
    category: 'think',
    gesture: 'clipboard',
    expression: 'happy',
    sfx: 'boing',
    line: "Ooh, hold on—I'm writing ALL of that down on my official clipboard!",
    placement: 'clipboard',
  },
  {
    id: 'magnifying',
    label: 'Magnifier',
    targetSize: 1.15,
    category: 'think',
    gesture: 'magnifying',
    expression: 'shocked',
    sfx: 'gasp',
    line: 'Hold still... I detect suspiciously high levels of fun right here.',
    placement: 'holdRight',
  },
  {
    id: 'notebook',
    label: 'Notebook',
    glbUrl: '/models/props/notebook.glb',
    targetSize: 1.15,
    category: 'think',
    gesture: 'clipboard',
    expression: 'idle',
    sfx: 'none',
    line: 'Dear diary: today I floated in space and invented three new dance moves.',
    placement: 'front',
  },
  {
    id: 'ball',
    label: 'Toy Ball',
    targetSize: 0.78,
    category: 'play',
    gesture: 'cheer',
    expression: 'excited',
    sfx: 'boing',
    line: 'WHOA—bouncy ball incoming! Watch me catch it!',
    placement: 'freeBall',
  },
  {
    id: 'chair',
    label: 'Tiny Chair',
    glbUrl: '/models/props/chair.glb',
    targetSize: 1.55,
    category: 'cozy',
    gesture: 'chinRub',
    expression: 'idle',
    sfx: 'sigh',
    line: 'Pulling up my tiny chair... okay, I’m all ears!',
    placement: 'under',
  },
  {
    id: 'pillow',
    label: 'Pillow',
    targetSize: 1.35,
    category: 'cozy',
    gesture: 'sleep',
    expression: 'sigh',
    sfx: 'sigh',
    line: 'Five more minutes... zzz... don’t touch my pillow...',
    placement: 'under',
  },
  {
    id: 'mirror',
    label: 'Mirror',
    glbUrl: '/models/props/mirror.glb',
    targetSize: 1.55,
    category: 'play',
    gesture: 'wave',
    expression: 'happy',
    sfx: 'cheer',
    line: 'Look at that glossy shine! Yep, still ridiculously good-looking.',
    placement: 'front',
  },
  {
    id: 'mic',
    label: 'Toy Mic',
    targetSize: 0.92,
    category: 'play',
    gesture: 'mic',
    expression: 'excited',
    sfx: 'cheer',
    line: 'Check check! Hello infinite space, are you ready to bounce?!',
    placement: 'holdRight',
  },
  {
    id: 'telescope',
    label: 'Telescope',
    targetSize: 1.5,
    category: 'adventure',
    gesture: 'holdBoth',
    expression: 'shocked',
    sfx: 'gasp',
    line: 'Scanning the horizon... I see a giant cloud shaped like a waffle!',
    placement: 'front',
  },
  {
    id: 'backpack',
    label: 'Backpack',
    glbUrl: '/models/props/backpack.glb',
    targetSize: 1.25,
    category: 'adventure',
    gesture: 'holdBoth',
    expression: 'excited',
    sfx: 'boing',
    line: 'Packing snacks, compass, mystery key, and extra giggles for our adventure!',
    placement: 'front',
  },
  {
    id: 'radio',
    label: 'Radio',
    glbUrl: '/models/props/radio.glb',
    targetSize: 1.05,
    category: 'play',
    gesture: 'cheer',
    expression: 'excited',
    sfx: 'cheer',
    line: 'Turn it up! This imaginary beat is a certified banger.',
    placement: 'orbit',
  },
  {
    id: 'phone',
    label: 'Retro Phone',
    glbUrl: '/models/props/phone.glb',
    targetSize: 0.85,
    category: 'play',
    gesture: 'holdRight',
    expression: 'happy',
    sfx: 'boing',
    line: 'Ring ring! Hello? Yes, this is Smiley. No, I did NOT eat the snacks.',
    placement: 'holdRight',
  },
  {
    id: 'pan',
    label: 'Frying Pan',
    glbUrl: '/models/props/pan.glb',
    targetSize: 1.15,
    category: 'play',
    gesture: 'holdRight',
    expression: 'excited',
    sfx: 'boing',
    line: 'Chef mode activated! Watch this invisible pancake flip—WHOOSH!',
    placement: 'holdRight',
  },
  {
    id: 'compass',
    label: 'Compass',
    glbUrl: '/models/props/compass.glb',
    targetSize: 0.78,
    category: 'adventure',
    gesture: 'holdRight',
    expression: 'idle',
    sfx: 'none',
    line: 'North, south, east... wait, it just keeps pointing straight at snacks.',
    placement: 'holdRight',
  },
  {
    id: 'chest',
    label: 'Treasure Chest',
    glbUrl: '/models/props/chest.glb',
    targetSize: 1.4,
    category: 'adventure',
    gesture: 'cheer',
    expression: 'excited',
    sfx: 'cheer',
    line: 'JACKPOT! Look at all the shiny stuff inside this chest!',
    placement: 'front',
  },
  {
    id: 'crown_prop',
    label: 'Royal Crown',
    glbUrl: '/models/props/crown.glb',
    targetSize: 0.9,
    category: 'play',
    gesture: 'wave',
    expression: 'happy',
    sfx: 'cheer',
    line: 'Bow gently—I’m officially King of Floating Around.',
    placement: 'orbit',
  },
  {
    id: 'potion',
    label: 'Fizzy Potion',
    glbUrl: '/models/props/potion.glb',
    targetSize: 0.88,
    category: 'adventure',
    gesture: 'holdRight',
    expression: 'shocked',
    sfx: 'gasp',
    line: 'Whoa, it glows! Smells like grape soda and questionable magic.',
    placement: 'holdRight',
  },
  {
    id: 'star',
    label: 'Lucky Star',
    glbUrl: '/models/props/star.glb',
    targetSize: 0.86,
    category: 'play',
    gesture: 'cheer',
    expression: 'excited',
    sfx: 'cheer',
    line: 'Make a wish! I wish for zero homework and infinite bouncy balls.',
    placement: 'orbit',
  },
  {
    id: 'coin',
    label: 'Star Coin',
    glbUrl: '/models/props/coin.glb',
    targetSize: 0.78,
    category: 'play',
    gesture: 'holdRight',
    expression: 'happy',
    sfx: 'boing',
    line: 'Heads I pick the game, tails you ALSO let me pick the game!',
    placement: 'orbit',
  },
  {
    id: 'heart',
    label: 'Heart',
    glbUrl: '/models/props/heart.glb',
    targetSize: 0.85,
    category: 'cozy',
    gesture: 'holdBoth',
    expression: 'happy',
    sfx: 'cheer',
    line: 'Aww, you’re literally my favorite human to float around with!',
    placement: 'orbit',
  },
  {
    id: 'crystal',
    label: 'Crystal',
    glbUrl: '/models/props/crystal.glb',
    targetSize: 0.95,
    category: 'adventure',
    gesture: 'magnifying',
    expression: 'shocked',
    sfx: 'gasp',
    line: 'Shiny! Wait... is this worth ten thousand imaginary coins?',
    placement: 'front',
  },
  {
    id: 'snack',
    label: 'Snack',
    glbUrl: '/models/props/snack.glb',
    targetSize: 0.92,
    category: 'cozy',
    gesture: 'holdRight',
    expression: 'excited',
    sfx: 'boing',
    line: 'Nom nom nom! Crispy, crunchy, 100% imaginary zero calories.',
    placement: 'holdRight',
  },
  {
    id: 'key',
    label: 'Mystery Key',
    glbUrl: '/models/props/key.glb',
    targetSize: 0.92,
    category: 'adventure',
    gesture: 'holdRight',
    expression: 'idle',
    sfx: 'none',
    line: 'Wonder what secret door this key unlocks? Probably a room full of pillows.',
    placement: 'holdRight',
  },
  {
    id: 'book',
    label: 'Story Book',
    glbUrl: '/models/props/book.glb',
    targetSize: 1.0,
    category: 'think',
    gesture: 'holdBoth',
    expression: 'happy',
    sfx: 'none',
    line: 'Once upon a time, a round blue legend floated into greatness...',
    placement: 'front',
  },
  {
    id: 'scroll',
    label: 'Scroll',
    glbUrl: '/models/props/scroll.glb',
    targetSize: 1.05,
    category: 'think',
    gesture: 'holdBoth',
    expression: 'excited',
    sfx: 'gasp',
    line: 'Hear ye, hear ye! By royal order, nap time is now optional.',
    placement: 'front',
  },
  {
    id: 'plant',
    label: 'Little Plant',
    glbUrl: '/models/props/plant.glb',
    targetSize: 1.28,
    category: 'cozy',
    gesture: 'wave',
    expression: 'happy',
    sfx: 'none',
    line: 'Look how leafy he is! I named him Leafington.',
    placement: 'front',
  },
  {
    id: 'lamp',
    label: 'Desk Lamp',
    glbUrl: '/models/props/lamp.glb',
    targetSize: 1.2,
    category: 'think',
    gesture: 'point',
    expression: 'excited',
    sfx: 'gasp',
    line: 'DING! Dramatic spotlight! I just had the brightest idea ever.',
    placement: 'front',
  },
  {
    id: 'stool',
    label: 'Stool',
    glbUrl: '/models/props/stool.glb',
    targetSize: 1.15,
    category: 'cozy',
    gesture: 'cheer',
    expression: 'happy',
    sfx: 'boing',
    line: 'Watch my incredible floating stool balance trick!',
    placement: 'under',
  },
  {
    id: 'couch',
    label: 'Cozy Couch',
    glbUrl: '/models/props/couch.glb',
    targetSize: 2.1,
    category: 'cozy',
    gesture: 'sleep',
    expression: 'happy',
    sfx: 'sigh',
    line: 'Maximum chill unlocked. Slide over, there’s plenty of couch!',
    placement: 'under',
  },
  {
    id: 'crate',
    label: 'Crate',
    glbUrl: '/models/props/crate.glb',
    targetSize: 1.2,
    category: 'adventure',
    gesture: 'point',
    expression: 'shocked',
    sfx: 'boing',
    line: 'Peekaboo! What do you think is hiding in this box?',
    placement: 'front',
  },
  {
    id: 'bottle',
    label: 'Water Bottle',
    glbUrl: '/models/props/bottle.glb',
    targetSize: 0.82,
    category: 'cozy',
    gesture: 'holdRight',
    expression: 'happy',
    sfx: 'none',
    line: 'Hydration check! Go grab a sip of water too, buddy.',
    placement: 'holdRight',
  },
  {
    id: 'gem',
    label: 'Sparkle Gem',
    glbUrl: '/models/props/gem.glb',
    targetSize: 0.82,
    category: 'adventure',
    gesture: 'holdRight',
    expression: 'excited',
    sfx: 'cheer',
    line: 'Ooooh, shiny pink gem! Definitely keeping this in my backpack.',
    placement: 'orbit',
  },
];

export function getPropById(id: PropId): PropDefinition {
  return PROP_LIBRARY.find((p) => p.id === id) || PROP_LIBRARY[0];
}

/**
 * Extract list items from ANY user message (games, food, movies, ideas, chores, numbers, etc.)
 * e.g. "We could play Roblox, Fortnite or Minecraft" -> ["Roblox", "Fortnite", "Minecraft"]
 */
export function extractListItemsFromText(raw: string): string[] {
  const text = raw.trim();
  if (!text) return [];

  // Strip common lead-ins cleanly
  const body = text
    .replace(
      /^(we\s+(could|can|should|might|wanna|want\s+to)\s+(play|watch|eat|do|make|try|pick|get|go|build|buy)?|let'?s\s+(play|watch|eat|do|make|list|pick|choose)|write\s+down|make\s+a\s+list\s+of|put\s+on\s+(your|the)\s+clipboard|my\s+list\s*(is|:)|options\s*(are|:)|ideas\s*(are|:)|i\s+(like|want|wanna)|how\s+about|maybe|either|should\s+we\s+(do|play|watch|eat|pick|try)?)\s+/i,
      '',
    )
    .replace(/[.!?]+$/g, '')
    .replace(/\b(etc\.?|and\s+stuff|or\s+whatever|or\s+something|you\s+know)\s*$/i, '')
    .trim();

  // Case 1: numbered list ("1. foo 2. bar" or "1) foo 2) bar")
  const numbered = body
    .split(/\s*\d+[.)]\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 36);
  if (numbered.length >= 2) {
    return numbered.slice(0, 6);
  }

  // Case 2: comma-separated list (with optional "and" / "or")
  if (body.includes(',')) {
    const parts = body
      .split(/,|\s+\b(?:and|or)\b\s+/i)
      .map((s) => s.replace(/^(?:maybe|like|some|a|an|the|do|play|watch|eat)\s+/i, '').trim())
      .filter((s) => s.length >= 2 && s.length <= 36);
    if (parts.length >= 2) {
      return parts.slice(0, 6);
    }
  }

  // Case 3: "X or Y" / "this or that" / "X and Y" choices (even casual phrasing!)
  const conj = body
    .split(/\s+\b(?:or|and)\b\s+/i)
    .map((s) => s.replace(/^(?:maybe|like|some|a|an|the|do|play|watch|eat|either)\s+/i, '').trim())
    .filter((s) => s.length >= 2 && s.length <= 32 && s.split(/\s+/).length <= 4);
  if (
    conj.length >= 2 &&
    (/\b(this\s+or\s+that|could|can\s+do|should\s+do|play|watch|eat|pick|choose|list|write|ideas|options|between|favorite|favorites|plan|plans|decide|either|maybe|let'?s)\b/i.test(
      text,
    ) ||
      /\bor\b/i.test(body))
  ) {
    return conj.slice(0, 6);
  }

  // Case 4: explicit clipboard / list / brainstorming trigger without commas
  if (
    /\b(clipboard|write\s+down|jot\s+down|take\s+notes?|make\s+a\s+list|our\s+options|our\s+ideas|brainstorm|what\s+should\s+we\s+do|draw\s+me|drawing\s+of\s+yourself|things\s+to\s+do|plan\s+it\s+out)\b/i.test(
      text,
    )
  ) {
    return ['Idea #1', 'Idea #2', 'Best plan!'];
  }

  return [];
}

/**
 * Automatically pick the right interactive prop & animation from natural speech!
 * Checks the user's message first (so Smiley reacts immediately to what YOU say),
 * then falls back to cues inside Smiley's reply.
 */
export function autoDetectPropFromConversation(
  userText: string,
  replyText = '',
): {propId: PropId; listItems?: string[]} | null {
  const u = userText.trim();
  const r = replyText.trim();

  // 1. Clipboard wins immediately whenever the user gives a list, options, or "this or that"!
  const userList = extractListItemsFromText(u);
  if (userList.length >= 2) {
    return {propId: 'clipboard', listItems: userList};
  }

  const rules: Array<{id: PropId; re: RegExp}> = [
    // Cozy / Sleep / Tired
    {
      id: 'pillow',
      re: /\b(tired|sleepy|exhausted|need\s+sleep|go\s+to\s+sleep|falling\s+asleep|take\s+a\s+nap|\bnap\b|bedtime|good\s*night|\bgn\b|yawn|yawning|so\s+eepy|eepy|rest\s+my\s+eyes|pillow|snooze|zzz|drowsy)\b/i,
    },
    // Sit down / Serious talk / Story / News -> Tiny Chair + Chin Rub!
    {
      id: 'chair',
      re: /\b(sit\s+down|have\s+a\s+seat|take\s+a\s+seat|pull\s+up\s+a\s+chair|gonna\s+have\s+to\s+sit|need\s+to\s+sit|sit\s+for\s+this|serious\s+(talk|news|thing)|big\s+news|tea\s+to\s+spill|spill\s+the\s+tea|listen\s+up|sit\s+still|tiny\s+chair|chair)\b/i,
    },
    // Singing / Music / Performing -> Toy Mic!
    {
      id: 'mic',
      re: /\b(let'?s\s+sing|\bsing\b|singing|karaoke|concert|\brap\b|rapping|perform|microphone|\bmic\b|beatbox|talent\s+show|a\s+song|this\s+song|music\s+time|drop\s+a\s+verse|freestyle)\b/i,
    },
    // Detective / Investigating / Clues -> Magnifying Glass!
    {
      id: 'magnifying',
      re: /\b(investigate|detective|\bclue\b|clues|mystery|suspicious|\bsus\b|inspect|zoom\s+in|look\s+closer|check\s+this\s+out|magnifying|search\s+for|what\s+is\s+that)\b/i,
    },
    // Stargazing / Sky / Space -> Telescope!
    {
      id: 'telescope',
      re: /\b(telescope|stars|stargaz|planet|planets|moon|galaxy|constellation|outer\s+space|look\s+at\s+the\s+sky|far\s+away|horizon|alien|ufo)\b/i,
    },
    // Appearance / Hats / Outfits -> Mirror!
    {
      id: 'mirror',
      re: /\b(mirror|how\s+do\s+i\s+look|do\s+i\s+look|check\s+yourself|your\s+hat|new\s+hat|new\s+colou?r|outfit|handsome|pretty|reflection|drip|style)\b/i,
    },
    // Adventure / Trip / Packing -> Backpack!
    {
      id: 'backpack',
      re: /\b(adventure|backpack|pack\s+(up|our|my|the)|road\s+trip|hiking|camping|vacation|explore|quest|journey|travel)\b/i,
    },
    // Ball / Catch / Sports -> Toy Ball!
    {
      id: 'ball',
      re: /\b(toy\s+ball|\bball\b|catch|throw\s+it|bounce|soccer|basketball|fetch|dodgeball|toss)\b/i,
    },
    // Dance / Party / Beats -> Radio!
    {
      id: 'radio',
      re: /\b(dance|dancing|party|boombox|radio|turn\s+it\s+up|vibe|jam\s+out|\bdj\b|banger|groove)\b/i,
    },
    // Notes / Diary / Homework / Reading -> Notebook / Book!
    {
      id: 'notebook',
      re: /\b(diary|journal|homework|study|studying|take\s+notes?|remember\s+this|notebook)\b/i,
    },
    {
      id: 'book',
      re: /\b(read\s+a\s+book|story\s*time|tell\s+(me\s+)?a\s+story|novel|\bbook\b)\b/i,
    },
    // Phone / Call -> Retro Phone!
    {
      id: 'phone',
      re: /\b(call\s+me|phone\s+call|ring\s+ring|facetime|answer\s+the\s+phone|retrophon|phone)\b/i,
    },
    // Cooking / Breakfast / Food -> Frying Pan / Snack!
    {
      id: 'pan',
      re: /\b(cook|cooking|bake|baking|pancake|eggs|breakfast|chef|fry|frying\s+pan|kitchen)\b/i,
    },
    {
      id: 'snack',
      re: /\b(hungry|starving|snack|snacks|pizza|cookie|cookies|waffle|waffles|taco|burger|ice\s+cream|lunch|dinner|eat\s+something)\b/i,
    },
    // Lost / Navigation -> Compass!
    {
      id: 'compass',
      re: /\b(i'?m\s+lost|we'?re\s+lost|which\s+way|direction|compass|north|south|east|west)\b/i,
    },
    // Treasure / Gold / Magic / Royalty / Love
    {
      id: 'chest',
      re: /\b(treasure|jackpot|chest|loot|pirate)\b/i,
    },
    {
      id: 'crown_prop',
      re: /\b(i'?m\s+the\s+king|you'?re\s+the\s+king|royal|queen|prince|princess|crown)\b/i,
    },
    {
      id: 'potion',
      re: /\b(potion|magic\s+spell|wizard|alchemy|elixir|brew)\b/i,
    },
    {
      id: 'heart',
      re: /\b(love\s+you|best\s+friend|bestie|miss\s+you|you'?re\s+the\s+best|thank\s+you\s+so\s+much|aw+\s*thanks|hug)\b/i,
    },
    {
      id: 'coin',
      re: /\b(rich|coins|money|jackpot|million|billion)\b/i,
    },
    {
      id: 'star',
      re: /\b(make\s+a\s+wish|lucky\s+star|shooting\s+star|superstar)\b/i,
    },
  ];

  for (const rule of rules) {
    if (rule.re.test(u)) return {propId: rule.id};
  }
  if (r) {
    const replyList = extractListItemsFromText(r);
    if (replyList.length >= 3 && /\b(list|clipboard|wrote|jotted|options)\b/i.test(r)) {
      return {propId: 'clipboard', listItems: replyList};
    }
    for (const rule of rules) {
      if (rule.re.test(r)) return {propId: rule.id};
    }
  }
  return null;
}

/** Draw the FRONT of Smiley's clipboard: ruled cream sheet with written list items. */
export function drawClipboardFront(
  ctx: CanvasRenderingContext2D,
  items: string[],
  revealedCount: number,
  writingProgress: number,
  buddyName: string,
): void {
  const W = 512;
  const H = 640;
  ctx.clearRect(0, 0, W, H);

  // Cream notebook paper
  ctx.fillStyle = '#FFFDF5';
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal ruled lines
  ctx.strokeStyle = '#CBE2F2';
  ctx.lineWidth = 2;
  for (let y = 132; y < H - 40; y += 64) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(W - 28, y);
    ctx.stroke();
  }

  // Pink margin line
  ctx.strokeStyle = '#F5B5C2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(74, 0);
  ctx.lineTo(74, H);
  ctx.stroke();

  // Header doodle
  ctx.fillStyle = '#0D2532';
  ctx.font = 'bold 40px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${buddyName}'s List!`, W / 2 + 12, 86);
  ctx.strokeStyle = '#0092AD';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(118, 102);
  ctx.quadraticCurveTo(268, 112, 418, 98);
  ctx.stroke();

  // Handwritten list lines revealed progressively
  ctx.textAlign = 'left';
  ctx.font = 'bold 34px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  items.slice(0, 6).forEach((item, i) => {
    if (i > revealedCount) return;
    const y = 186 + i * 64;
    const clean = item.slice(0, 20);
    const chars =
      i === revealedCount ? Math.max(1, Math.floor(clean.length * writingProgress)) : clean.length;
    const shown = clean.slice(0, chars);

    // Hand-drawn checkbox
    ctx.strokeStyle = '#0D2532';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, y - 28, 28, 28);
    if (i < revealedCount || writingProgress > 0.85) {
      ctx.strokeStyle = '#118C5F';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(35, y - 14);
      ctx.lineTo(44, y - 4);
      ctx.lineTo(64, y - 30);
      ctx.stroke();
    }

    ctx.fillStyle = i % 2 === 0 ? '#112A3A' : '#1E4A68';
    ctx.fillText(shown, 90, y - 4);
  });

  // Little pencil note at the bottom
  ctx.fillStyle = '#6B8796';
  ctx.font = 'italic 22px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('(wait til u see the back lol)', W / 2 + 12, H - 30);
}

/** Draw a wobbly childlike crayon stroke between two points. */
function drawCrayonLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  seed: number,
): void {
  const rand = (n: number) => Math.sin(seed * 12.9898 + n * 78.233) * 0.5;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.86;
  const steps = 14;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const jx = rand(i * 2) * 5.2;
    const jy = rand(i * 2 + 1) * 5.2;
    const x = x1 + (x2 - x1) * t + jx;
    const y = y1 + (y2 - y1) * t + jy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw the BACK of Smiley's clipboard: a funny, messy, childlike crayon/marker
 * drawing of Smiley Buddy reflecting the user's ACTUAL color and hat!
 */
export function drawClipboardChildDrawing(
  ctx: CanvasRenderingContext2D,
  buddyName: string,
  buddyColor: string,
  equippedHat: string,
): void {
  const W = 512;
  const H = 640;
  ctx.clearRect(0, 0, W, H);

  // Warm slightly wrinkled cardboard / taped drawing paper
  ctx.fillStyle = '#FFF9E8';
  ctx.fillRect(0, 0, W, H);

  // Paper tape corners!
  ctx.fillStyle = 'rgba(244, 224, 152, 0.78)';
  ctx.save();
  ctx.translate(46, 36);
  ctx.rotate(-0.42);
  ctx.fillRect(-42, -16, 84, 32);
  ctx.restore();
  ctx.save();
  ctx.translate(W - 46, 38);
  ctx.rotate(0.42);
  ctx.fillRect(-42, -16, 84, 32);
  ctx.restore();

  // Messy crayon scribbles in corners
  drawCrayonLine(ctx, 42, 578, 128, 560, '#FF9EBB', 8, 1);
  drawCrayonLine(ctx, 382, 568, 470, 585, '#86EFAC', 8, 2);
  drawCrayonLine(ctx, 38, 130, 78, 120, '#FDE047', 7, 3);

  // Title in crooked marker letters
  ctx.save();
  ctx.translate(256, 76);
  ctx.rotate(-0.045);
  ctx.fillStyle = '#EF4444';
  ctx.font = 'bold 46px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`THIS IS ME!!`, 0, 0);
  ctx.restore();

  const cx = 258;
  const cy = 330;
  const r = 128;

  // Messy crayon scribble fill inside Smiley's circle (using USER'S ACTUAL COLOR!)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = buddyColor || '#0CA4FD';
  ctx.globalAlpha = 0.25;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // Diagonal overlapping kid crayon strokes!
  for (let i = -r; i < r * 1.6; i += 17) {
    drawCrayonLine(
      ctx,
      cx - r + i,
      cy - r + 10,
      cx - r + i - 70,
      cy + r + 12,
      buddyColor || '#0CA4FD',
      15,
      i + 11,
    );
  }
  // White crayon shine blob
  drawCrayonLine(ctx, cx - 80, cy - 68, cx - 38, cy - 92, '#FFFFFF', 14, 77);
  ctx.restore();

  // Wobbly lumpy black marker outline (definitely drawn by a goofy kid!)
  ctx.save();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const wobble = Math.sin(a * 7 + 1.2) * 7 + Math.cos(a * 11) * 5;
    const px = cx + Math.cos(a) * (r + wobble);
    const py = cy + Math.sin(a) * (r + wobble * 1.15);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // Goofy uneven eyes (one slightly bigger than the other!)
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(cx - 46, cy - 16, 30, 38, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 46, cy - 22, 36, 34, 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Slightly derpy cross-ish marker pupils
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(cx - 38, cy - 10, 14, 0, Math.PI * 2);
  ctx.arc(cx + 38, cy - 22, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Big crooked sharpie grin + goofy tongue sticking out
  ctx.save();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 64, cy + 36);
  ctx.quadraticCurveTo(cx - 4, cy + 106, cx + 68, cy + 30);
  ctx.stroke();
  // Cute silly tongue
  ctx.fillStyle = '#FF5D8F';
  ctx.beginPath();
  ctx.ellipse(cx + 22, cy + 72, 18, 22, 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Two funny floating crayon hands!
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(cx + s * 172, cy + 18 + s * 22, 28, 24, s * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Draw the user's ACTUAL EQUIPPED HAT in messy kid crayon style!
  if (equippedHat === 'chef') {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.rect(cx - 56, cy - 168, 112, 48);
    ctx.fill();
    ctx.stroke();
    const puffs = [
      [cx - 44, cy - 190, 32],
      [cx, cy - 208, 38],
      [cx + 46, cy - 188, 32],
    ];
    for (const [px, py, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (equippedHat === 'party') {
    ctx.save();
    ctx.fillStyle = '#FF5D8F';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 118);
    ctx.lineTo(cx + 12, cy - 242);
    ctx.lineTo(cx + 62, cy - 112);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 246, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (equippedHat === 'crown') {
    ctx.save();
    ctx.fillStyle = '#FFC933';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 66, cy - 118);
    ctx.lineTo(cx - 72, cy - 198);
    ctx.lineTo(cx - 26, cy - 156);
    ctx.lineTo(cx, cy - 216);
    ctx.lineTo(cx + 28, cy - 156);
    ctx.lineTo(cx + 76, cy - 198);
    ctx.lineTo(cx + 68, cy - 118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (equippedHat === 'wizard') {
    ctx.save();
    ctx.fillStyle = '#7C3AED';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 122, 108, 22, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 62, cy - 128);
    ctx.lineTo(cx + 22, cy - 252);
    ctx.lineTo(cx + 64, cy - 122);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (equippedHat === 'cowboy') {
    ctx.save();
    ctx.fillStyle = '#A05B28';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 122, 114, 24, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - 56, cy - 192, 112, 74, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (equippedHat === 'halo') {
    ctx.save();
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 186, 68, 20, 0.06, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (equippedHat === 'shades') {
    ctx.save();
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#0EA5E9';
    ctx.lineWidth = 6;
    ctx.fillRect(cx - 86, cy - 42, 72, 46);
    ctx.strokeRect(cx - 86, cy - 42, 72, 46);
    ctx.fillRect(cx + 12, cy - 42, 72, 46);
    ctx.strokeRect(cx + 12, cy - 42, 72, 46);
    ctx.fillRect(cx - 14, cy - 30, 28, 10);
    ctx.restore();
  }

  // Messy crooked arrows & kid captions
  ctx.save();
  ctx.fillStyle = '#007B93';
  ctx.font = 'bold 28px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`signed: ${buddyName} :)`, cx, 536);
  ctx.fillStyle = '#EA580C';
  ctx.font = 'bold 24px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.fillText(equippedHat !== 'none' ? 'cool hat!!!' : '10/10 artist', cx, 576);
  ctx.restore();
}

/**
 * Plain wooden BACK of the one-sided clipboard — this is all the user sees
 * while Smiley is secretly writing! (No peeking!)
 */
export function drawClipboardSecretBack(
  ctx: CanvasRenderingContext2D,
  buddyName: string,
): void {
  const W = 512;
  const H = 640;
  ctx.clearRect(0, 0, W, H);

  // Warm wood-grain cork/hardboard back
  ctx.fillStyle = '#B87A3E';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(84, 48, 18, 0.14)';
  for (let y = 18; y < H; y += 28) {
    ctx.fillRect(0, y, W, 6);
  }
  ctx.strokeStyle = '#7A4B20';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Tiny masking tape + silly "NO PEEKING!" sticky note
  ctx.save();
  ctx.translate(W / 2, H / 2 - 20);
  ctx.rotate(-0.07);
  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = '#CA8A04';
  ctx.lineWidth = 5;
  ctx.fillRect(-150, -82, 300, 164);
  ctx.strokeRect(-150, -82, 300, 164);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(-46, -98, 92, 28);
  ctx.fillStyle = '#0D2532';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.fillText('NO PEEKING!!', 0, -14);
  ctx.font = 'bold 24px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.fillStyle = '#B91C1C';
  ctx.fillText(`${buddyName} is writing...`, 0, 32);
  ctx.font = 'italic 20px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('(wait for the flip!)', 0, 64);
  ctx.restore();
}

/**
 * Combined one-sided FRONT sheet revealed ONLY when Smiley flips the clipboard:
 * shows his messy written list at the top AND his funny childlike crayon portrait
 * matching the user's ACTUAL color and hat underneath!
 */
export function drawClipboardCombinedReveal(
  ctx: CanvasRenderingContext2D,
  items: string[],
  buddyName: string,
  buddyColor: string,
  equippedHat: string,
): void {
  const W = 512;
  const H = 640;
  ctx.clearRect(0, 0, W, H);

  // Cream notebook paper
  ctx.fillStyle = '#FFFDF4';
  ctx.fillRect(0, 0, W, H);

  // Ruled lines on top half
  ctx.strokeStyle = '#CBE2F2';
  ctx.lineWidth = 2;
  for (let y = 78; y <= 265; y += 38) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(W - 24, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#F5B5C2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 286);
  ctx.stroke();

  // Header
  ctx.fillStyle = '#0D2532';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.fillText(`${buddyName}'s Notes!`, W / 2 + 12, 48);

  // List items (compact top half, up to 5)
  ctx.textAlign = 'left';
  ctx.font = 'bold 23px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  items.slice(0, 5).forEach((item, i) => {
    const y = 96 + i * 37;
    ctx.strokeStyle = '#0D2532';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, y - 19, 20, 20);
    ctx.strokeStyle = '#118C5F';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(31, y - 9);
    ctx.lineTo(37, y - 2);
    ctx.lineTo(51, y - 21);
    ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? '#112A3A' : '#1E4A68';
    ctx.fillText(item.slice(0, 26), 76, y - 1);
  });

  // Divider doodle
  drawCrayonLine(ctx, 30, 286, W - 30, 290, '#EF4444', 5, 22);

  // Bottom half: funny childlike crayon portrait of Smiley!
  const cx = 256;
  const cy = 468;
  const r = 82;

  ctx.save();
  ctx.fillStyle = '#EF4444';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.translate(cx, 330);
  ctx.rotate(-0.04);
  ctx.fillText('ALSO I DREW ME!!', 0, 0);
  ctx.restore();

  // Messy crayon fill in user's ACTUAL color
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = buddyColor || '#0CA4FD';
  ctx.globalAlpha = 0.28;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  for (let i = -r; i < r * 1.6; i += 14) {
    drawCrayonLine(
      ctx,
      cx - r + i,
      cy - r + 6,
      cx - r + i - 48,
      cy + r + 8,
      buddyColor || '#0CA4FD',
      12,
      i + 9,
    );
  }
  ctx.restore();

  // Wobbly marker outline
  ctx.save();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    const wob = Math.sin(a * 7 + 1.1) * 5 + Math.cos(a * 10) * 3.5;
    const px = cx + Math.cos(a) * (r + wob);
    const py = cy + Math.sin(a) * (r + wob * 1.1);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Uneven goofy eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx - 28, cy - 12, 19, 25, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 28, cy - 16, 24, 21, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(cx - 23, cy - 8, 9, 0, Math.PI * 2);
  ctx.arc(cx + 23, cy - 15, 11, 0, Math.PI * 2);
  ctx.fill();

  // Crooked grin + goofy tongue
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy + 24);
  ctx.quadraticCurveTo(cx - 2, cy + 68, cx + 44, cy + 20);
  ctx.stroke();
  ctx.fillStyle = '#FF5D8F';
  ctx.beginPath();
  ctx.ellipse(cx + 14, cy + 47, 12, 14, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Floating hands
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx + s * 116, cy + 12 + s * 14, 19, 16, s * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // User's ACTUAL equipped hat in kid crayon style
  if (equippedHat === 'chef') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 38, cy - 108, 76, 30);
    ctx.strokeRect(cx - 38, cy - 108, 76, 30);
    for (const [px, py, pr] of [
      [cx - 28, cy - 122, 20],
      [cx, cy - 134, 24],
      [cx + 30, cy - 120, 20],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (equippedHat === 'party') {
    ctx.fillStyle = '#FF5D8F';
    ctx.beginPath();
    ctx.moveTo(cx - 36, cy - 76);
    ctx.lineTo(cx + 8, cy - 152);
    ctx.lineTo(cx + 40, cy - 72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(cx + 8, cy - 156, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (equippedHat === 'crown') {
    ctx.fillStyle = '#FFC933';
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy - 76);
    ctx.lineTo(cx - 46, cy - 128);
    ctx.lineTo(cx - 16, cy - 100);
    ctx.lineTo(cx, cy - 138);
    ctx.lineTo(cx + 18, cy - 100);
    ctx.lineTo(cx + 48, cy - 128);
    ctx.lineTo(cx + 44, cy - 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (equippedHat === 'wizard') {
    ctx.fillStyle = '#7C3AED';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 78, 68, 14, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 40, cy - 82);
    ctx.lineTo(cx + 14, cy - 156);
    ctx.lineTo(cx + 42, cy - 78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (equippedHat === 'cowboy') {
    ctx.fillStyle = '#A05B28';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 78, 72, 16, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - 36, cy - 124, 72, 48, 12);
    ctx.fill();
    ctx.stroke();
  } else if (equippedHat === 'halo') {
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 118, 44, 13, 0.06, 0, Math.PI * 2);
    ctx.stroke();
  } else if (equippedHat === 'shades') {
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#0EA5E9';
    ctx.lineWidth = 5;
    ctx.fillRect(cx - 56, cy - 28, 46, 28);
    ctx.strokeRect(cx - 56, cy - 28, 46, 28);
    ctx.fillRect(cx + 10, cy - 28, 46, 28);
    ctx.strokeRect(cx + 10, cy - 28, 46, 28);
    ctx.fillRect(cx - 10, cy - 20, 20, 8);
  }
  ctx.restore();

  // Signature caption
  ctx.fillStyle = '#007B93';
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
  ctx.fillText(`by ${buddyName} (10/10 artist)`, cx, 608);
}
