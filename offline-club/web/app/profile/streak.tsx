"use client";

/**
 * Streak pieces shared by the points card and the celebration (OC75): the flame, the paw trail, and
 * the full-screen animation that plays once when the streak goes up.
 */
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { daysWord, isMilestone, streakBonus, type StreakCelebrationData, type TrailDay } from "@/lib/points";
import { TrophyIcon } from "../_ui/icons";
import { primaryButton } from "../_ui/styles";
import { Confetti } from "../_ui/ui";
// oc-pop, oc-pulse and the confetti; real pages get it from PageShell, this keeps it self-contained.
import "../_ui/motion.css";

/** A flame for the streak of days in a row (no emoji, OC46). Grey until you went out today. */
export function Flame({ className = "h-[1em] w-[1em]", lit = true }: { className?: string; lit?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`inline-block shrink-0 ${className}`}>
      <path
        d="M12 2.5c.6 3.2 4.5 5.4 4.5 10a4.5 4.5 0 0 1-9 0c0-2 .9-3.4 2-4.5.2 1.6 1 2.6 2 3 0-3.2-1-5.9.5-8.5Z"
        fill={lit ? "var(--color-fur)" : "#e7e5e4"}
        stroke={lit ? "var(--color-outline)" : "#a8a29e"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 13.5c1.4 1 2 2.1 2 3.2a2 2 0 0 1-4 0c0-1.2.8-2.2 2-3.2Z" fill={lit ? "var(--color-butter)" : "#fafaf9"} />
    </svg>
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
const T = { flame: 0.1, hamster: 0.35, flip: 0.95, words: 1.15, bonus: 1.3, trail: 1.4, chain: 1.65, stamp: 1.8, button: 2.1 };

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
@keyframes oc75-bob { 0%, 100% { transform: translateY(0) rotate(-4deg) } 50% { transform: translateY(-6px) rotate(4deg) } }
@media (prefers-reduced-motion: reduce) { .oc75-a { animation: none !important } }
`;

const rise = (delay: number): CSSProperties => ({ animation: `oc75-rise .5s ${delay}s cubic-bezier(.2,.8,.2,1) both` });

/** Sparks off the flame when the number turns over. Fixed, so every render looks the same. */
const EMBERS = Array.from({ length: 12 }, (_, i) => ({
  dx: Math.round(Math.cos((i / 12) * Math.PI * 2) * (40 + (i % 3) * 22)),
  dy: -90 - ((i * 23) % 70),
  size: 6 + (i % 3) * 2,
  color: ["var(--color-fur)", "var(--color-butter)", "var(--color-blush)"][i % 3],
  delay: T.flip + (i % 6) * 0.04,
}));

/**
 * Full screen, once, when the streak goes up: the flame pops in, the number turns over from the
 * old streak to the new one with sparks and confetti, today's paw is stamped on the trail, and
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
        <div className="relative flex h-44 w-44 items-center justify-center">
          <span
            aria-hidden
            className="oc75-a absolute inset-4 rounded-full bg-butter opacity-0"
            style={{ animation: `oc75-glow .9s ${T.flip}s ease-out both` }}
          />
          <div className="oc75-a" style={{ animation: `oc75-flame-in .7s ${T.flame}s cubic-bezier(.2,.8,.2,1) both` }}>
            <div className="oc75-a" style={{ animation: `oc75-flare .6s ${T.flip}s ease-in-out both` }}>
              <Flame className="h-40 w-40 drop-shadow-[0_10px_18px_rgb(122_62_18/0.25)]" />
            </div>
          </div>
          {EMBERS.map((e, i) => (
            <span
              key={i}
              aria-hidden
              className="oc75-a absolute left-1/2 top-1/2 rounded-full opacity-0"
              style={
                {
                  width: e.size,
                  height: e.size,
                  backgroundColor: e.color,
                  "--dx": `${e.dx}px`,
                  "--dy": `${e.dy}px`,
                  animation: `oc75-ember 1.1s ${e.delay}s ease-out both`,
                } as CSSProperties
              }
            />
          ))}
          {burst && <Confetti pieces={36} />}
          <div className="oc75-a absolute -right-14 bottom-0" style={rise(T.hamster)}>
            <div className="oc75-a" style={{ animation: "oc75-bob 2.4s 1s ease-in-out infinite" }}>
              <Image src="/brand/hamster-wave.png" alt="" width={420} height={515} className="h-24 w-auto" />
            </div>
          </div>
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
