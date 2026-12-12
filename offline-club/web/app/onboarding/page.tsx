import type { Metadata } from "next";
import { PageShell } from "../_ui/PageShell";
import { OnboardingForm } from "./OnboardingForm";

export const metadata: Metadata = { title: "Profilul tău · Offline Club" };

export default function OnboardingPage() {
  return (
    <PageShell active="/onboarding" wide={false}>
      <OnboardingForm />
    </PageShell>
  );
}
