import type { Metadata } from "next";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import "./conectare.css";
import { PairingPanel } from "./PairingPanel";
import { SiteHeader } from "./SiteHeader";
import { Backdrop } from "./ui";

export const metadata: Metadata = { title: "Conectează telefonul · Offline Club" };

export default function ConnectPhonePage() {
  return (
    <div className="relative min-h-screen bg-stone-50 text-stone-900">
      <Backdrop />
      <RequireAuth>
        <SiteHeader active="/conectare" />
        <main className="oc-fade-up relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Conectează telefonul</h1>
          <p className="mt-2 max-w-2xl text-stone-600">
            Aplicația de pe telefon ne spune când stai de obicei pe telefon, ca să-ți propunem activități exact la orele
            acelea.
          </p>
          <div className="mt-8">
            <PairingPanel />
          </div>
        </main>
        <footer className="relative mx-auto max-w-7xl px-4 pb-10 text-center text-sm text-stone-400 sm:px-6">
          Atât pentru azi. Ne vedem offline.
        </footer>
      </RequireAuth>
    </div>
  );
}
