"use client";

/**
 * Streak pieces shared by the points card and the celebration (OC75): the flame, the paw trail, and
 * the full-screen animation that plays once when the streak goes up.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { daysWord, isMilestone, streakBonus, type StreakCelebrationData, type TrailDay } from "@/lib/points";
import { TrophyIcon } from "../_ui/icons";
import { primaryButton } from "../_ui/styles";
import { Confetti } from "../_ui/ui";
// oc-pop, oc-pulse and the confetti; real pages get it from PageShell, this keeps it self-contained.
import "../_ui/motion.css";

/** The flame in three layers (outer, middle, core), drawn on a 100 × 116 box. */
const FLAME = {
  outer: "M50 6C54 26 72 34 80 56C88 80 74 108 50 110C26 108 12 88 18 64C22 50 30 42 34 34C36 46 40 52 46 54C42 38 42 22 50 6Z",
  middle: "M50 40C54 54 66 60 68 76C70 92 60 102 50 102C40 102 30 94 32 80C33 70 40 64 44 58C46 66 48 68 50 70C48 60 47 50 50 40Z",
  core: "M50 66C54 74 60 80 60 88C60 96 55 100 50 100C45 100 40 96 40 88C40 82 45 76 50 66Z",
};
const LIT = { outer: "var(--color-fur)", middle: "#ffc86b", core: "#fff4c7", stroke: "var(--color-outline)" };
const ASH = { outer: "#e7e5e4", middle: "#efedeb", core: "#fafaf9", stroke: "#a8a29e" };

/** Each layer sways on its own rhythm, from its base, so the flame looks alive. */
const FLAME_CSS = `
.oc75-fl { transform-box: fill-box; transform-origin: 50% 100%; }
.oc75-fl-a { animation: oc75-fl-a 1.9s ease-in-out infinite; }
.oc75-fl-b { animation: oc75-fl-b 1.3s ease-in-out infinite; }
.oc75-fl-c { animation: oc75-fl-c .9s ease-in-out infinite; }
@keyframes oc75-fl-a {
  0%, 100% { transform: none }
  25% { transform: scale(.97, 1.04) skewX(-2deg) }
  50% { transform: scale(1.02, .98) skewX(1.5deg) }
  75% { transform: scale(.98, 1.03) skewX(-1deg) }
}
@keyframes oc75-fl-b {
  0%, 100% { transform: none }
  33% { transform: scale(1.05, .94) skewX(3deg) }
  66% { transform: scale(.95, 1.07) skewX(-3deg) }
}
@keyframes oc75-fl-c { 0%, 100% { transform: none } 50% { transform: scale(.88, 1.12) } }
@media (prefers-reduced-motion: reduce) { .oc75-fl { animation: none !important } }
`;

/**
 * A flame for the streak of days in a row (no emoji, OC46). Grey until you went out today; with
 * flicker, a lit flame keeps moving.
 */
export function Flame({
  className = "h-[1em] w-[1em]",
  lit = true,
  flicker = false,
}: {
  className?: string;
  lit?: boolean;
  flicker?: boolean;
}) {
  const c = lit ? LIT : ASH;
  const moving = flicker && lit;
  return (
    <>
      {moving && (
        <style href="oc75-flame" precedence="medium">
          {FLAME_CSS}
        </style>
      )}
      <svg viewBox="0 0 100 116" aria-hidden className={`inline-block shrink-0 overflow-visible ${className}`}>
        <path
          d={FLAME.outer}
          fill={c.outer}
          stroke={c.stroke}
          strokeWidth="5"
          strokeLinejoin="round"
          className={moving ? "oc75-fl oc75-fl-a" : undefined}
        />
        <path d={FLAME.middle} fill={c.middle} className={moving ? "oc75-fl oc75-fl-b" : undefined} />
        <path d={FLAME.core} fill={c.core} className={moving ? "oc75-fl oc75-fl-c" : undefined} />
      </svg>
    </>
  );
}

