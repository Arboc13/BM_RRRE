import type { SupabaseClient } from "@supabase/supabase-js";

/** Activity group chat (OC16). Table and rules: supabase/migrations/20261212000026_activity_chat.sql. */

export const MAX_MESSAGE_LENGTH = 1000;

/** Statuses in which the chat is open ("confirmed" in the product sense), same list as private.activity_chat_open. */
const CHAT_STATUSES = ["accepted", "confirmed", "verified"];

export interface ChatActivity {
  id: string;
  status: string;
  starts_at: string;
  chat_closes_at: string | null;
}

export interface ChatMessage {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  /** Display name from public_profiles; null when hidden (suspended user). */
  sender: string | null;
}

/** Open while the activity is confirmed and before chat_closes_at (starts_at + 24 h by default). */
export function chatWindow(activity: ChatActivity, now: Date): { open: boolean; closesAt: Date } {
  const closesAt = activity.chat_closes_at
    ? new Date(activity.chat_closes_at)
    : new Date(new Date(activity.starts_at).getTime() + 24 * 3600_000);
  return { open: CHAT_STATUSES.includes(activity.status) && now < closesAt, closesAt };
}

/** The activity's chat timing, or null if you are not a participant. */
export async function loadChatActivity(
  supabase: SupabaseClient,
  activityId: string,
  userId: string,
): Promise<ChatActivity | null> {
  const [act, part] = await Promise.all([
    supabase.from("activities").select("id, status, starts_at, chat_closes_at").eq("id", activityId).maybeSingle(),
    supabase
      .from("activity_participants")
      .select("user_id")
      .eq("activity_id", activityId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (act.error) throw act.error;
  if (part.error) throw part.error;
  return part.data ? (act.data as ChatActivity | null) : null;
}

/** Messages oldest first, with sender names. Null when the table is missing (migration not applied, PGRST205). */
export async function loadMessages(supabase: SupabaseClient, activityId: string): Promise<ChatMessage[] | null> {
  const { data, error } = await supabase
    .from("activity_messages")
    .select("id, user_id, body, created_at")
    .eq("activity_id", activityId)
    .order("created_at", { ascending: true })
    .limit(500); // ponytail: no paging, a 24 h group chat stays well under this
  if (error?.code === "PGRST205") return null;
  if (error) throw error;
  const rows = (data ?? []) as Omit<ChatMessage, "sender">[];
  const ids = [...new Set(rows.map((m) => m.user_id))];
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const profiles = await supabase.from("public_profiles").select("id, display_name").in("id", ids);
    if (profiles.error) throw profiles.error;
    for (const p of (profiles.data ?? []) as { id: string; display_name: string }[]) names.set(p.id, p.display_name);
  }
  return rows.map((m) => ({ ...m, sender: names.get(m.user_id) ?? null }));
}

/** Sends a message as the signed-in user. Errors carry a Romanian message to show as is. */
export async function sendMessage(supabase: SupabaseClient, activityId: string, body: string): Promise<void> {
  const text = body.trim();
  if (!text) throw new Error("Scrie un mesaj.");
  if (text.length > MAX_MESSAGE_LENGTH) throw new Error(`Mesajul poate avea cel mult ${MAX_MESSAGE_LENGTH} de caractere.`);
  const { error } = await supabase.from("activity_messages").insert({ activity_id: activityId, body: text });
  if (error) {
    throw new Error(error.code === "42501" ? "Chatul e închis." : "Nu am putut trimite mesajul. Încearcă din nou.");
  }
}
