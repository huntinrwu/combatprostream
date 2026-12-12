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
};

export type LiveStream = { videoId: string; title: string; id: string | null };

const COLUMNS = "id, title, youtube_video_id, event_id, is_live, started_at, ended_at";

// PostgREST's "table not found" — the streams table has not been created yet.
const TABLE_MISSING = "PGRST205";

export type CurrentStream = { stream: Stream | null; tableMissing: boolean };

export async function getCurrentStream(): Promise<CurrentStream> {
  const { data, error } = await createAdminClient()
    .from("streams")
    .select(COLUMNS)
    .eq("is_live", true)
    .maybeSingle<Stream>();

  if (error) {
    if (error.code === TABLE_MISSING) return { stream: null, tableMissing: true };
    console.error("[streams] read failed:", error.message);
  }
  return { stream: data ?? null, tableMissing: false };
}

// What the public page plays. STREAM_FALLBACK_YOUTUBE_URL is an optional
// stand-in used only when nothing is live in the database.
export async function getLiveStream(): Promise<LiveStream | null> {
  const { stream } = await getCurrentStream();
  if (stream) {
    return { videoId: stream.youtube_video_id, title: stream.title, id: stream.id };
  }
  const fallback = parseYouTubeId(process.env.STREAM_FALLBACK_YOUTUBE_URL);
  return fallback ? { videoId: fallback, title: "", id: null } : null;
}
