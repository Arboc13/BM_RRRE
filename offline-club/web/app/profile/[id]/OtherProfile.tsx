"use client";

import { useParams } from "next/navigation";
import { useSession } from "@/lib/auth/useSession";
import { ProfileView } from "../ProfileView";

export function OtherProfile() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  return user ? <ProfileView userId={id} viewerId={user.id} /> : null;
}
