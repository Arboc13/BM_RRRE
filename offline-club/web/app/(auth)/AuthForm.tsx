"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { alertError, alertInfo, inputClass, primaryButton } from "../_ui/styles";
import { authErrorMessage, MIN_PASSWORD, validateCredentials } from "./authHelpers";

type Mode = "login" | "signup";


/** Email/password sign-in or sign-up (email only, agreed by the team). `next` is already sanitized by the page. */
export function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const isSignup = mode === "signup";
  const nextQuery = next === "/onboarding" ? "" : `?next=${encodeURIComponent(next)}`;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Read the fields at submit time instead of React state: Chrome's autofill only exposes the
    // values after the first user gesture, so state-based forms needed a second click.
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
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

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight">{isSignup ? "Creează cont" : "Intră în cont"}</h1>
        <p className="text-stone-600">
          {isSignup ? "Câteva secunde și ești în Offline Club." : "Bine ai revenit în Offline Club."}
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-stone-700">
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            className={inputClass}
            placeholder="nume@exemplu.ro"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-stone-700">
          Parolă
          <input
            type="password"
            name="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            className={inputClass}
            placeholder={isSignup ? `Cel puțin ${MIN_PASSWORD} caractere` : ""}
          />
        </label>

        {error && (
          <p role="alert" className={alertError}>
            {error}
          </p>
        )}
        {info && (
          <p role="status" className={alertInfo}>
            {info}
          </p>
        )}

        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Un moment…" : isSignup ? "Creează cont" : "Intră în cont"}
        </button>
      </form>

      <p className="text-center text-sm text-stone-600">
        {isSignup ? "Ai deja cont? " : "Nu ai cont? "}
        <Link
          href={`${isSignup ? "/login" : "/signup"}${nextQuery}`}
          className="font-semibold text-emerald-700 underline-offset-4 hover:underline"
        >
          {isSignup ? "Intră în cont" : "Creează unul"}
        </Link>
      </p>
    </div>
  );
}
