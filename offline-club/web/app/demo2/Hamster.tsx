import { FUR_COLORS, type Slot } from '@/lib/demo2/hamster';

/** Layered SVG hamster drawn for Offline Club. `look` maps slots to item ids. */
export default function Hamster({ look, size = 120, title }: { look: Partial<Record<Slot, string>>; size?: number; title?: string }) {
  const fur = FUR_COLORS[look.fur ?? 'fur-golden'] ?? FUR_COLORS['fur-golden'];
  const ink = '#2b2118';
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={title ?? 'Hamster'}>
      {/* ears */}
      <circle cx="33" cy="38" r="11" fill={fur} />
      <circle cx="87" cy="38" r="11" fill={fur} />
      <circle cx="33" cy="38" r="5.5" fill="#f2a7a7" />
      <circle cx="87" cy="38" r="5.5" fill="#f2a7a7" />
      {/* body + belly */}
      <ellipse cx="60" cy="70" rx="40" ry="36" fill={fur} />
      <ellipse cx="60" cy="82" rx="24" ry="20" fill="#fff4e4" />
      {/* paws */}
      <ellipse cx="44" cy="102" rx="8" ry="4" fill="#f2c2a0" />
      <ellipse cx="76" cy="102" rx="8" ry="4" fill="#f2c2a0" />
      {/* face */}
      <circle cx="47" cy="60" r="4.2" fill={ink} />
      <circle cx="73" cy="60" r="4.2" fill={ink} />
      <circle cx="48.4" cy="58.6" r="1.4" fill="#fff" />
      <circle cx="74.4" cy="58.6" r="1.4" fill="#fff" />
      <ellipse cx="38" cy="70" rx="6" ry="3.5" fill="#f4a3a3" opacity="0.6" />
      <ellipse cx="82" cy="70" rx="6" ry="3.5" fill="#f4a3a3" opacity="0.6" />
      <ellipse cx="60" cy="67" rx="3" ry="2.2" fill="#e57f8a" />
      <path d="M56 71 Q60 75 64 71" stroke={ink} strokeWidth="1.6" fill="none" strokeLinecap="round" />

      {look.ears === 'ears-headphones' && (
        <g>
          <path d="M24 46 Q60 4 96 46" stroke="#334155" strokeWidth="5" fill="none" strokeLinecap="round" />
          <rect x="17" y="40" width="13" height="18" rx="5" fill="#16a34a" />
          <rect x="90" y="40" width="13" height="18" rx="5" fill="#16a34a" />
        </g>
      )}
      {look.hat === 'hat-beanie' && (
        <g>
          <path d="M30 40 Q60 2 90 40 Z" fill="#dc2626" />
          <rect x="28" y="36" width="64" height="9" rx="4.5" fill="#fca5a5" />
          <circle cx="60" cy="14" r="5" fill="#fecaca" />
        </g>
      )}
      {look.hat === 'hat-sun' && (
        <g>
          <ellipse cx="60" cy="36" rx="44" ry="8" fill="#eab308" />
          <path d="M38 36 Q40 14 60 14 Q80 14 82 36 Z" fill="#facc15" />
          <rect x="38" y="30" width="44" height="5" fill="#16a34a" />
        </g>
      )}
      {look.hat === 'hat-flowers' && (
        <g>
          {[30, 42, 54, 66, 78, 90].map((x, i) => (
            <g key={x}>
              <circle cx={x} cy={i % 2 ? 33 : 30} r="5" fill={['#f472b6', '#facc15', '#a78bfa'][i % 3]} />
              <circle cx={x} cy={i % 2 ? 33 : 30} r="1.8" fill="#fff7ed" />
            </g>
          ))}
        </g>
      )}
      {look.eyes === 'eyes-round' && (
        <g stroke={ink} strokeWidth="1.8" fill="none">
          <circle cx="47" cy="60" r="8" />
          <circle cx="73" cy="60" r="8" />
          <path d="M55 60 L65 60" />
        </g>
      )}
      {look.eyes === 'eyes-sun' && (
        <g>
          <rect x="37" y="54" width="20" height="12" rx="5" fill="#111827" />
          <rect x="63" y="54" width="20" height="12" rx="5" fill="#111827" />
          <path d="M57 59 L63 59" stroke="#111827" strokeWidth="2" />
        </g>
      )}
      {look.neck === 'neck-scarf' && (
        <g>
          <path d="M28 84 Q60 98 92 84 L92 92 Q60 106 28 92 Z" fill="#2563eb" />
          <rect x="70" y="90" width="10" height="18" rx="3" fill="#1d4ed8" />
        </g>
      )}
      {look.neck === 'neck-bow' && (
        <g fill="#7c3aed">
          <path d="M60 90 L48 83 L48 97 Z" />
          <path d="M60 90 L72 83 L72 97 Z" />
          <circle cx="60" cy="90" r="3" fill="#5b21b6" />
        </g>
      )}
      {look.badge === 'badge-runner' && (
        <g>
          <path d="M54 76 L58 88 L62 88 L66 76" fill="#16a34a" />
          <circle cx="60" cy="92" r="7" fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
          <text x="60" y="95" textAnchor="middle" fontSize="8" fontWeight="700" fill="#78350f">5K</text>
        </g>
      )}
    </svg>
  );
}
