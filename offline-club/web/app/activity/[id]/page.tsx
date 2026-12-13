import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "../../_ui/PageShell";
import { ActivityChat } from "./ActivityChat";
import { ActivityView } from "./ActivityView";

export const metadata: Metadata = { title: "Activitate · Offline Club" };

// Cache Components: the client view reads useParams, so it renders inside <Suspense>.
export default function ActivityPage() {
  return (
    <PageShell active="/activity">
      <Suspense fallback={<DetailSkeleton />}>
        <ActivityView />
        <ActivityChat />
      </Suspense>
    </PageShell>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" aria-busy="true" aria-label="Se încarcă">
      <div className="h-96 animate-pulse rounded-3xl bg-white/60 motion-reduce:animate-none" />
      <div className="h-64 animate-pulse rounded-2xl bg-white/60 motion-reduce:animate-none" />
    </div>
  );
}
