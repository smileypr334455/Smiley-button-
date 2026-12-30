export function HatIconSvg({hatId, className = 'w-11 h-11'}: {hatId: string; className?: string}) {
  switch (hatId) {
    case 'chef':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M18 34c-6 0-10-5-10-10 0-6 5-10 11-10 2-5 7-8 13-8s11 3 13 8c6 0 11 4 11 10 0 5-4 10-10 10H18z"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="17" y="34" width="30" height="17" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2.5" />
          <line x1="25" y1="36" x2="25" y2="49" stroke="#E2E8F0" strokeWidth="2" />
          <line x1="32" y1="36" x2="32" y2="49" stroke="#E2E8F0" strokeWidth="2" />
          <line x1="39" y1="36" x2="39" y2="49" stroke="#E2E8F0" strokeWidth="2" />
          <rect x="16" y="47" width="32" height="5" rx="2.5" fill="#E2E8F0" />
        </svg>
      );
    case 'party':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon points="32,12 12,52 52,52" fill="#FF5D8F" stroke="#E11D64" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M21 34 L43 34 M16 44 L48 44" stroke="#FFD166" strokeWidth="4" strokeLinecap="round" />
          <circle cx="32" cy="11" r="6" fill="#FFD166" stroke="#F59E0B" strokeWidth="2" />
        </svg>
      );
    case 'shades':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="6" y="23" width="22" height="16" rx="5" fill="#0F172A" />
          <rect x="9" y="26" width="16" height="10" rx="3" fill="#0EA5E9" />
          <path d="M12 27 L16 34" stroke="#E0F2FE" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="36" y="23" width="22" height="16" rx="5" fill="#0F172A" />
          <rect x="39" y="26" width="16" height="10" rx="3" fill="#0EA5E9" />
          <path d="M42 27 L46 34" stroke="#E0F2FE" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="27" y="27" width="10" height="4" rx="2" fill="#0F172A" />
        </svg>
      );
    case 'cowboy':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M18 39 L21 19 C22 14 27 16 32 18 C37 16 42 14 43 19 L46 39 Z" fill="#A05B28" stroke="#6F3C18" strokeWidth="2.2" />
          <rect x="18" y="33" width="28" height="6" fill="#4A2B15" />
          <rect x="28" y="32.5" width="8" height="7" rx="1.5" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" />
          <ellipse cx="32" cy="41" rx="26" ry="7" fill="#B5651D" stroke="#6F3C18" strokeWidth="2.2" />
        </svg>
      );
    case 'wizard':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M16 44 L29 10 C30 7 34 8 36 12 L48 44 Z" fill="#6D28D9" stroke="#4C1D95" strokeWidth="2.2" strokeLinejoin="round" />
          <ellipse cx="32" cy="45" rx="26" ry="7" fill="#7C3AED" stroke="#4C1D95" strokeWidth="2.2" />
          <path d="M18 41 Q32 45 46 41" fill="none" stroke="#FACC15" strokeWidth="3.5" />
          <polygon points="32,20 34,25 39,25 35,28 36.5,33 32,30 27.5,33 29,28 25,25 30,25" fill="#FACC15" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M10 46 L14 20 L25 32 L32 14 L39 32 L50 20 L54 46 Z" fill="#FFC933" stroke="#D97706" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="10" y="42" width="44" height="8" rx="3" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
          <circle cx="32" cy="46" r="3" fill="#EF4444" />
          <circle cx="20" cy="46" r="2.5" fill="#0EA5E9" />
          <circle cx="44" cy="46" r="2.5" fill="#0EA5E9" />
        </svg>
      );
    case 'halo':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="#FEF08A" strokeWidth="10" />
          <ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="#F59E0B" strokeWidth="5.5" />
          <ellipse cx="32" cy="31" rx="22" ry="9" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.7" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="20" fill="#0CA4FD" stroke="#0077B6" strokeWidth="2.5" />
          <ellipse cx="25" cy="28" rx="2.5" ry="3.8" fill="#0A1926" />
          <ellipse cx="39" cy="28" rx="2.5" ry="3.8" fill="#0A1926" />
          <path d="M23 38 Q32 45 41 38" fill="none" stroke="#0A1926" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
  }
}
