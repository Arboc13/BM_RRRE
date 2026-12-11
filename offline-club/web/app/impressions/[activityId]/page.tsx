import { Suspense } from "react";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { ImpressionsClient } from "./ImpressionsClient";

export default function ImpressionsPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="p-6 text-center text-sm text-foreground/60">Se încarcă…</p>}>
        <RequireAuth>
          <ImpressionsClient />
        </RequireAuth>
      </Suspense>
    </main>
  );
}
