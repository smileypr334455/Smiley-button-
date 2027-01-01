/**
 * Lightweight, family-friendly profanity detection & censoring.
 * Uses word boundaries and common leetspeak normalization to block swears
 * without false-positiving innocent words (e.g. "class", "grass", "hello",
 * "shell", "assistant", "grape", "sheet", "scunthorpe", "button").
 */

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '3': 'e',
  '4': 'a',
  '@': 'a',
  '5': 's',
  '$': 's',
  '7': 't',
  '+': 't',
  '8': 'b',
  '9': 'g',
};

const STRICT_WORD_PATTERNS: RegExp[] = [
  /\bf+[\W_]*u+[\W_]*c+[\W_]*k+(?:e+r+s?|i+n+g?|e+d+|s+|t+a+r+d+)?\b/i,
  /\bm+o+t+h+e+r+[\W_]*f+u+c+k+(?:e+r+s?|i+n+g?)?\b/i,
  /\bf+[\W_]*u+[\W_]*k+(?:i+n+g?|e+r+s?)?\b/i,
  /\bs+[\W_]*h+[\W_]*i+[\W_]*t+(?:t+y+|t+i+n+g+|s+|e+r+s?|h+e+a+d+)?\b/i,
  /\bb+[\W_]*u+[\W_]*l+[\W_]*l+[\W_]*s+h+i+t+\b/i,
  /\bb+[\W_]*i+[\W_]*t+[\W_]*c+[\W_]*h+(?:e+s+|y+|i+n+g?)?\b/i,
  /\ba+[\W_]*s+[\W_]*s+[\W_]*h+[\W_]*o+[\W_]*l+[\W_]*e+s?\b/i,
  /\ba+[\W_]*s+[\W_]*s+(?:h+a+t+|w+i+p+e+|c+l+o+w+n+)\b/i,
  /\bd+[\W_]*a+[\W_]*m+[\W_]*n+(?:i+t+|e+d+)?\b/i,
  /\bc+[\W_]*r+[\W_]*a+[\W_]*p+(?:p+y+|s+)?\b/i,
  /\bd+[\W_]*i+[\W_]*c+[\W_]*k+(?:h+e+a+d+|s+)?\b/i,
  /\bp+[\W_]*u+[\W_]*s+[\W_]*s+[\W_]*y+\b/i,
  /\bc+[\W_]*u+[\W_]*n+[\W_]*t+s?\b/i,
  /\bw+[\W_]*h+[\W_]*o+[\W_]*r+[\W_]*e+s?\b/i,
  /\bs+[\W_]*l+[\W_]*u+[\W_]*t+(?:s+|t+y+)?\b/i,
  /\bb+[\W_]*a+[\W_]*s+[\W_]*t+[\W_]*a+[\W_]*r+[\W_]*d+s?\b/i,
  /\bn+[\W_]*i+[\W_]*g+[\W_]*g+(?:a+s?|e+r+s?|z+)?\b/i,
  /\bf+[\W_]*a+[\W_]*g+(?:g+o+t+s?|s+)?\b/i,
  /\br+[\W_]*e+[\W_]*t+[\W_]*a+[\W_]*r+[\W_]*d+(?:e+d+|s+)?\b/i,
  /\bp+[\W_]*i+[\W_]*s+[\W_]*s+(?:e+d+|i+n+g?|o+f+f+)?\b/i,
  /\bc+[\W_]*o+[\W_]*c+[\W_]*k+(?:s+u+c+k+e+r+|s+)?\b/i,
  /\bw+[\W_]*t+[\W_]*f+\b/i,
  /\bs+[\W_]*t+[\W_]*f+[\W_]*u+\b/i,
  /\bk+[\W_]*y+[\W_]*s+\b/i,
  /\bf+[\W_]*o+[\W_]*c+[\W_]*k+\b/i,
  /\bf+[\W_]*r+[\W_]*i+[\W_]*c+[\W_]*k+\b/i,
  /\ba+[\W_]*s+[\W_]*s+\b/i,
  /\bh+[\W_]*e+[\W_]*l+[\W_]*l+\b/i,
  /\bwhat the hell\b/i,
  /\bgo to hell\b/i,
  /\bshut the hell\b/i,
];

// Soft false-positive guard for "hell" when someone writes standalone "hell" vs "hello" —
// `\bhell\b` already excludes "hello", "shell", "Michelle", "helpful".
// Keep standalone words strict while normalizing basic leetspeak token-by-token.
function normalizeToken(token: string): string {
  return token
    .toLowerCase()
    .split('')
    .map((ch) => LEET_MAP[ch] ?? ch)
    .join('');
}

function normalizeTextForCheck(input: string): string {
  return input
    .replace(/\u200B|\u200C|\u200D|\uFEFF/g, '')
    .split(/\s+/)
    .map((tok) => normalizeToken(tok))
    .join(' ');
}

function collapseSpacedLetters(input: string): string {
  // Detects simple evasion like "f u c k" or "s.h.i.t"
  return input
    .toLowerCase()
    .replace(/\b([a-z])(?:[\s._*-]+([a-z])){2,}\b/g, (match) =>
      match.replace(/[\s._*-]+/g, '')
    );
}

export function hasProfanity(text: string): boolean {
  if (!text) return false;
  const raw = String(text);
  const normalized = normalizeTextForCheck(raw);
  const collapsed = collapseSpacedLetters(normalized);

  for (const re of STRICT_WORD_PATTERNS) {
    if (re.test(raw) || re.test(normalized) || re.test(collapsed)) {
      return true;
    }
  }
  return false;
}

export function censorProfanity(text: string): { text: string; blocked: boolean } {
  if (!text) return { text: '', blocked: false };
  let out = String(text);
  let blocked = false;

  for (const re of STRICT_WORD_PATTERNS) {
    const globalRe = new RegExp(re.source, 'gi');
    if (globalRe.test(out)) {
      blocked = true;
      out = out.replace(new RegExp(re.source, 'gi'), (m) => '*'.repeat(Math.max(3, m.length)));
    }
  }

  // Catch leetspeak / spaced evasions cleanly without mangling innocent words
  if (!blocked && hasProfanity(out)) {
    blocked = true;
    const words = out.split(/(\s+)/);
    out = words
      .map((part) => {
        if (/^\s+$/.test(part)) return part;
        return hasProfanity(part) ? '*'.repeat(Math.max(3, part.length)) : part;
      })
      .join('');
    // Fallback if it was a multi-word spaced swear like "f u c k"
    if (hasProfanity(out)) {
      return { text: '****', blocked: true };
    }
  }

  return { text: out, blocked };
}
