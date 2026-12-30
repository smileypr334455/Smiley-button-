import {getThemeById} from '../lib/catalog';

type FaceMood = 'happy' | 'wink' | 'excited' | 'surprised' | 'sleepy' | 'shy';

interface DriftingFace {
  top: string;
  left: string;
  size: number;
  mood: FaceMood;
  anim: 'drift-a' | 'drift-b' | 'drift-c';
  duration: number;
  delay: number;
  opacity: number;
  rotate: number;
}

const DRIFTING_FACES: DriftingFace[] = [
  {top: '4%', left: '5%', size: 68, mood: 'happy', anim: 'drift-a', duration: 19, delay: -2, opacity: 0.56, rotate: -10},
  {top: '11%', left: '24%', size: 46, mood: 'wink', anim: 'drift-b', duration: 23, delay: -8, opacity: 0.48, rotate: 8},
  {top: '6%', left: '52%', size: 58, mood: 'excited', anim: 'drift-c', duration: 21, delay: -5, opacity: 0.45, rotate: -6},
  {top: '9%', left: '80%', size: 74, mood: 'sleepy', anim: 'drift-a', duration: 26, delay: -11, opacity: 0.52, rotate: 12},
  {top: '26%', left: '12%', size: 50, mood: 'surprised', anim: 'drift-c', duration: 20, delay: -14, opacity: 0.44, rotate: 7},
  {top: '28%', left: '89%', size: 62, mood: 'happy', anim: 'drift-b', duration: 24, delay: -4, opacity: 0.54, rotate: -12},
  {top: '44%', left: '3%', size: 78, mood: 'shy', anim: 'drift-b', duration: 27, delay: -9, opacity: 0.5, rotate: 9},
  {top: '48%', left: '72%', size: 52, mood: 'wink', anim: 'drift-a', duration: 22, delay: -15, opacity: 0.42, rotate: -8},
  {top: '64%', left: '18%', size: 64, mood: 'excited', anim: 'drift-a', duration: 25, delay: -6, opacity: 0.5, rotate: 10},
  {top: '61%', left: '91%', size: 48, mood: 'surprised', anim: 'drift-c', duration: 18, delay: -3, opacity: 0.48, rotate: -7},
  {top: '79%', left: '7%', size: 56, mood: 'sleepy', anim: 'drift-c', duration: 22, delay: -12, opacity: 0.52, rotate: -11},
  {top: '84%', left: '42%', size: 72, mood: 'happy', anim: 'drift-b', duration: 28, delay: -1, opacity: 0.46, rotate: 6},
  {top: '78%', left: '76%', size: 66, mood: 'shy', anim: 'drift-a', duration: 24, delay: -13, opacity: 0.52, rotate: -9},
  {top: '38%', left: '44%', size: 44, mood: 'wink', anim: 'drift-c', duration: 21, delay: -10, opacity: 0.34, rotate: 14},
];

function MiniSmiley({
  mood,
  size,
  fill,
  stroke,
  ink,
}: {
  mood: FaceMood;
  size: number;
  fill: string;
  stroke: string;
  ink: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="32"
        cy="32"
        r="28"
        fill={fill}
        stroke={stroke}
        strokeWidth="2.8"
      />
      {/* Soft top-left highlight arc */}
      <path
        d="M17 20C19.5 15.8 23.4 12.8 28 11.4"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.85"
      />

      {mood === 'happy' && (
        <>
          <circle cx="23" cy="27" r="3.4" fill={ink} />
          <circle cx="41" cy="27" r="3.4" fill={ink} />
          <path
            d="M21 37C24 43 40 43 43 37"
            stroke={ink}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      )}

      {mood === 'wink' && (
        <>
          <circle cx="23" cy="27" r="3.4" fill={ink} />
          <path
            d="M36 27.5C38 24.5 42 24.5 44 27.5"
            stroke={ink}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M22 38C25.5 43.2 38.5 43.2 42 37.5"
            stroke={ink}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      )}

      {mood === 'excited' && (
        <>
          <path
            d="M19.5 28C21 24 24.5 24 26 28"
            stroke={ink}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M38 28C39.5 24 43 24 44.5 28"
            stroke={ink}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M22 36.5H42C41 44.5 23 44.5 22 36.5Z"
            fill={stroke}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </>
      )}

      {mood === 'surprised' && (
        <>
          <circle cx="23" cy="26" r="3.6" fill={ink} />
          <circle cx="41" cy="26" r="3.6" fill={ink} />
          <circle
            cx="32"
            cy="40"
            r="5.2"
            fill={fill}
            stroke={ink}
            strokeWidth="2.8"
          />
        </>
      )}

      {mood === 'sleepy' && (
        <>
          <path
            d="M19 28C21 30.8 25 30.8 27 28"
            stroke={ink}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M37 28C39 30.8 43 30.8 45 28"
            stroke={ink}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M25 39C28 41.5 36 41.5 39 39"
            stroke={ink}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>
      )}

      {mood === 'shy' && (
        <>
          <circle cx="23" cy="27" r="3.1" fill={ink} />
          <circle cx="41" cy="27" r="3.1" fill={ink} />
          <ellipse cx="17.5" cy="34.5" rx="3.8" ry="2.2" fill={stroke} opacity="0.7" />
          <ellipse cx="46.5" cy="34.5" rx="3.8" ry="2.2" fill={stroke} opacity="0.7" />
          <path
            d="M26 38.5C28.5 41.5 35.5 41.5 38 38.5"
            stroke={ink}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

/** Clean warm-blue backdrop with softly drifting smiley faces matching the active theme. */
export function SmileyBackdrop({themeId = 'sky'}: {themeId?: string}) {
  const theme = getThemeById(themeId);
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-500"
      style={{background: theme.bgGradient}}
    >
      {DRIFTING_FACES.map((face, idx) => (
        <div
          key={idx}
          className={`absolute ${face.anim}`}
          style={{
            top: face.top,
            left: face.left,
            opacity: face.opacity,
            animationDuration: `${face.duration}s`,
            animationDelay: `${face.delay}s`,
          }}
        >
          <div style={{transform: `rotate(${face.rotate}deg)`}}>
            <MiniSmiley
              mood={face.mood}
              size={face.size}
              fill={theme.faceFill}
              stroke={theme.faceStroke}
              ink={theme.faceInk}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
