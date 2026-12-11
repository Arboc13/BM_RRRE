"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { authErrorMessage, MIN_PASSWORD, validateCredentials } from "./authHelpers";

type Mode = "login" | "signup";

const inputClass =
  "w-full rounded-xl border border-foreground/20 bg-background px-4 py-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/30";
const primaryButton =
  "w-full rounded-full bg-green-700 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-green-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700";
const secondaryButton =
  "flex w-full items-center justify-center gap-2 rounded-full border border-foreground/20 px-6 py-3 text-base font-semibold transition-colors hover:bg-foreground/5 disabled:opacity-60";

/** Email/password + Google sign-in or sign-up. `next` is already sanitized by the page. */
export function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const isSignup = mode === "signup";
  const nextQuery = next === "/onboarding" ? "" : `?next=${encodeURIComponent(next)}`;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const problem = validateCredentials(email, password, mode);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (isSignup) {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}${next}` },
        });
        if (err) throw err;
        if (!data.session) {
          // Email confirmation is enabled on the Supabase project.
          setInfo("Ți-am trimis un email de confirmare. Deschide linkul din el, apoi intră în cont.");
          return;
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
      }
      router.replace(next);
    } catch (err) {
      setError(authErrorMessage(err as { message?: string; code?: string; status?: number }));
    } finally {
      setBusy(false);
    }
  }

  async function onGoogle() {
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await getSupabaseBrowserClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}${next}` },
      });
      if (err) throw err;
      // The browser is now navigating to Google; keep the button disabled.
    } catch (err) {
      setError(authErrorMessage(err as { message?: string; code?: string; status?: number }));
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight">{isSignup ? "Creează cont" : "Intră în cont"}</h1>
        <p className="text-foreground/70">
          {isSignup ? "Câteva secunde și ești în Offline Club." : "Bine ai revenit în Offline Club."}
        </p>
      </div>

      <button type="button" onClick={onGoogle} disabled={busy} className={secondaryButton}>
        <span aria-hidden className="text-lg font-bold text-green-700">
          G
        </span>
        Continuă cu Google
      </button>

      <div className="flex items-center gap-3 text-sm text-foreground/50">
        <span className="h-px flex-1 bg-foreground/15" />
        sau cu email
        <span className="h-px flex-1 bg-foreground/15" />
      </div>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Email
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            placeholder="nume@exemplu.ro"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Parolă
          <input
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            placeholder={isSignup ? `Cel puțin ${MIN_PASSWORD} caractere` : ""}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}
        {info && (
          <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-900">
            {info}
          </p>
        )}

        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Un moment…" : isSignup ? "Creează cont" : "Intră în cont"}
        </button>
      </form>

      <p className="text-center text-sm text-foreground/70">
        {isSignup ? "Ai deja cont? " : "Nu ai cont? "}
        <Link
          href={`${isSignup ? "/login" : "/signup"}${nextQuery}`}
          className="font-semibold text-green-700 underline-offset-4 hover:underline"
        >
          {isSignup ? "Intră în cont" : "Creează unul"}
        </Link>
      </p>
    </div>
  );
}
