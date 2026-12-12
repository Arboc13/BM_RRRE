import type { Metadata } from "next";
import { PageShell } from "../_ui/PageShell";
import { PageTitle } from "../_ui/ui";
import { Dashboard } from "./Dashboard";

export const metadata: Metadata = { title: "Panou · Offline Club" };

export default function DashboardPage() {
  return (
    <PageShell active="/panou">
      <PageTitle eyebrow="Panoul tău" title="Cum arată ziua ta pe telefon">
        Orele în care stai pe telefon sunt orele în care îți propunem ceva offline. Datele le vezi doar tu.
      </PageTitle>
      <div className="mt-8">
        <Dashboard />
      </div>
    </PageShell>
  );
}
