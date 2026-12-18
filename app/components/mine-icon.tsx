export function MineIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <path d="M6 58 L6 40 L16 30 L26 36 L34 24 L44 34 L58 36 L58 58 Z" fill="#8a94a3" />
      <path d="M16 30 L26 36 L34 24 L30 22 L22 28 Z" fill="#c3cad4" />
      <path d="M26 36 L34 24 L44 34 L40 40 L30 44 Z" fill="#a7b0bc" />
      <path d="M10 46 L18 42 M30 52 L36 46 M46 48 L52 44" stroke="#5f6878" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="9" y="26" width="5" height="4" fill="#f2b233" transform="rotate(-20 11 28)" />
      <rect x="49" y="18" width="4" height="4" fill="#e0892b" transform="rotate(25 51 20)" />
      <rect x="54" y="28" width="3" height="3" fill="#f2b233" />
      <path d="M22 14 L40 8 Q46 14 40 18 L26 22 Z" fill="#5d6b7e" />
      <path d="M24 14 L40 9 Q43 12 41 14 L26 19 Z" fill="#9aa6b6" />
      <rect x="34" y="14" width="8" height="8" rx="1" fill="#6f7b8c" transform="rotate(-30 38 18)" />
      <path d="M40 16 L60 4" stroke="#a86b32" strokeWidth="4" strokeLinecap="round" />
      <path d="M41 16 L60 4" stroke="#d08a4a" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
