"use server";

import { revalidatePath } from "next/cache";

import { requireController } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import { parseYouTubeId } from "@/lib/youtube";

export type ControlResult = { error: string | null };

export async function goLive(_prev: ControlResult, fd: FormData): Promise<ControlResult> {
  const user = await requireController();

  const videoId = parseYouTubeId(fd.get("youtube_url")?.toString());
  if (!videoId) {
    return { error: "That doesn't look like a YouTube link. Paste the link to your live video." };
  }
  const title = fd.get("title")?.toString().trim().slice(0, 200) ?? "";

  const db = createAdminClient();
  const now = new Date().toISOString();

  // Only one broadcast is live at a time: close whatever was on before.
  const { error: endError } = await db
    .from("streams")
    .update({ is_live: false, ended_at: now })
    .eq("is_live", true);
  if (endError) {
    console.error("[control] end previous failed:", endError.message);
    return { error: "Couldn't go live. Nothing was changed — try again." };
  }

  const { error } = await db.from("streams").insert({
    title,
    youtube_video_id: videoId,
    is_live: true,
    started_at: now,
    created_by: user.id,
  });
  if (error) {
    console.error("[control] go live failed:", error.message);
    return { error: "Couldn't go live — the stream site is now showing nothing. Try again." };
  }

  revalidatePath("/");
  revalidatePath("/control");
  return { error: null };
}

export async function endStream(): Promise<void> {
  await requireController();

  const { error } = await createAdminClient()
    .from("streams")
    .update({ is_live: false, ended_at: new Date().toISOString() })
    .eq("is_live", true);
  if (error) {
    console.error("[control] end failed:", error.message);
    throw new Error("Couldn't end the stream.");
  }

  revalidatePath("/");
  revalidatePath("/control");
}
