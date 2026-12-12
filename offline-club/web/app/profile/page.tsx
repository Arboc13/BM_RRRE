import type { Metadata } from "next";
import { PageShell } from "../_ui/PageShell";
import { OwnProfile } from "./OwnProfile";

export const metadata: Metadata = { title: "Profilul tău · Offline Club" };

export default function MyProfilePage() {
  return (
    <PageShell active="/profile">
      <OwnProfile />
    </PageShell>
  );
}
