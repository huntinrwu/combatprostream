import { Radio } from "lucide-react";

import { AutoRefresh } from "@/components/auto-refresh";
import { SiteHeader } from "@/components/site-header";
import { StreamPlayer } from "@/components/stream-player";
import { getLiveStream } from "@/lib/streams";

// Always ask the database: what is live changes without a deploy.
export const dynamic = "force-dynamic";

export default async function WatchPage() {
  const live = await getLiveStream();

  return (
    <>
      <AutoRefresh />
      <SiteHeader>
        {live ? (
          <span className="flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
            <span className="size-1.5 animate-pulse rounded-full bg-white" />
            LIVE
          </span>
        ) : null}
      </SiteHeader>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-0 pb-10 sm:px-6">
        {live ? (
          <>
            <StreamPlayer key={live.videoId} videoId={live.videoId} />
            {live.title ? (
              <h1 className="mt-4 px-4 font-heading text-xl font-semibold tracking-tight sm:px-0 sm:text-2xl">
                {live.title}
              </h1>
            ) : null}
          </>
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-card px-6 text-center sm:rounded-xl sm:ring-1 sm:ring-border">
            <Radio className="size-8 text-muted-foreground" aria-hidden />
            <h1 className="font-heading text-xl font-semibold tracking-tight">
              No fight is live right now
            </h1>
            <p className="max-w-sm text-sm text-muted-foreground">
              Keep this page open. The stream starts here by itself when we go live.
            </p>
          </div>
        )}
      </main>
    </>
  );
}
