"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ChatIcon } from "@/app/_ui/icons";
import {
  MAX_MESSAGE_LENGTH,
  chatWindow,
  loadChatActivity,
  loadMessages,
  sendMessage,
  type ChatActivity,
  type ChatMessage,
} from "@/lib/chat";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardTitle } from "../../_ui/ui";
import { alertError } from "../../_ui/styles";
import { useNow } from "../useNow";

interface Loaded {
  userId: string;
  activity: ChatActivity;
  messages: ChatMessage[];
}

/** Null (render nothing): signed out, not a participant, or the chat migration isn't applied yet. */
async function loadChat(id: string): Promise<Loaded | null> {
  const supabase = getSupabaseBrowserClient();
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) return null;
  const [activity, messages] = await Promise.all([loadChatActivity(supabase, id, userId), loadMessages(supabase, id)]);
  return activity && messages ? { userId, activity, messages } : null;
}

const timeFmt = new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("ro-RO", { weekday: "long", hour: "2-digit", minute: "2-digit" });

/** Group chat of the activity: opens at confirmation, read-only 24 h after the start. */
export function ActivityChat() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Loaded | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const now = useNow();

  // On a load error keep what we have: the chat is a bonus and must not break the page.
  const refresh = useCallback(() => loadChat(id).then(setData, () => {}), [id]);

  useEffect(() => {
    let active = true;
    const reload = () => loadChat(id).then((d) => active && setData(d), () => {});
    void reload();
    let supabase: ReturnType<typeof getSupabaseBrowserClient>;
    try {
      supabase = getSupabaseBrowserClient();
    } catch {
      return; // no Supabase config: render nothing
    }
    let poll: number | undefined;
    const channel = supabase
      // Unique topic: channel() reuses a same-named channel still closing (Strict Mode remount).
      .channel(`activity-chat:${id}:${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "activity_messages", filter: `activity_id=eq.${id}` },
        () => void reload(),
      )
      .subscribe((status) => {
        // Realtime unavailable: fall back to polling every 5 s.
        if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && poll === undefined) {
          poll = window.setInterval(() => void reload(), 5000);
        }
      });
    return () => {
      active = false;
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [id]);

  const count = data?.messages.length ?? 0;
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [count]);

  if (!data) return null;
  const { open, closesAt } = chatWindow(data.activity, now);
  if (!open && count === 0) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await sendMessage(getSupabaseBrowserClient(), id, text);
      setText("");
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card labelledBy="chat-title" className="mt-6 lg:w-2/3">
      <CardTitle id="chat-title" aside={<ChatIcon aria-hidden className="text-stone-400" />}>
        Chatul grupului
      </CardTitle>

      {count === 0 ? (
        <p className="text-sm text-stone-500">Încă niciun mesaj. Spune-le celorlalți că vii sau cum vă recunoașteți.</p>
      ) : null}
      <ul ref={listRef} aria-live="polite" aria-label="Mesaje" className="flex max-h-80 flex-col gap-3 overflow-y-auto">
        {data.messages.map((m) => {
          const mine = m.user_id === data.userId;
          return (
            <li key={m.id} className={`flex max-w-[80%] flex-col ${mine ? "items-end self-end" : "items-start"}`}>
              <span className="text-[11px] text-stone-500">
                {mine ? "Tu" : (m.sender ?? "Participant")} · {timeFmt.format(new Date(m.created_at))}
              </span>
              <span
                className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${mine ? "bg-ink text-white" : "bg-stone-100 text-stone-900"}`}
              >
                {m.body}
              </span>
            </li>
          );
        })}
      </ul>

      {open ? (
        <form onSubmit={submit} className="mt-4 flex items-center gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Mesaj pentru grup
          </label>
          <input
            id="chat-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder="Scrie în grup…"
            autoComplete="off"
            className="min-h-11 min-w-0 flex-1 rounded-full border-2 border-stone-200 bg-white px-4 py-2.5 text-base text-stone-900 outline-none placeholder:text-stone-400 focus:border-ink focus:ring-4 focus:ring-fur/40"
          />
          {/* Not primaryButton: it is w-full, which squeezed the input to nothing. */}
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-ink px-4 text-sm font-bold text-white transition hover:bg-stone-800 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
          >
            {busy ? "Se trimite…" : "Trimite"}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm font-medium text-stone-600">Chatul s-a închis. Mesajele rămân doar de citit.</p>
      )}
      {error && (
        <p className={`${alertError} mt-3`} role="alert">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-stone-500">
        Chatul se închide la 24 de ore după activitate{open ? ` (${dayFmt.format(closesAt)})` : ""}.
      </p>
    </Card>
  );
}
