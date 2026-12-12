"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  ShopError,
  applyPurchase,
  applyWear,
  buyItem,
  groupBySlot,
  itemAction,
  loadShop,
  lookFromItems,
  previewLook,
  setItem,
  type Look,
  type ShopItem,
} from "@/lib/shop";
import { Card, Confetti, PageTitle } from "../_ui/ui";
import { alertError, alertInfo } from "../_ui/styles";
import { LockIcon } from "../_ui/icons";
import { Coin } from "../profile/PointsCard";
import { HamsterAvatar } from "./HamsterAvatar";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; items: ShopItem[]; balance: number };

const smallDark =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-3.5 py-1.5 text-sm font-bold text-white transition hover:bg-stone-800 active:scale-[0.98] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600";
const smallLight =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-2 border-ink bg-white px-3.5 py-1 text-sm font-bold text-ink transition hover:bg-stone-100 active:scale-[0.98] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600";

const errorText = (e: unknown) => (e instanceof ShopError ? e.message : "Nu am reușit. Încearcă din nou.");

/** The hamster shop (OC50): clothes and accessories bought with bănuți. Cosmetic only. */
export function ShopView() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    loadShop(getSupabaseBrowserClient()).then(
      (data) => active && setState({ kind: "ready", ...data }),
      () => active && setState({ kind: "error" }),
    );
    return () => {
      active = false;
    };
  }, []);

  if (state.kind === "loading") {
    return (
      <p role="status" className="py-16 text-center text-sm text-stone-500">
        Se încarcă magazinul…
      </p>
    );
  }
  if (state.kind === "error") {
    return (
      <Card className="mx-auto mt-8 max-w-lg text-center">
        <h1 className="text-xl font-semibold">Nu am putut încărca magazinul</h1>
        <Link href="/profile" className="mt-3 inline-block font-medium text-emerald-700 underline">
          Înapoi la profil
        </Link>
      </Card>
    );
  }
  return <Shop initialItems={state.items} initialBalance={state.balance} />;
}