/** A hamster paw print: one pad and four toes. Takes the text colour. */
export function Paw({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${className}`} fill="currentColor">
      <ellipse cx="12" cy="15.5" rx="5" ry="4.2" />
      <circle cx="6.2" cy="9.6" r="1.9" />
      <circle cx="9.7" cy="6.4" r="2" />
      <circle cx="14.3" cy="6.4" r="2" />
      <circle cx="17.8" cy="9.6" r="1.9" />
    </svg>
  );
}

/**
 * One day of the paw trail: a paw if you went out, a dashed ring for today if not yet, else empty.
 * With stamp, today's paw is stamped in and the chain grows to it (the celebration).
 */
export function TrailStep({ day, first, stamp = false }: { day: TrailDay; first: boolean; stamp?: boolean }) {
  const label = day.out ? "ai ieșit" : day.isToday ? "încă nu ai ieșit" : "fără ieșire";
  const stampToday = stamp && day.isToday;
  return (
    <li className="flex flex-col items-center gap-1">
      <span className={`text-[11px] font-semibold ${day.isToday ? "text-ink" : "text-stone-400"}`}>
        {day.isToday ? "Azi" : day.weekday}
      </span>
      <span className="relative flex h-9 w-full items-center justify-center">
        {day.joined && (
          // The chain to the day before; on the first day only a stub, for the streak before it.
          <span
            aria-hidden
            className={`absolute right-1/2 top-1/2 h-2.5 origin-left -translate-y-1/2 rounded-full bg-fur/70 ${first ? "w-1/2" : "w-full"} ${stampToday ? "oc75-a" : ""}`}
            style={stampToday ? { animation: `oc75-chain .35s ${T.chain}s ease-out both` } : undefined}
          />
        )}
        {day.out ? (
          <span
            key={`${day.key}-out`}
            className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 border-outline bg-fur text-outline ${stampToday ? "oc75-a" : day.isToday ? "oc-pop" : ""}`}
            style={stampToday ? { animation: `oc75-stamp .55s ${T.stamp}s cubic-bezier(.2,.8,.2,1) both` } : undefined}
          >
            <Paw />
          </span>
        ) : day.isToday ? (
          <span className="oc-pulse relative h-8 w-8 rounded-full border-2 border-dashed border-fur bg-white" />
        ) : (
          <span className="relative h-8 w-8 rounded-full bg-white/80" />
        )}
      </span>
      <span className="sr-only">
        {day.isToday ? "azi" : day.key}: {label}
      </span>
    </li>
  );
}

/** When each beat of the celebration starts, in seconds. */
const T = { flame: 0.1, flip: 0.95, words: 1.15, bonus: 1.3, trail: 1.4, chain: 1.65, stamp: 1.8, button: 2.1 };

const CSS = `
@keyframes oc75-fade { from { opacity: 0 } }
@keyframes oc75-flame-in {
  0% { opacity: 0; transform: translateY(48px) scale(.3) }
  55% { opacity: 1; transform: translateY(-6px) scale(1.12) }
  78% { transform: scale(.96) }
  100% { transform: none }
}
@keyframes oc75-flare {
  0%, 100% { transform: none }
  35% { transform: scale(1.2) rotate(-4deg) }
  65% { transform: scale(.95) rotate(3deg) }
}
@keyframes oc75-glow {
  0% { opacity: 0; transform: scale(.5) }
  30% { opacity: .9 }
  100% { opacity: 0; transform: scale(1.9) }
}
@keyframes oc75-ember {
  0% { opacity: 0; transform: translate(0, 0) scale(1) }
  15% { opacity: 1 }
  100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(.3) }
}
@keyframes oc75-num-out { from { opacity: 1; transform: none } to { opacity: 0; transform: translateY(-75%) scale(.8) } }
@keyframes oc75-num-in {
  0% { opacity: 0; transform: translateY(75%) scale(.8) }
  70% { opacity: 1; transform: translateY(-6%) scale(1.08) }
  100% { transform: none }
}
@keyframes oc75-rise { from { opacity: 0; transform: translateY(18px) } }
@keyframes oc75-stamp {
  0% { opacity: 0; transform: scale(2.4) rotate(-30deg) }
  55% { opacity: 1; transform: scale(.88) rotate(6deg) }
  100% { transform: none }
}
@keyframes oc75-chain { from { transform: scaleX(0) } }
@keyframes oc75-ignite {
  from { clip-path: inset(100% -30% -30% -30%) }
  to { clip-path: inset(-30% -30% -30% -30%) }
}
@keyframes oc75-ash-out { from { opacity: 1 } to { opacity: 0 } }
@keyframes oc75-glow-in { from { opacity: 0; transform: scale(.6) } }
@keyframes oc75-breathe { 0%, 100% { opacity: 1; transform: none } 50% { opacity: .6; transform: scale(1.08) } }
@media (prefers-reduced-motion: reduce) { .oc75-a { animation: none !important } }
`;

const rise = (delay: number): CSSProperties => ({ animation: `oc75-rise .5s ${delay}s cubic-bezier(.2,.8,.2,1) both` });

/** Sparks rising off the flame from the moment it lights, then on and on. Fixed values, so every render looks the same. */
const EMBERS = Array.from({ length: 12 }, (_, i) => ({
  dx: ((i * 37) % 70) - 35,
  dy: -80 - ((i * 23) % 60),
  size: 4 + (i % 3) * 2,
  color: ["var(--color-fur)", "#ffc86b", "var(--color-blush)"][i % 3],
  duration: 1.3 + (i % 4) * 0.25,
  delay: T.flip + (i % 6) * 0.07,
}));

/**
 * Full screen, once, when the streak goes up: the grey flame pops in and catches fire as the number
 * turns over from the old streak to the new one, with sparks and confetti; the flame keeps
 * flickering, today's paw is stamped on the trail, and
 * "Continuă" closes it. With reduced motion it simply shows the end state.
 */
