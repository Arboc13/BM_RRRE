"use client";

import { RequireAuth } from "@/lib/auth/RequireAuth";
import { useSession } from "@/lib/auth/useSession";
import { ProfileView } from "./ProfileView";

function MyProfile() {
  const { user } = useSession();
  return user ? <ProfileView userId={user.id} viewerId={user.id} /> : null;
}

export default function MyProfilePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <RequireAuth>
        <MyProfile />
      </RequireAuth>
    </main>
  );
}
