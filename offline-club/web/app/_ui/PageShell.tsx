import type { ReactNode } from "react";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import "./motion.css";
import { PAGE_PHOTOS, PhotoBackdrop } from "./Photo";
import { SiteHeader } from "./SiteHeader";

/** Frame of every signed-in page: sticky header, a photo band behind the top (OC47), content, footer. */
export function PageShell({ active, children, wide = true }: { active: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="relative min-h-screen bg-stone-50 text-stone-900">
      <RequireAuth>
        {PAGE_PHOTOS[active] && <PhotoBackdrop photo={PAGE_PHOTOS[active]} tint="cream" className="inset-x-0 top-0 h-[34rem]" />}
        <SiteHeader active={active} />
        <main className={`oc-fade-up relative mx-auto px-4 py-8 sm:px-6 ${wide ? "max-w-7xl" : "max-w-5xl"}`}>
          {children}
        </main>
        <footer className="relative mx-auto max-w-7xl px-4 pb-10 text-center text-sm text-stone-400 sm:px-6">
          Atât pentru azi. Ne vedem offline.
        </footer>
      </RequireAuth>
    </div>
  );
}
