import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/server";
import { parseYouTubeId } from "@/lib/youtube";

// One bout on the event's card, as the public may see it.
export type CardBout = {
  id: string;
  number: number;
  red: string;
  blue: string;
  weightClass: string | null;
  amateur: boolean;
  // "live": in the ring now. "next": first bout still to come, nothing marked
  // live yet. "done": has a result. "upcoming": everything else.
  state: "live" | "next" | "done" | "upcoming";
  winner: "red" | "blue" | null;
  // e.g. "Draw", "No contest", or how a win came: "Unanimous decision · R3".
  resultLine: string | null;
};

// The two fighters to name on the video right now.
export type Matchup = { red: string; blue: string; weightClass: string | null };

export type EventStream = {
  event: {
    id: string;
    name: string;
    slug: string;
    date: string | null;
    place: string | null;
    // The event is over (CombatPro marks it complete).
    finished: boolean;
    // Its public page on CombatPro: date, place, tickets, full details.
    detailsUrl: string | null;
  };
  // The broadcast, when this event is streaming right now.
  live: { streamId: string | null; videoId: string; chat: boolean } | null;
  // null when the promoter keeps bouts private; [] when none are set yet.
  card: CardBout[] | null;
  matchup: Matchup | null;
};

type EventRow = {
  id: string;
  name: string;
  slug: string | null;
  status: string;
  event_date: string | null;
  venue: string | null;
  city: string | null;
  state: string | null;
  current_bout_id: string | null;
  public_bouts: boolean | null;
};

type BoutRow = {
  id: string;
  bout_order: number | null;
  weight_class: string | null;
  bout_class: string | null;
  result: string | null;
  method: string | null;
  round_finished: number | null;
  time_finished: string | null;
  red: { full_name: string | null } | null;
  blue: { full_name: string | null } | null;
};

type StreamRow = { id: string; youtube_video_id: string; chat_enabled?: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_STATUSES = ["scheduled", "complete"];
const COMBATPRO_URL = (
  process.env.NEXT_PUBLIC_COMBATPRO_URL ?? "https://combatpro-coral.vercel.app"
).replace(/\/+$/, "");

function resultLine(b: BoutRow): string | null {
  if (!b.result) return null;
  const how = [
    b.method ? b.method.replace(/_/g, " ") : null,
    b.round_finished ? `R${b.round_finished}` : null,
    b.time_finished || null,
  ].filter(Boolean);
  const lead = b.result === "draw" ? "Draw" : b.result === "no_contest" ? "No contest" : null;
  const parts = lead ? [lead, ...how] : how;
  if (parts.length === 0) return null;
  const line = parts.join(" · ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

// Same rule as CombatPro's control room, so the stream follows the bout staff
// are on: the one marked live, otherwise the first without a result.
function buildCard(bouts: BoutRow[], liveBoutId: string | null, over: boolean): CardBout[] {
  const live = liveBoutId ? bouts.find((b) => b.id === liveBoutId && !b.result) : undefined;
  // Once the event is over nothing is "up next", even a bout left unscored.
  const next = live || over ? undefined : bouts.find((b) => !b.result);
  return bouts.map((b, i) => ({
    id: b.id,
    number: b.bout_order ?? i + 1,
    red: b.red?.full_name?.trim() || "TBA",
    blue: b.blue?.full_name?.trim() || "TBA",
    weightClass: b.weight_class?.trim() || null,
    amateur: b.bout_class === "amateur",
    state: b.result ? "done" : b === live ? "live" : b === next ? "next" : "upcoming",
    winner: b.result === "red" || b.result === "blue" ? b.result : null,
    resultLine: resultLine(b),
  }));
}

// Everything one event's stream page shows. `key` is the event's public slug
// (or its id). Null when there is no such event, or it is neither published
// nor streaming. Wrapped in cache() so the page and its tab title share one
// lookup per render.
export const getEventStream = cache(async (key: string): Promise<EventStream | null> => {
  const db = createAdminClient();
  const { data: event, error } = await db
    .from("events")
    .select(
      "id, name, slug, status, event_date, venue, city, state, current_bout_id, public_bouts",
    )
    .eq(UUID.test(key) ? "id" : "slug", key)
    .maybeSingle<EventRow>();
  if (error) console.error("[streams] event read failed:", error.message);
  if (!event) return null;

  const [streamRes, boutsRes] = await Promise.all([
    db.from("streams").select("*").eq("event_id", event.id).eq("is_live", true).maybeSingle<StreamRow>(),
    // Bouts stay private unless the promoter shows them publicly.
    event.public_bouts === true
      ? db
          .from("bouts")
          .select(
            "id, bout_order, weight_class, bout_class, result, method, round_finished, time_finished, red:fighters!red_corner_fighter_id(full_name), blue:fighters!blue_corner_fighter_id(full_name)",
          )
          .eq("event_id", event.id)
          .order("bout_order", { ascending: true, nullsFirst: false })
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (streamRes.error) console.error("[streams] stream read failed:", streamRes.error.message);
  if (boutsRes.error) console.error("[streams] card read failed:", boutsRes.error.message);

  const stream = streamRes.data;
  if (!stream && !PUBLIC_STATUSES.includes(event.status)) return null;

  const card = boutsRes.data
    ? buildCard(boutsRes.data as unknown as BoutRow[], event.current_bout_id, event.status === "complete" && !stream)
    : null;
  const now = card?.find((b) => b.state === "live") ?? card?.find((b) => b.state === "next");

  return {
    event: {
      id: event.id,
      name: event.name,
      slug: event.slug ?? event.id,
      date: event.event_date,
      place: [event.venue, [event.city, event.state].filter(Boolean).join(", ")]
        .filter(Boolean)
        .join(" · ") || null,
      finished: event.status === "complete",
      detailsUrl:
        event.slug && PUBLIC_STATUSES.includes(event.status)
          ? `${COMBATPRO_URL}/e/${event.slug}`
          : null,
    },
    live: stream
      ? {
          streamId: stream.id,
          videoId: stream.youtube_video_id,
          chat: stream.chat_enabled === true,
        }
      : null,
    card,
    matchup: now ? { red: now.red, blue: now.blue, weightClass: now.weightClass } : null,
  };
});

export type LiveListing = { slug: string; name: string; place: string | null };

// Every event streaming right now, for the home page.
export async function listLiveEvents(): Promise<LiveListing[]> {
  const db = createAdminClient();
  const { data: streams, error } = await db
    .from("streams")
    .select("event_id, started_at")
    .eq("is_live", true)
    .not("event_id", "is", null)
    .order("started_at", { ascending: true });
  if (error) console.error("[streams] live list failed:", error.message);
  const ids = (streams ?? []).map((s) => s.event_id as string);
  if (ids.length === 0) return [];

  const { data: events } = await db
    .from("events")
    .select("id, name, slug, venue, city, state")
    .in("id", ids);
  return ids.flatMap((id) => {
    const e = (events ?? []).find((x) => x.id === id);
    if (!e) return [];
    return [
      {
        slug: (e.slug as string | null) ?? (e.id as string),
        name: e.name as string,
        place:
          [e.venue, [e.city, e.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ") ||
          null,
      },
    ];
  });
}

// Local testing only: STREAM_FALLBACK_YOUTUBE_URL plays on the home page
// when nothing is live, to try the player without touching the database.
export function fallbackVideoId(): string | null {
  return parseYouTubeId(process.env.STREAM_FALLBACK_YOUTUBE_URL);
}
