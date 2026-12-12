"use client";

import { useId, type RefObject } from "react";
import { CHALLENGE_BONUS_COUNT } from "@/lib/challenge";
import { useDialogFocus } from "@/app/_ui/useDialogFocus";
import { PhoneOffIcon } from "@/app/_ui/icons";
import { alertError, primaryButton, secondaryButton } from "@/app/_ui/styles";

/** The pop-up the phone shows: "Accepți provocarea?" with Accept / Nu acum. Escape = Nu acum. */
export default function ChallengeDialog({
  until,
  busy,
  error,
  returnFocus,
  onAccept,
  onDecline,
}: {
  until: string;
  busy: string | null;
  error?: string | null;
  returnFocus: RefObject<HTMLElement | null>;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const titleId = useId();
  const descId = useId();
  const ref = useDialogFocus(true, () => {
    if (busy === null) onDecline();
  }, returnFocus);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/40 p-4 backdrop-blur-sm sm:items-center">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className="oc-pop w-full max-w-md rounded-3xl border border-white/70 bg-white p-6 shadow-2xl outline-none"
      >
        <div className="flex items-start gap-4">
          <span aria-hidden className="oc-pulse flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-stone-100 text-2xl">
            <PhoneOffIcon />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">OutThere · acum</p>
            <h2 id={titleId} className="mt-1 text-xl font-bold tracking-tight">
              Accepți provocarea?
            </h2>
          </div>
        </div>
        <p id={descId} className="mt-4 text-stone-700">
          Nu folosi telefonul până la <b>{until}</b> și primești <b>{CHALLENGE_BONUS_COUNT} activități în plus</b> mâine.
        </p>
        {error && (
          <p role="alert" className={`${alertError} mt-4`}>
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onDecline} disabled={busy !== null} className={`${secondaryButton} sm:w-auto`}>
            {busy === "decline" ? "…" : "Nu acum"}
          </button>
          <button type="button" data-autofocus onClick={onAccept} disabled={busy !== null} className={`${primaryButton} sm:w-auto`}>
            {busy === "accept" ? "Pornim…" : "Accept"}
          </button>
        </div>
      </div>
    </div>
  );
}