export function StreakCelebration({ from, to, trail, onClose }: StreakCelebrationData & { onClose: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const [burst, setBurst] = useState(false);
  const milestone = isMilestone(to);
  // Parents re-render (the activity page ticks every second); keep the latest onClose without
  // restarting the animation's effect.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = reduced ? undefined : window.setTimeout(() => setBurst(true), T.flip * 1000);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      window.clearTimeout(timer);
    };
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="streak-up-title"
      className="oc75-a fixed inset-0 z-[100] overflow-y-auto bg-cream bg-[radial-gradient(circle_at_50%_28%,var(--color-butter),transparent_62%)]"
      style={{ animation: "oc75-fade .3s ease-out both" }}
    >
      <style>{CSS}</style>
      <div className="relative mx-auto flex min-h-full max-w-sm flex-col items-center justify-center gap-4 px-6 py-10 text-center">
        <div className="relative flex h-48 w-48 items-center justify-center">
          {/* A warm glow that comes on with the fire and keeps breathing. */}
          <span
            aria-hidden
            className="oc75-a absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgb(253_162_69/0.45)_0%,rgb(253_230_138/0.35)_45%,transparent_70%)]"
            style={{
              animation: `oc75-glow-in .6s ${T.flip}s ease-out both, oc75-breathe 2.2s ${T.flip + 0.6}s ease-in-out infinite`,
            }}
          />
          {/* One ring of light when it catches. */}
          <span
            aria-hidden
            className="oc75-a absolute inset-6 rounded-full bg-butter opacity-0"
            style={{ animation: `oc75-glow .9s ${T.flip}s ease-out both` }}
          />
          <div className="oc75-a" style={{ animation: `oc75-flame-in .7s ${T.flame}s cubic-bezier(.2,.8,.2,1) both` }}>
            <div className="oc75-a" style={{ animation: `oc75-flare .6s ${T.flip}s ease-in-out both` }}>
              {/* Grey first (not lit yet today), then the fire climbs up it as the number turns over. */}
              <div className="relative h-44 w-[9.5rem]">
                <div
                  className="oc75-a absolute inset-0 opacity-0"
                  style={{ animation: `oc75-ash-out .2s ${T.flip + 0.4}s linear both` }}
                >
                  <Flame className="h-full w-full" lit={false} />
                </div>
                <div
                  className="oc75-a absolute inset-0"
                  style={{ animation: `oc75-ignite .5s ${T.flip - 0.05}s cubic-bezier(.3,.7,.3,1) both` }}
                >
                  <Flame className="h-full w-full drop-shadow-[0_10px_18px_rgb(122_62_18/0.25)]" lit flicker />
                </div>
              </div>
            </div>
          </div>
          {EMBERS.map((e, i) => (
            <span
              key={i}
              aria-hidden
              className="oc75-a absolute left-1/2 top-[30%] rounded-full opacity-0"
              style={
                {
                  width: e.size,
                  height: e.size,
                  backgroundColor: e.color,
                  "--dx": `${e.dx}px`,
                  "--dy": `${e.dy}px`,
                  animation: `oc75-ember ${e.duration}s ${e.delay}s ease-out infinite`,
                } as CSSProperties
              }
            />
          ))}
          {burst && <Confetti pieces={36} />}
        </div>

        <h2 id="streak-up-title" className="flex flex-col items-center">
          <span className="grid text-8xl font-bold leading-none tabular-nums text-outline">
            <span
              aria-hidden
              className="oc75-a opacity-0 [grid-area:1/1]"
              style={{ animation: `oc75-num-out .35s ${T.flip}s ease-in both` }}
            >
              {from}
            </span>
            <span className="oc75-a [grid-area:1/1]" style={{ animation: `oc75-num-in .5s ${T.flip + 0.1}s cubic-bezier(.2,.8,.2,1) both` }}>
              {to}
            </span>
          </span>
          <span className="oc75-a mt-2 text-2xl font-bold" style={rise(T.words)}>
            {daysWord(to)} la rând!
          </span>
        </h2>

        <p className="oc75-a text-sm text-stone-600" style={rise(T.words + 0.05)}>
          {to === 1
            ? "Primul pas e făcut. Ieși și mâine ca să ții flacăra aprinsă."
            : "Ai ieșit din nou afară. Ține-o tot așa și mâine!"}
        </p>

        <p className="oc75-a rounded-full bg-butter px-4 py-1.5 text-sm font-bold text-ink" style={rise(T.bonus)}>
          +{streakBonus(to)} bănuți pentru ziua {to}
        </p>

        {milestone && (
          <p
            className="oc75-a flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-sm font-bold shadow-sm"
            style={rise(T.bonus + 0.1)}
          >
            <TrophyIcon className="h-4 w-4 text-outline" aria-hidden />
            Prag atins: {to} {daysWord(to)}!
          </p>
        )}

        <ol className="oc75-a mt-2 grid w-full grid-cols-7 rounded-2xl bg-white/70 px-2 py-3" style={rise(T.trail)} aria-label="Ultimele 7 zile">
          {trail.map((d, i) => (
            <TrailStep key={d.key} day={d} first={i === 0} stamp />
          ))}
        </ol>

        <button
          ref={button}
          type="button"
          onClick={() => close.current()}
          className={`oc75-a ${primaryButton} mt-2`}
          style={rise(T.button)}
        >
          Continuă
        </button>
      </div>
    </div>,
    document.body,
  );
}
