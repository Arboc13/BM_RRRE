import type { Metadata } from "next";
import { PageShell } from "../_ui/PageShell";
import { PageTitle } from "../_ui/ui";
import { MyActivities } from "./MyActivities";
import { SocialCards } from "./SocialCards";

export const metadata: Metadata = { title: "Activitățile mele · Offline Club" };

export default function ActivitiesPage() {
  return (
    <PageShell active="/activity">
      <PageTitle eyebrow="Offline" title="Activitățile mele">
        Unde te-ai înscris, cât mai e până începe și ce ai făcut deja offline.
      </PageTitle>
      <div className="mt-8 flex flex-col gap-6">
        <SocialCards />
        <MyActivities />
      </div>
    </PageShell>
  );
}
