import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/server";
import { parseYouTubeId } from "@/lib/youtube";

export type Stream = {
  id: string;
  title: string;
  youtube_video_id: string;
  event_id: string | null;
  is_live: boolean;
  started_at: string;
  ended_at: string | null;
  // Absent until the chat tables exist; treated as off.
  chat_enabled?: boolean;
};

// The two fighters in the ring right now, from the event's card in CombatPro.
export type Matchup = {
  red: string;
  blue: string;
  weightClass: string | null;
};

export type LiveStream = {
  videoId: string;
  title: string;
  // null for the test fallback, which has no row and so no chat.
  id: string | null;
  chat: boolean;
  matchup: Matchup | null;
};

type BoutRow = {
  id: string;
  result: string | null;
  weight_class: string | null;
  red_corner_fighter_id: string | null;
  blue_corner_fighter_id: string | null;
};

// Same rule as CombatPro's control room, so the stream names the bout staff
// are looking at: the bout marked live, otherwise the first one on the card
// without a result. Null once the card is finished or has no bouts.
async function currentMatchup(eventId: string): Promise<Matchup | null> {
  const db = createAdminClient();
  const [eventRes, boutsRes] = await Promise.all([
    db
      .from("events")
      .select("current_bout_id")
      .eq("id", eventId)
      .maybeSingle<{ current_bout_id: string | null }>(),
    db
      .from("bouts")
      .select("id, result, weight_class, red_corner_fighter_id, blue_corner_fighter_id")
      .eq("event_id", eventId)
      .order("bout_order", { ascending: true, nullsFirst: false }),
  ]);
  if (eventRes.error || boutsRes.error) {
    console.error("[streams] card read failed:", (eventRes.error ?? boutsRes.error)?.message);
    return null;
  }

  const bouts = (boutsRes.data ?? []) as BoutRow[];
  const liveId = eventRes.data?.current_bout_id;
  const bout = (liveId && bouts.find((b) => b.id === liveId)) || bouts.find((b) => !b.result);
  if (!bout) return null;

  const ids = [bout.red_corner_fighter_id, bout.blue_corner_fighter_id].filter(
    (id): id is string => Boolean(id),
  );
  if (ids.length === 0) return null;

  const { data: fighters, error } = await db
    .from("fighters")
    .select("id, full_name")
    .in("id", ids);
  if (error) {
    console.error("[streams] fighters read failed:", error.message);
    return null;
  }
  const nameOf = (id: string | null) =>
    (fighters ?? []).find((f) => f.id === id)?.full_name?.trim() || "TBA";

  return {
    red: nameOf(bout.red_corner_fighter_id),
    blue: nameOf(bout.blue_corner_fighter_id),
    weightClass: bout.weight_class?.trim() || null,
  };
}

// What the public page plays. STREAM_FALLBACK_YOUTUBE_URL is an optional
// stand-in used only when nothing is live in the database. Wrapped in cache()
// so the page and its browser-tab title share one lookup per render.
export const getLiveStream = cache(async (): Promise<LiveStream | null> => {
  const { data: stream, error } = await createAdminClient()
    .from("streams")
    .select("*")
    .eq("is_live", true)
    .maybeSingle<Stream>();
  if (error) console.error("[streams] read failed:", error.message);

  if (stream) {
    return {
      videoId: stream.youtube_video_id,
      title: stream.title,
      id: stream.id,
      chat: stream.chat_enabled === true,
      matchup: stream.event_id ? await currentMatchup(stream.event_id) : null,
    };
  }
  const fallback = parseYouTubeId(process.env.STREAM_FALLBACK_YOUTUBE_URL);
  return fallback
    ? { videoId: fallback, title: "", id: null, chat: false, matchup: null }
    : null;
});
