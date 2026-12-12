import type { Metadata } from "next";
import Link from "next/link";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { PairingPanel } from "./PairingPanel";

export const metadata: Metadata = { title: "Conectează telefonul · Offline Club" };

export default function ConnectPhonePage() {
  return (
    <RequireAuth>
      <header className="flex items-center justify-between border-b border-foreground/10 px-6 py-4">
        <Link href="/" className="text-lg font-bold tracking-tight text-green-700">
          Offline Club
        </Link>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Conectează telefonul</h1>
        <p className="mt-2 max-w-2xl text-foreground/70">
          Aplicația de pe telefon ne spune când stai de obicei pe telefon, ca să-ți propunem activități exact la orele
          acelea.
        </p>
        <div className="mt-8">
          <PairingPanel />
        </div>
      </main>
    </RequireAuth>
  );
}
