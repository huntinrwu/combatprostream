import { createHash, randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { BODY_MAX, MESSAGE_COLUMNS, NAME_MAX, cleanText, nameProblem, type ChatMessage } from "@/lib/chat";
import { createAdminClient } from "@/lib/supabase/server";

const COOKIE = "cps_chat";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Per viewer: at most one message every 1.5 seconds, and 20 a minute.
const MIN_GAP_MS = 1500;
const PER_MINUTE = 20;

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

// A viewer sends a chat message. Nobody signs in, so each browser gets a
// random id in a cookie; its hash is what rate limits and blocks apply to.
export async function POST(request: NextRequest) {
  // Only this site's own page may post — not a form on some other site.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  let sameSite = false;
  try {
    sameSite = Boolean(origin && host && new URL(origin).host === host);
  } catch {
    sameSite = false;
  }
  if (!sameSite) return fail("Not allowed.", 403);

  let input: { streamId?: unknown; name?: unknown; body?: unknown };
  try {
    input = await request.json();
  } catch {
    return fail("Couldn't read that message.", 400);
  }

  const streamId = typeof input.streamId === "string" ? input.streamId : "";
  if (!UUID.test(streamId)) return fail("Chat is closed.", 409);

  const name = cleanText(input.name, NAME_MAX);
  const problem = nameProblem(name);
  if (problem) return fail(problem, 400);

  const body = cleanText(input.body, BODY_MAX);
  if (!body) return fail("Type a message first.", 400);

  const existing = request.cookies.get(COOKIE)?.value;
  const viewerId = existing && UUID.test(existing) ? existing : randomUUID();
  const sender = createHash("sha256").update(viewerId).digest("hex");

  const db = createAdminClient();
  const [streamRes, blockRes, recentRes] = await Promise.all([
    db.from("streams").select("is_live, chat_enabled").eq("id", streamId).maybeSingle(),
    db.from("stream_chat_blocks").select("sender").eq("sender", sender).maybeSingle(),
    db
      .from("stream_messages")
      .select("created_at")
      .eq("sender", sender)
      .order("created_at", { ascending: false })
      .limit(PER_MINUTE),
  ]);

  const stream = streamRes.data as { is_live?: boolean; chat_enabled?: boolean } | null;
  if (!stream?.is_live || stream.chat_enabled !== true) return fail("Chat is closed.", 409);
  if (blockRes.error || recentRes.error) {
    console.error("[chat] check failed:", blockRes.error?.message ?? recentRes.error?.message);
    return fail("Chat isn't working right now. Try again in a moment.", 500);
  }
  if (blockRes.data) return fail("You can't chat on this stream.", 403);

  const now = Date.now();
  const times = (recentRes.data ?? []).map((r) => new Date(r.created_at as string).getTime());
  const tooFast = times.length > 0 && now - times[0] < MIN_GAP_MS;
  const tooMany = times.length >= PER_MINUTE && now - times[PER_MINUTE - 1] < 60_000;
  if (tooFast || tooMany) return fail("Slow down a little.", 429);

  const { data: message, error } = await db
    .from("stream_messages")
    .insert({ stream_id: streamId, name, body, sender })
    .select(MESSAGE_COLUMNS)
    .single<ChatMessage>();
  if (error || !message) {
    console.error("[chat] send failed:", error?.message);
    return fail("Your message wasn't sent. Try again.", 500);
  }

  const response = NextResponse.json({ message });
  if (viewerId !== existing) {
    response.cookies.set(COOKIE, viewerId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}
