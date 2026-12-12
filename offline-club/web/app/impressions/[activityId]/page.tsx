import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "../../_ui/PageShell";
import { ImpressionsClient } from "./ImpressionsClient";

export const metadata: Metadata = { title: "Impresii · Offline Club" };

// Cache Components: the client view reads useParams, so it renders inside <Suspense>.
export default function ImpressionsPage() {
  return (
    <PageShell active="/activity" wide={false}>
      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-3xl bg-white/60 motion-reduce:animate-none" aria-busy="true" aria-label="Se încarcă" />}
      >
        <ImpressionsClient />
      </Suspense>
    </PageShell>
  );
}
