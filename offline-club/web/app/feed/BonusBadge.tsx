import { PhoneOffIcon } from "@/app/_ui/icons";

/** Marks the 2 extra suggestions won with the "no phone" challenge. */
export default function BonusBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200 ${className}`}
    >
      <PhoneOffIcon /> +2 bonus
    </span>
  );
}
