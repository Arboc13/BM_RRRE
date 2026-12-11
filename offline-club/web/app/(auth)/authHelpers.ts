/** Pure helpers for the login/signup pages. */

/**
 * Only allows same-origin relative paths as ?next= targets (no open redirects).
 * Rejects "//evil.com", "/\evil.com" and absolute URLs.
 */
export function safeNext(next: string | string[] | undefined | null, fallback = "/onboarding"): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}

/** Maps Supabase auth errors to clear Romanian messages. */
export function authErrorMessage(error: { message?: string; code?: string; status?: number } | null): string {
  if (!error) return "A apărut o eroare. Încearcă din nou.";
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();

  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) {
    return "Email sau parolă greșită.";
  }
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return "Confirmă-ți adresa de email din mesajul primit, apoi intră în cont.";
  }
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) {
    return "Există deja un cont cu acest email. Intră în cont.";
  }
  if (code === "weak_password" || msg.includes("password should be")) {
    return "Parola e prea slabă. Folosește cel puțin 8 caractere.";
  }
  if (code === "email_address_invalid" || msg.includes("invalid format") || msg.includes("email address")) {
    return "Adresa de email nu e validă.";
  }
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || error.status === 429) {
    return "Prea multe încercări. Așteaptă puțin și încearcă din nou.";
  }
  if (msg.includes("provider is not enabled") || code === "provider_disabled") {
    return "Autentificarea cu Google nu e activată încă.";
  }
  if (msg.includes("failed to fetch") || msg.includes("network")) {
    return "Nu ne putem conecta la server. Verifică internetul.";
  }
  return "Nu am reușit. Încearcă din nou.";
}

export const MIN_PASSWORD = 8;

/** Client-side checks before calling Supabase. Returns a Romanian message or null. */
export function validateCredentials(email: string, password: string, mode: "login" | "signup"): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Adresa de email nu e validă.";
  if (!password) return "Scrie parola.";
  if (mode === "signup" && password.length < MIN_PASSWORD) {
    return `Parola trebuie să aibă cel puțin ${MIN_PASSWORD} caractere.`;
  }
  return null;
}
