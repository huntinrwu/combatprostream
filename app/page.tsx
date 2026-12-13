import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Radio } from "lucide-react";

import { AutoRefresh } from "@/components/auto-refresh";
import { SiteHeader } from "@/components/site-header";
import { StreamPlayer } from "@/components/stream-player";
import { fallbackVideoId, listLiveEvents } from "@/lib/streams";

// Shared by every visitor and rebuilt at most every 10 seconds.
export const revalidate = 10;

// The front door. Each event has its own page; this sends people to it.
// One event live: straight there. Several: pick one. None: say so.
export default async function HomePage() {
  const events = await listLiveEvents();
  if (events.length === 1) redirect(`/e/${events[0].slug}`);

  const testVideo = events.length === 0 ? fallbackVideoId() : null;

  return (
    <>
      <AutoRefresh />
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-0 pb-10 sm:px-6">
        {events.length > 1 ? (
          <>
            <h1 className="px-4 py-4 font-heading text-xl font-semibold tracking-tight sm:px-0 sm:text-2xl">
              Live now
            </h1>
            <ul className="divide-y divide-border border-y border-border sm:rounded-xl sm:border-0 sm:bg-card sm:ring-1 sm:ring-border">
              {events.map((e) => (
                <li key={e.slug}>
                  <Link
                    href={`/e/${e.slug}`}
                    className="flex items-center gap-3 px-4 py-4 outline-none hover:bg-muted focus-visible:bg-muted"
                  >
                    <span className="size-2 shrink-0 animate-pulse rounded-full bg-red-500" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{e.name}</span>
                      {e.place ? (
                        <span className="block truncate text-sm text-muted-foreground">
                          {e.place}
                        </span>
                      ) : null}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : testVideo ? (
          <StreamPlayer key={testVideo} videoId={testVideo} />
        ) : (
          <div className="flex w-full flex-col items-center justify-center gap-3 bg-card px-6 py-10 text-center sm:aspect-video sm:py-0 sm:rounded-xl sm:ring-1 sm:ring-border">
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
