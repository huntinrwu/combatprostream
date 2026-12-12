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

export type LiveStream = {
  videoId: string;
  title: string;
  // null for the test fallback, which has no row and so no chat.
  id: string | null;
  chat: boolean;
};

// What the public page plays. STREAM_FALLBACK_YOUTUBE_URL is an optional
// stand-in used only when nothing is live in the database.
export async function getLiveStream(): Promise<LiveStream | null> {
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
    };
  }
  const fallback = parseYouTubeId(process.env.STREAM_FALLBACK_YOUTUBE_URL);
  return fallback ? { videoId: fallback, title: "", id: null, chat: false } : null;
}
