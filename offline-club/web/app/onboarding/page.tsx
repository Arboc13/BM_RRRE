import type { Metadata } from "next";
import Link from "next/link";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { OnboardingForm } from "./OnboardingForm";
import { SignOutButton } from "./SignOutButton";

export const metadata: Metadata = { title: "Profilul tău · Offline Club" };

export default function OnboardingPage() {
  return (
    <RequireAuth>
      <header className="flex items-center justify-between border-b border-foreground/10 px-6 py-4">
        <Link href="/" className="text-lg font-bold tracking-tight text-green-700">
          Offline Club
        </Link>
        <SignOutButton />
      </header>
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 py-8">
        <OnboardingForm />
      </main>
    </RequireAuth>
  );
}
