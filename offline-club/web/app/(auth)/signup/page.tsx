import type { Metadata } from "next";
import { AuthPage, type SearchParams } from "../AuthPage";

export const metadata: Metadata = { title: "Creează cont · Offline Club" };

export default function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  return <AuthPage mode="signup" searchParams={searchParams} />;
}
