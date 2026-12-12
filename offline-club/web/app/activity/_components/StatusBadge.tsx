import { STATUS_LABELS, type ActivityStatus } from "@/lib/activities";
import { STATUS_STYLES } from "../logic";

export function StatusBadge({ status, className = "" }: { status: ActivityStatus; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]} ${className}`}>
      {status === "verified" && <span aria-hidden className="mr-1">✓</span>}
      {STATUS_LABELS[status]}
    </span>
  );
}
