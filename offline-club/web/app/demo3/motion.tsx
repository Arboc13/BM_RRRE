'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

/** Counts from the previous value to `target` (ease-out), for scores and totals. */
export function useCountUp(target: number, durationMs = 700): number {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    if (begin === target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = target;
      setValue(target);
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - t) ** 3;
      setValue(begin + (target - begin) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      from.current = target;
    };
  }, [target, durationMs]);
  return value;
}

const CONFETTI_COLORS = ['#15803d', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#ef4444'];

/** A one-shot burst of confetti from the centre of its (relative) parent. */
export function Confetti({ pieces = 28 }: { pieces?: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible">
      {Array.from({ length: pieces }, (_, i) => {
        const angle = (i / pieces) * Math.PI * 2;
        const dist = 90 + ((i * 37) % 70);
        const style = {
          '--x': `${Math.cos(angle) * dist}px`,
          '--y': `${Math.sin(angle) * dist - 40}px`,
          '--r': `${(i * 67) % 360}deg`,
          backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          animationDelay: `${(i % 5) * 30}ms`,
        } as CSSProperties;
        return <span key={i} className="oc-confetti" style={style} />;
      })}
    </div>
  );
}

/** Soft moving colour blobs behind the page. */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
      <div className="oc-blob left-[-10%] top-[-10%] h-[28rem] w-[28rem] bg-emerald-300" />
      <div className="oc-blob right-[-8%] top-[20%] h-[24rem] w-[24rem] bg-amber-200" style={{ animationDelay: '-6s' }} />
      <div className="oc-blob bottom-[-15%] left-[30%] h-[26rem] w-[26rem] bg-sky-200" style={{ animationDelay: '-12s' }} />
    </div>
  );
}
