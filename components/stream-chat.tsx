"use client";

import { memo, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SendHorizontal, Smile } from "lucide-react";

import {
  BODY_MAX,
  MESSAGE_COLUMNS,
  NAME_MAX,
  QUICK_EMOJI,
  cleanText,
  isEmojiOnly,
  nameProblem,
  type ChatMessage,
} from "@/lib/chat";
import { browserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

const NAME_KEY = "cps:chat-name";
const KEEP = 200;

// The viewer's chat name, remembered in this browser. Read through
// useSyncExternalStore so the server render and the first paint agree.
let memoryName = "";
const nameListeners = new Set<() => void>();
function subscribeName(notify: () => void) {
  nameListeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    nameListeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}
function readName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? memoryName;
  } catch {
    return memoryName;
  }
}
function saveName(name: string) {
  memoryName = name;
  try {
    if (name) localStorage.setItem(NAME_KEY, name);
    else localStorage.removeItem(NAME_KEY);
  } catch {
    // private browsing — the name lasts until the page is closed
  }
  nameListeners.forEach((notify) => notify());
}

// A steady colour per name, so people are easy to tell apart.
const NAME_COLORS = [
  "text-sky-400",
  "text-emerald-400",
  "text-amber-400",
  "text-rose-400",
  "text-violet-400",
  "text-teal-400",
  "text-orange-400",
  "text-fuchsia-400",
];
function nameColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return NAME_COLORS[Math.abs(hash) % NAME_COLORS.length];
}

// One chat line. Memoized: typing in the box or a new message arriving
// re-draws only what changed, not every line on screen.
const MessageLine = memo(function MessageLine({ name, body }: { name: string; body: string }) {
  return (
    <p className="leading-snug break-words">
      <span className={cn("font-semibold", nameColor(name))}>{name}</span>{" "}
      <span
        className={cn(
          "text-foreground/90",
          isEmojiOnly(body) && "align-middle text-2xl leading-none",
        )}
      >
        {body}
      </span>
    </p>
  );
});

