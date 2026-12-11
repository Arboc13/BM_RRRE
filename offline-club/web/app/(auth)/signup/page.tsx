import type { Metadata } from "next";
import { AuthForm } from "../AuthForm";
import { safeNext } from "../authHelpers";

export const metadata: Metadata = { title: "Creează cont · Offline Club" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next } = await searchParams;
  return <AuthForm mode="signup" next={safeNext(next)} />;
}
