import { Suspense } from "react";
import type { Metadata } from "next";
import { PageShell } from "../../_ui/PageShell";
import { Loading } from "../parts";
import { OtherProfile } from "./OtherProfile";

export const metadata: Metadata = { title: "Profil · Offline Club" };

// Cache Components: the client part reads useParams, so it must render inside <Suspense>.
export default function ProfilePage() {
  return (
    <PageShell active="/profile" wide={false}>
      <Suspense fallback={<Loading />}>
        <OtherProfile />
      </Suspense>
    </PageShell>
  );
}
