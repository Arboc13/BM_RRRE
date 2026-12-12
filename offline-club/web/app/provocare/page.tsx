import type { Metadata } from "next";
import { PageShell } from "@/app/_ui/PageShell";
import ChallengeView from "./ChallengeView";

export const metadata: Metadata = {
  title: "Provocarea fără telefon · Offline Club",
};

export default function ChallengePage() {
  return (
    <PageShell active="/feed" wide={false}>
      <ChallengeView />
    </PageShell>
  );
}
