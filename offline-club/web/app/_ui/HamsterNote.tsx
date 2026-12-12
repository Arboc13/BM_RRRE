"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { CloseIcon } from "@/app/_ui/icons";

/** The waving hamster telling the user something new. Inline banner by default, or a toast in the bottom corner. */
export function HamsterNote({ title, children, toast = false }: { title: string; children?: ReactNode; toast?: boolean }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div
      role="status"
      className={`flex items-end gap-3 ${toast ? "oc-toast fixed bottom-4 right-4 z-30 max-w-sm" : "oc-pop"}`}
    >
      <Image src="/brand/hamster-wave.png" alt="" width={420} height={515} className={toast ? "h-24 w-auto" : "h-28 w-auto"} />
      <div className="relative mb-3 flex-1 rounded-3xl border-2 border-ink bg-white px-4 py-3 shadow-[4px_4px_0_0_var(--color-ink)]">
        <span aria-hidden className="absolute -left-2 bottom-4 h-4 w-4 rotate-45 border-b-2 border-l-2 border-ink bg-white" />
        <div className="flex items-start justify-between gap-3">
          <p className="font-[family-name:var(--font-display)] text-lg font-semibold leading-snug">{title}</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Închide"
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100"
          >
            <CloseIcon />
          </button>
        </div>
        {children && <div className="mt-1 text-sm text-stone-600">{children}</div>}
      </div>
    </div>
  );
}
