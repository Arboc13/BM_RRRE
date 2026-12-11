import { STATUS_LABELS_RO, type ActivityStatus } from "@/app/api/activity/_lib/activity";

export function StatusBadge({ status }: { status: ActivityStatus }) {
  const color =
    status === "verified"
      ? "bg-green-100 text-green-800"
      : status === "accepted"
        ? "bg-blue-100 text-blue-800"
        : status === "cancelled"
          ? "bg-foreground/10 text-foreground/60"
          : "bg-amber-100 text-amber-800";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{STATUS_LABELS_RO[status]}</span>;
}
