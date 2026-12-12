import { seatBar } from "../logic";

/** Joined / max with the minimum marked. */
export function SeatBar({ joined, min, max, compact = false }: { joined: number; min: number; max: number; compact?: boolean }) {
  const bar = seatBar(joined, min, max);
  return (
    <div className={compact ? "" : "mt-1"}>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={joined}
        aria-label={`${joined} din ${max} locuri ocupate, minim ${min}`}
        className={`relative w-full rounded-full bg-stone-200/80 ${compact ? "h-1.5" : "h-2.5"}`}
      >
        <div
          className={`oc-grow-x h-full rounded-full bg-gradient-to-r ${bar.minReached ? "from-green-500 to-emerald-600" : "from-amber-400 to-amber-500"}`}
          style={{ width: `${bar.joinedPct}%` }}
        />
        <div
          aria-hidden
          className={`absolute -top-1 w-0.5 rounded bg-stone-700 ${compact ? "h-3.5" : "h-4.5"}`}
          style={{ left: `calc(${bar.minPct}% - 1px)` }}
          title="minimul de participanți"
        />
      </div>
      {!compact && (
        <div className="mt-1.5 flex justify-between text-xs text-stone-500">
          <span className="tabular-nums">
            {joined} din {max} locuri
          </span>
          <span>minim {min}</span>
        </div>
      )}
    </div>
  );
}
