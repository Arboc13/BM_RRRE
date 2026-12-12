"use client";

import Link from "next/link";
import { useState } from "react";
import { LandmarkIcon, LockIcon, MegaphoneIcon } from "@/app/_ui/icons";
import { formatStart, type ActivityCard } from "@/lib/activities";
import { CardTitle } from "../../_ui/ui";
import { secondaryButton } from "../../_ui/styles";
import { shareMessage } from "../logic";

/** Secondary pill, 44 px tall: a small sibling of `secondaryButton`. */
const smallPill =
  "inline-flex min-h-11 items-center justify-center rounded-full border-2 border-ink bg-white px-5 text-sm font-bold text-ink transition hover:bg-stone-100 active:scale-[0.98]";

/** Safety tips from docs/siguranta.md plus "Trimite unui prieten unde sunt". */
export function SafetyBox({ card, now, maps }: { card: ActivityCard; now: Date; maps: string | null }) {
  const [note, setNote] = useState<string | null>(null);
  const message = shareMessage(card, formatStart(card.starts_at, now), maps);
  const body = encodeURIComponent(message);
  const sms = `sms:?&body=${body}`;
  const whatsapp = `https://wa.me/?text=${body}`;
  const started = new Date(card.starts_at).getTime() <= now.getTime();

  async function share() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Unde sunt", text: message });
        setNote("Trimis.");
        return;
      } catch {
        // Cancelled or not allowed: fall back to copying the text.
      }
    }
    try {
      await navigator.clipboard.writeText(message);
      setNote("Am copiat mesajul. Lipește-l unui prieten.");
    } catch {
      setNote("Folosește linkurile de SMS sau WhatsApp de mai jos.");
    }
  }

  return (
    <section
      aria-labelledby="safety-title"
      className="rounded-2xl border border-amber-100 bg-amber-50/85 p-5 shadow-sm shadow-stone-900/5 backdrop-blur"
    >
      <CardTitle id="safety-title">Siguranță</CardTitle>
      <ul className="flex flex-col gap-2 text-sm text-stone-700">
        <li className="flex gap-2">
          <span aria-hidden><LandmarkIcon /></span>
          <span>
            Prima întâlnire cu oameni noi e mereu într-un loc public
            {card.place_is_partner ? ", aici un partener verificat de echipă." : ", ales și verificat de echipă."}
          </span>
        </li>
        <li className="flex gap-2">
          <span aria-hidden><MegaphoneIcon /></span>
          <span>Spune-i unui prieten unde mergi și când crezi că termini.</span>
        </li>
        <li className="flex gap-2">
          <span aria-hidden><LockIcon /></span>
          <span>Ceilalți văd doar numele și nivelul tău de încredere. Problemele le raportezi privat.</span>
        </li>
      </ul>
      <button type="button" onClick={share} className={`${secondaryButton} mt-4`}>
        Trimite unui prieten unde sunt
      </button>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-500">
        <span>Sau prin</span>
        <a href={sms} className={smallPill}>
          SMS
        </a>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={smallPill}>
          WhatsApp
        </a>
      </div>
      {note && (
        <p role="status" className="mt-2 text-xs text-stone-600">
          {note}
        </p>
      )}
      {started && card.i_joined && card.status !== "cancelled" && (
        <div className="mt-4 border-t border-amber-200/70 pt-3 text-sm">
          <p className="font-semibold text-stone-800">Totul a fost în regulă?</p>
          <p className="mt-1 text-stone-600">
            Dacă ceva nu a fost în regulă, poți raporta sau bloca pe cineva, privat. Raportul ajunge doar la moderare.{" "}
            <Link href={`/impressions/${card.id}`} className="font-semibold text-emerald-800 underline underline-offset-2">
              Raportează o problemă
            </Link>
          </p>
        </div>
      )}
    </section>
  );
}
