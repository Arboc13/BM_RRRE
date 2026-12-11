import { Suspense } from "react";
import { AuthForm } from "./AuthForm";
import { safeNext } from "./authHelpers";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads ?next= inside a Suspense boundary (required by Cache Components prerendering). */
export function AuthPage({ mode, searchParams }: { mode: "login" | "signup"; searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p className="py-10 text-center text-sm text-foreground/60">Se încarcă…</p>}>
      <AuthFormWithNext mode={mode} searchParams={searchParams} />
    </Suspense>
  );
}

async function AuthFormWithNext({ mode, searchParams }: { mode: "login" | "signup"; searchParams: SearchParams }) {
  const { next } = await searchParams;
  return <AuthForm mode={mode} next={safeNext(next)} />;
}
