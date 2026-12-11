"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { authJson } from "@/lib/auth/fetch";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { formatWhenRo } from "@/app/api/activity/_lib/activity";
import type { ActivitySummary, MyActivitiesResponse } from "@/app/api/activity/_lib/types";
import { StatusBadge } from "./_components/StatusBadge";

export default function ActivitiesPage() {
  return (
    <RequireAuth>
      <ActivityList />
    </RequireAuth>
  );
}

function ActivityList() {
  const [data, setData] = useState<MyActivitiesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    authJson<MyActivitiesResponse>("/api/activity")
      .then((res) => active && setData(res))
      .catch((err: Error) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold">Activitățile mele</h1>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {!data && !error && <p className="text-sm text-foreground/60">Se încarcă…</p>}
      {data && (
        <>
          <Section title="Urmează" items={data.upcoming} empty="Nicio activitate programată. Caută o idee în feed." />
          <Section title="Au avut loc" items={data.past} empty="Încă nicio activitate încheiată." />
        </>
      )}
      <Link href="/feed" className="text-center text-sm font-semibold text-green-700 underline">
        Înapoi la feed
      </Link>
    </main>
  );
}

function Section({ title, items, empty }: { title: string; items: ActivitySummary[]; empty: string }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-foreground/60">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((a) => (
            <li key={a.id}>
              <Link
                href={`/activity/${a.id}`}
                className="flex flex-col gap-1 rounded-2xl border border-foreground/10 p-4 transition-colors hover:bg-foreground/5"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{a.title}</span>
                  <StatusBadge status={a.status} />
                </span>
                <span className="text-sm text-foreground/70">{formatWhenRo(new Date(a.startsAt))}</span>
                <span className="text-sm text-foreground/70">
                  {a.kind === "group" ? "Activitate de grup" : "Cu"}
                  {a.withNames.length > 0 && ` ${a.kind === "group" ? "· " : ""}${a.withNames.join(", ")}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
