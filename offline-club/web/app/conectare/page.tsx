import type { Metadata } from "next";
import { PageShell } from "../_ui/PageShell";
import { PageTitle } from "../_ui/ui";
import { PairingPanel } from "./PairingPanel";

export const metadata: Metadata = { title: "Conectează telefonul · Offline Club" };

export default function ConnectPhonePage() {
  return (
    <PageShell active="/conectare">
      <PageTitle eyebrow="Telefonul tău" title="Conectează telefonul">
        Aplicația de pe telefon ne spune când stai de obicei pe telefon, ca să-ți propunem activități exact la orele
        acelea.
      </PageTitle>
      <div className="mt-8">
        <PairingPanel />
      </div>
    </PageShell>
  );
}
