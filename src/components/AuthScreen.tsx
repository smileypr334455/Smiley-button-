import {useState} from 'react';
import {Eye, EyeOff, LogIn, UserPlus} from 'lucide-react';
import type {CompanionState, UserProfile} from '../types';
import {unlockAudioForIOS} from '../lib/audio';
import {SmileyBackdrop} from './SmileyBackdrop';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: UserProfile, memory: CompanionState) => void;
}

const CURRENT_YEAR = new Date().getFullYear();
const BIRTH_YEARS = Array.from({length: 98}, (_, i) => CURRENT_YEAR - 2 - i);

function getAgeTonePreview(birthYear: number): {label: string; desc: string} {
  const age = Math.max(2, CURRENT_YEAR - birthYear);
  if (age <= 6) {
    return {
      label: `Age ${age} · Super Sweet`,
      desc: 'Smiley uses simple words, gentle giggles, and stays extra nice!',
    };
  }
  if (age <= 9) {
    return {
      label: `Age ${age} · Silly Buddy`,
      desc: 'Goofy jokes, funny opinions, and playful friendly teasing!',
    };
  }
  if (age <= 12) {
    return {
      label: `Age ${age} · Cheeky Friend`,
      desc: 'Funny roasts, obvious silly lies, and joking banter!',
    };
  }
  return {
    label: `Age ${age} · Witty & Goofy`,
    desc: 'Playful sarcasm, big cartoon drama, and strong opinions!',
  };
}

export function AuthScreen({onAuthenticated}: AuthScreenProps) {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [birthYear, setBirthYear] = useState<number>(CURRENT_YEAR - 8);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const agePreview = getAgeTonePreview(birthYear);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudioForIOS();
    setError(null);
    setBusy(true);

    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/signin';
      const payload =
        mode === 'signup'
          ? {username: username.trim(), password, birthYear}
          : {username: username.trim(), password};

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmileyBuddy',
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        error?: string;
        token?: string;
        user?: UserProfile;
        memory?: CompanionState;
      };

      if (!res.ok || !data.token || !data.user || !data.memory) {
        throw new Error(data.error || 'Could not sign in. Please try again!');
      }

      onAuthenticated(data.token, data.user, data.memory);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again!');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-dvh flex items-center justify-center px-4 py-8 overflow-x-clip">
      <SmileyBackdrop />
      <div className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-sm rounded-[2rem] border border-white/80 shadow-md p-6 sm:p-8">
        {/* Friendly Smiley Buddy icon header */}
        <div className="flex flex-col items-center text-center">
          <div className="w-24 h-24 rounded-[1.5rem] overflow-hidden shadow-md mb-4 border-2 border-white">
            <img
              src="/pwa-192x192.png"
              alt="Smiley Buddy icon"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="font-display text-3xl font-extrabold text-[#0D2532]">
            Smiley Buddy
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#4B6B7A]">
            {mode === 'signup'
              ? 'Make your account so I remember our games and talk just right for your age!'
              : 'Welcome back! Sign in to hang out with me.'}
          </p>
        </div>

        {/* Big chunky mode switch */}
        <div className="mt-6 grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#EBF3F8]">
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`min-h-[46px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-[#0D2532] shadow-sm'
                : 'text-[#4F7080] hover:text-[#0D2532]'
            }`}
          >
            New Kid / Sign Up
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`min-h-[46px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
              mode === 'signin'
                ? 'bg-white text-[#0D2532] shadow-sm'
                : 'text-[#4F7080] hover:text-[#0D2532]'
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-username" className="block text-sm font-bold text-[#0D2532]">
              Username
            </label>
            <input
              id="auth-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Example: CoolGamer7"
              required
              className="w-full min-h-[52px] px-4 rounded-2xl bg-[#F7FBFD] border-2 border-[#D4E4EE] text-base text-[#0D2532] placeholder:text-[#86A1AF] focus:outline-none focus:border-[#0092AD]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-sm font-bold text-[#0D2532]">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 6 letters or numbers' : 'Enter your password'}
                required
                className="w-full min-h-[52px] pl-4 pr-12 rounded-2xl bg-[#F7FBFD] border-2 border-[#D4E4EE] text-base text-[#0D2532] placeholder:text-[#86A1AF] focus:outline-none focus:border-[#0092AD]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4D6D7D] hover:bg-[#EAF4FA] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <div className="space-y-2">
              <label htmlFor="auth-birthyear" className="block text-sm font-bold text-[#0D2532]">
                What year were you born?
              </label>
              <select
                id="auth-birthyear"
                value={birthYear}
                onChange={(e) => setBirthYear(Number(e.target.value))}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-[#F7FBFD] border-2 border-[#D4E4EE] text-base font-semibold text-[#0D2532] focus:outline-none focus:border-[#0092AD] cursor-pointer"
              >
                {BIRTH_YEARS.map((y) => {
                  const age = CURRENT_YEAR - y;
                  return (
                    <option key={y} value={y}>
                      {y} ({age} years old)
                    </option>
                  );
                })}
              </select>
              <p className="text-xs sm:text-sm text-[#006F85] bg-[#E6F6FA] rounded-xl px-3.5 py-2.5">
                <strong>{agePreview.label}:</strong> {agePreview.desc}
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-[#FDECEC] border border-[#F4C2C2] px-4 py-3 text-sm font-medium text-[#8F2424]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[56px] rounded-2xl bg-[#0092AD] hover:bg-[#00778E] active:scale-[0.98] text-white font-display text-lg font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-55"
          >
            {mode === 'signup' ? (
              <>
                <UserPlus className="w-5 h-5" />
                <span>{busy ? 'Creating account...' : 'Start Playing with Smiley!'}</span>
              </>
            ) : (
              <>
                <LogIn className="w-5 h-5" />
                <span>{busy ? 'Signing in...' : 'Sign In & Talk!'}</span>
              </>
            )}
          </button>
          <p className="text-center text-xs text-[#5C7A89]">
            Stays remembered safely on this device until you sign out.
          </p>
        </form>
      </div>
    </div>
  );
}
