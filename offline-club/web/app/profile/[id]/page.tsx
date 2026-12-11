import { Suspense } from "react";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { OtherProfile } from "./OtherProfile";

export default function ProfilePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="p-6 text-center text-sm text-foreground/60">Se încarcă…</p>}>
        <RequireAuth>
          <OtherProfile />
        </RequireAuth>
      </Suspense>
    </main>
  );
}