export function StreamChat({ streamId, className }: { streamId: string; className?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = useSyncExternalStore(subscribeName, readName, () => "");

  const [pickerOpen, setPickerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Drops the emoji where the typing cursor is (or at the end).
  function addEmoji(emoji: string) {
    const input = inputRef.current;
    const focused = input !== null && document.activeElement === input;
    const start = focused ? (input.selectionStart ?? draft.length) : draft.length;
    const end = focused ? (input.selectionEnd ?? start) : start;
    const next = draft.slice(0, start) + emoji + draft.slice(end);
    if (next.length > BODY_MAX) return;
    setDraft(next);
    if (focused) {
      const caret = start + emoji.length;
      requestAnimationFrame(() => input.setSelectionRange(caret, caret));
    }
  }
  const atBottom = useRef(true);

  useEffect(() => {
    const supabase = browserClient();
    let cancelled = false;
    let listening = false;
    let tick = 0;

    // The full recent list. Also how a message removed by a moderator
    // disappears for anyone whose live connection missed it.
    const load = async () => {
      const { data } = await supabase
        .from("stream_messages")
        .select(MESSAGE_COLUMNS)
        .eq("stream_id", streamId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (cancelled || !data) return;
      setMessages((data as ChatMessage[]).reverse());
      setLoaded(true);
    };

    const channel = supabase
      .channel(`chat:${streamId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "stream_messages", filter: `stream_id=eq.${streamId}` },
        (payload) => {
          const message = payload.new as ChatMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === message.id) ? prev : [...prev, message].slice(-KEEP),
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "stream_messages" },
        (payload) => {
          const id = (payload.old as { id?: string }).id;
          if (id) setMessages((prev) => prev.filter((m) => m.id !== id));
        },
      )
      .subscribe((status) => {
        listening = status === "SUBSCRIBED";
        if (listening) void load();
      });

    void load();
    // Safety net: re-read every 5 seconds while the live connection is down
    // (it can be refused on a very busy night), every 30 seconds otherwise.
    const timer = setInterval(() => {
      tick += 1;
      if (document.visibilityState !== "visible") return;
      if (!listening || tick % 6 === 0) void load();
    }, 5000);

    return () => {
      cancelled = true;
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [streamId]);

  // Follow new messages unless the viewer has scrolled up to read.
  useEffect(() => {
    const list = listRef.current;
    if (list && atBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages]);

  // Stay on the newest message when the list changes size: the phone keyboard
  // opening, the emoji row appearing, or coming back from the Fight card tab.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(() => {
      if (atBottom.current) list.scrollTop = list.scrollHeight;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  function join(e: React.FormEvent) {
    e.preventDefault();
    const next = cleanText(nameDraft, NAME_MAX);
    const problem = nameProblem(next);
    if (problem) return setError(problem);
    setError(null);
    saveName(next);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = cleanText(draft, BODY_MAX);
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ streamId, name, body }),
      });
      const result = (await res.json().catch(() => null)) as
        | { message?: ChatMessage; error?: string }
        | null;
      if (!res.ok || !result?.message) {
        setError(result?.error ?? "Your message wasn't sent. Try again.");
        return;
      }
      const message = result.message;
      atBottom.current = true;
      setMessages((prev) =>
        prev.some((m) => m.id === message.id) ? prev : [...prev, message].slice(-KEEP),
      );
      setDraft("");
      setPickerOpen(false);
    } catch {
      setError("Your message wasn't sent. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-label="Live chat"
      className={cn(
        "flex min-h-0 flex-col overflow-hidden border-t border-border bg-card lg:rounded-xl lg:border-t-0 lg:ring-1 lg:ring-border",
        className,
      )}
    >
      <h2 className="hidden shrink-0 border-b border-border px-4 py-2.5 text-sm font-semibold lg:block">
        Live chat
      </h2>

      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-4 py-3 text-sm"
      >
        {loaded && messages.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">
            No messages yet. Say something.
          </p>
        ) : null}
        {messages.map((m) => (
          <MessageLine key={m.id} name={m.name} body={m.body} />
        ))}
      </div>

      <div className="shrink-0 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {error ? (
          <p role="alert" className="mb-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}

        {name ? (
          <>
            {pickerOpen ? (
              <div className="mb-2 grid grid-cols-8 gap-0.5">
                {QUICK_EMOJI.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`Add ${emoji}`}
                    // Don't take focus: the phone keyboard stays as it was.
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => addEmoji(emoji)}
                    className="flex aspect-square items-center justify-center rounded-md text-xl outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-90"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            ) : null}
            <form onSubmit={send} className="flex items-center gap-2">
              <button
                type="button"
                aria-label={pickerOpen ? "Hide emoji" : "Show emoji"}
                aria-expanded={pickerOpen}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => setPickerOpen((open) => !open)}
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                  pickerOpen && "bg-muted text-foreground",
                )}
              >
                <Smile className="size-5" />
              </button>
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={BODY_MAX}
                placeholder="Send a message"
                aria-label="Message"
                autoComplete="off"
                enterKeyHint="send"
                className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-input/30 px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Send"
                className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground outline-none transition-opacity focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40"
              >
                <SendHorizontal className="size-4" />
              </button>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">
              Chatting as <span className="font-medium text-foreground">{name}</span> ·{" "}
              <button
                type="button"
                onClick={() => {
                  setNameDraft(name);
                  saveName("");
                }}
                className="-m-2 p-2 underline underline-offset-2 hover:text-foreground"
              >
                change
              </button>
            </p>
          </>
        ) : (
          <form onSubmit={join} className="flex items-center gap-2">
            <input
              value={nameDraft}
              onChange={(e) => {
                setNameDraft(e.target.value);
                if (error) setError(null);
              }}
              maxLength={NAME_MAX}
              placeholder="Your name"
              aria-label="Your name"
              autoComplete="nickname"
              className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-input/30 px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
            />
            <button
              type="submit"
              disabled={!nameDraft.trim()}
              className="h-10 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground outline-none transition-opacity focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40"
            >
              Join chat
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
