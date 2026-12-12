import type { CSSProperties, ReactNode } from 'react';
import { TRUST_LEVEL_LABELS, trustLevel, type TrustLevel } from '@/lib/trust/levels';
import type { Category } from '@/lib/demo3/data';

const AVATAR_COLORS = ['bg-amber-200 text-amber-900', 'bg-sky-200 text-sky-900', 'bg-rose-200 text-rose-900', 'bg-violet-200 text-violet-900', 'bg-teal-200 text-teal-900', 'bg-lime-200 text-lime-900'];

export function Avatar({ id, name, size = 'md' }: { id: string; name: string; size?: 'sm' | 'md' | 'lg' }) {
  const color = AVATAR_COLORS[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  const dims = size === 'lg' ? 'h-12 w-12 text-lg' : size === 'sm' ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm';
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white ${color} ${dims}`}>
      {name.charAt(0)}
    </span>
  );
}

const LEVEL_STYLES: Record<TrustLevel, string> = {
  new: 'bg-stone-100 text-stone-600',
  verified: 'bg-sky-50 text-sky-800',
  trusted: 'bg-green-50 text-green-800',
  core: 'bg-amber-50 text-amber-800',
};

/** Only the level is shown, never the number. */
export function TrustBadge({ score }: { score: number }) {
  const level = trustLevel(score);
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${LEVEL_STYLES[level]}`}>{TRUST_LEVEL_LABELS[level]}</span>;
}

export function Card({ children, className = '', lift = false, style }: { children: ReactNode; className?: string; lift?: boolean; style?: CSSProperties }) {
  return (
    <section style={style} className={`rounded-2xl border border-white/70 bg-white/80 p-5 shadow-sm shadow-stone-900/5 backdrop-blur ${lift ? 'oc-lift' : ''} ${className}`}>
      {children}
    </section>
  );
}

export function CardTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{children}</h2>
      {aside}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span className="flex flex-col">
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="text-xs text-stone-500">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-green-700' : 'bg-stone-300'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

export const ACTIVITY_EMOJI: Record<string, string> = {
  'board-games': '🎲',
  'board-small': '🎲',
  chess: '♟️',
  film: '🎬',
  cards: '🃏',
  basketball: '🏀',
  'ping-pong': '🏓',
  improv: '🎭',
  coffee: '☕',
  'series-talk': '📺',
  language: '🗣️',
  karaoke: '🎤',
};

export const CATEGORY_STYLES: Record<Category, { banner: string; chip: string }> = {
  games: { banner: 'from-emerald-600 to-teal-700', chip: 'bg-emerald-50 text-emerald-800' },
  'short-video': { banner: 'from-orange-500 to-rose-600', chip: 'bg-orange-50 text-orange-800' },
  social: { banner: 'from-sky-500 to-indigo-600', chip: 'bg-sky-50 text-sky-800' },
  streaming: { banner: 'from-violet-600 to-fuchsia-700', chip: 'bg-violet-50 text-violet-800' },
  music: { banner: 'from-pink-500 to-purple-600', chip: 'bg-pink-50 text-pink-800' },
};
