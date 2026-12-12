import type { Metadata } from "next";
import { PageShell } from "@/app/_ui/PageShell";
import FeedView from "./FeedView";

export const metadata: Metadata = {
  title: "Activitățile de azi · Offline Club",
};

export default function FeedPage() {
  return (
    <PageShell active="/feed">
      <FeedView />
    </PageShell>
  );
}
