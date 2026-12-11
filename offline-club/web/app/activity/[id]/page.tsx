import { Suspense } from "react";
import { ActivityDetail } from "../_components/ActivityDetail";

// Cache Components: the client part reads useParams, so it must render inside <Suspense>.
export default function ActivityPage() {
  return (
    <Suspense fallback={<p className="p-6 text-center text-sm text-foreground/60">Se încarcă…</p>}>
      <ActivityDetail />
    </Suspense>
  );
}
