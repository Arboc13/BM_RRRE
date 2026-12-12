import type { Metadata } from "next";
import { PageShell } from "@/app/_ui/PageShell";
import FeedView from "./FeedView";
import TimeWonIntro from "./TimeWonIntro";

export const metadata: Metadata = {
  title: "Activitățile de azi · OutThere",
};

export default function FeedPage() {
  return (
    <PageShell active="/feed">
      <TimeWonIntro />
      <FeedView />
    </PageShell>
  );
}