function Shop({ initialItems, initialBalance }: { initialItems: ShopItem[]; initialBalance: number }) {
  const [items, setItems] = useState(initialItems);
  const [balance, setBalance] = useState(initialBalance);
  const [preview, setPreview] = useState<ShopItem | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [celebrate, setCelebrate] = useState(0);

  const look = lookFromItems(items);
  const shown: Look = preview ? previewLook(look, preview) : look;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      setMessage({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  const buy = (item: ShopItem) =>
    run(async () => {
      const next = await buyItem(getSupabaseBrowserClient(), item.id);
      setItems((list) => applyPurchase(list, item.id));
      setBalance(next);
      setCelebrate((n) => n + 1);
      setMessage({ ok: true, text: `Cumpărat: ${item.name}. E deja pe hamsterul tău.` });
    });

  const wear = (item: ShopItem, on: boolean) =>
    run(async () => {
      await setItem(getSupabaseBrowserClient(), item.slot, on ? item.id : null);
      setItems((list) => applyWear(list, item.slot, on ? item.id : null));
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="h-fit lg:sticky lg:top-24">
        <Card className="relative overflow-visible text-center">
          {celebrate > 0 && <Confetti key={celebrate} pieces={24} />}
          <HamsterAvatar look={shown} size={208} title="Hamsterul tău" className="mx-auto" />
          <p className="mt-1 min-h-5 text-sm text-stone-500" aria-live="polite">
            {preview && !preview.worn ? `Probezi: ${preview.name}` : "Așa arată pe profilul tău"}
          </p>
          <p className="mt-3 flex items-center justify-center gap-2">
            <Coin className="h-7 w-7" />
            <span className="text-3xl font-bold tabular-nums">{balance}</span>
            <span className="text-sm text-stone-500">bănuți</span>
          </p>
          <p className="mt-2 text-xs text-stone-500">
            Bănuții vin doar din ce faci offline.{" "}
            <Link href="/profile" className="font-medium text-emerald-700 underline">
              Istoricul e pe profil
            </Link>
            .
          </p>
        </Card>
      </aside>

      <div className="flex min-w-0 flex-col gap-6">
        <PageTitle eyebrow="Magazinul hamsterului" title="Îmbracă-ți hamsterul">
          Doar cosmetice: nimic de aici nu schimbă ce îți propunem. Câteva lucruri nu se cumpără: se câștigă offline.
        </PageTitle>
        {message && (
          <p role={message.ok ? "status" : "alert"} className={message.ok ? alertInfo : alertError}>
            {message.text}
          </p>
        )}

        <div
          aria-hidden
          className="sticky top-20 z-10 flex items-center gap-3 rounded-3xl border-2 border-stone-200 bg-white/95 p-2 pr-4 shadow-sm backdrop-blur lg:hidden"
        >
          <HamsterAvatar look={shown} size={88} />
          <p className="min-w-0 flex-1 text-sm font-semibold leading-tight">
            {preview && !preview.worn ? `Probezi: ${preview.name}` : "Atinge un obiect ca să-l probezi"}
          </p>
          <span className="flex shrink-0 items-center gap-1 font-bold tabular-nums">
            <Coin /> {balance}
          </span>
        </div>

        {groupBySlot(items).map((group) => (
          <section key={group.slot} aria-labelledby={`slot-${group.slot}`}>
            <h2 id={`slot-${group.slot}`} className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-500">
              {group.label}
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {group.items.map((item) => (
                <li
                  key={item.id}
                  onMouseEnter={() => setPreview(item)}
                  onMouseLeave={() => setPreview(null)}
                  onClick={() => setPreview(item)}
                  onFocus={() => setPreview(item)}
                  onBlur={() => setPreview(null)}
                  className={`oc-lift flex h-full flex-col items-center gap-2 rounded-3xl border-2 bg-white p-3 text-center ${
                    item.worn ? "border-ink" : "border-stone-200"
                  }`}
                >
                  <HamsterAvatar look={previewLook(look, item)} size={96} />
                  <span className="text-sm font-semibold leading-tight">{item.name}</span>
                  <ItemButton
                    item={item}
                    balance={balance}
                    busy={busy}
                    confirming={confirming === item.id}
                    onConfirm={() => setConfirming(item.id)}
                    onCancel={() => setConfirming(null)}
                    onBuy={() => buy(item)}
                    onWear={(on) => wear(item, on)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function ItemButton({
  item,
  balance,
  busy,
  confirming,
  onConfirm,
  onCancel,
  onBuy,
  onWear,
}: {
  item: ShopItem;
  balance: number;
  busy: boolean;
  confirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onBuy: () => void;
  onWear: (on: boolean) => void;
}) {
  const action = itemAction(item, balance);
  switch (action.kind) {
    case "worn":
      return action.canTakeOff ? (
        <button type="button" className={`${smallLight} mt-auto`} disabled={busy} onClick={() => onWear(false)}>
          Scoate
        </button>
      ) : (
        <span className="mt-auto rounded-full bg-mint px-3 py-1 text-sm font-semibold text-ink">O porți</span>
      );
    case "wear":
      return (
        <button type="button" className={`${smallLight} mt-auto`} disabled={busy} onClick={() => onWear(true)}>
          Poartă
        </button>
      );
    case "locked":
      return (
        <span className="mt-auto flex items-start gap-1 text-xs text-stone-500">
          <LockIcon className="mt-px" />
          {action.hint}
        </span>
      );
    case "buy":
      return (
        <span className="mt-auto flex flex-col items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 text-sm font-bold tabular-nums ${action.affordable ? "text-ink" : "text-stone-400"}`}
          >
            <Coin /> {item.price}
            <span className="sr-only">bănuți</span>
          </span>
          {!action.affordable ? (
            <span className="text-xs text-stone-500">Îți mai trebuie {action.missing}</span>
          ) : confirming ? (
            <>
              <button type="button" className={smallDark} disabled={busy} onClick={onBuy}>
                {busy ? "Se cumpără…" : "Da, cumpără"}
              </button>
              <button type="button" className="text-xs font-medium text-stone-500 underline" disabled={busy} onClick={onCancel}>
                Renunță
              </button>
            </>
          ) : (
            <button type="button" className={smallDark} disabled={busy} onClick={onConfirm}>
              Cumpără
            </button>
          )}
        </span>
      );
  }
}
