import type { Metadata } from "next";
import { AuthForm } from "../AuthForm";
import { safeNext } from "../authHelpers";

export const metadata: Metadata = { title: "Intră în cont · Offline Club" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next } = await searchParams;
  return <AuthForm mode="login" next={safeNext(next)} />;
}
