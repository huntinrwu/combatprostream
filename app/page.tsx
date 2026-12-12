import type { Metadata } from "next";
import { Radio } from "lucide-react";

import { AutoRefresh } from "@/components/auto-refresh";
import { SiteHeader } from "@/components/site-header";
import { StreamChat } from "@/components/stream-chat";
import { StreamPlayer } from "@/components/stream-player";
import { cn } from "@/lib/utils";
import { getLiveStream } from "@/lib/streams";

// The page is the same for every viewer, so it is rebuilt at most once every
// 10 seconds and shared, instead of asking the database for each person.
// Going live, ending, and a new bout all show up within that window.
export const revalidate = 10;

// Browser tab: the two fighters when a bout is on, otherwise the event.
export async function generateMetadata(): Promise<Metadata> {
  const live = await getLiveStream();
  if (live?.matchup) return { title: `${live.matchup.red} vs ${live.matchup.blue}` };
  if (live?.title) return { title: live.title };
  return {};
}

export default async function WatchPage() {
  const live = await getLiveStream();
  const chatId = live?.chat ? live.id : null;
  const matchup = live?.matchup ?? null;

  return (
    // With chat on a phone the page is one fixed screen: video on top, chat
    // filling the rest, nothing to scroll past. On a wide screen it flows.
    <div
      className={cn(
        "flex flex-1 flex-col",
        chatId && "h-dvh overflow-hidden lg:h-auto lg:overflow-visible",
      )}
    >
      <AutoRefresh />
      <SiteHeader>
        {live ? (
          <span className="flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
            <span className="size-1.5 animate-pulse rounded-full bg-white" />
            LIVE
          </span>
        ) : null}
      </SiteHeader>

      <main
        className={cn(
          "mx-auto flex min-h-0 w-full flex-1 flex-col px-0 sm:px-6 lg:pb-10 phone-landscape:px-0",
          chatId ? "max-w-[1500px]" : "max-w-6xl pb-10 phone-landscape:pb-0",
        )}
      >
        {live ? (
          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col lg:flex-none",
              chatId && "lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-4",
            )}
          >
            <div className="min-w-0 shrink-0">
              <StreamPlayer key={live.videoId} videoId={live.videoId} matchup={matchup} />
              {live.title || matchup ? (
                <div className="px-4 py-2.5 sm:px-0 lg:pt-4 phone-landscape:hidden">
                  {live.title ? (
                    <h1 className="truncate font-heading text-base font-semibold tracking-tight sm:text-xl lg:text-2xl">
                      {live.title}
                    </h1>
                  ) : null}
                  {matchup ? (
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground lg:mt-1 lg:text-base">
                      <span className="flex items-center gap-1.5 font-medium text-foreground">
                        <span className="size-2 rounded-full bg-red-500" />
                        {matchup.red}
                      </span>
                      <span>vs</span>
                      <span className="flex items-center gap-1.5 font-medium text-foreground">
                        <span className="size-2 rounded-full bg-blue-500" />
                        {matchup.blue}
                      </span>
                      {matchup.weightClass ? (
                        <span className="capitalize">· {matchup.weightClass}</span>
                      ) : null}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            {chatId ? (
              // Phone: takes whatever height is left under the video.
              // Wide screen: beside the video, exactly as tall as that column.
              <div className="relative min-h-0 flex-1 lg:min-h-[24rem] lg:flex-none phone-landscape:hidden">
                <StreamChat key={chatId} streamId={chatId} className="absolute inset-0" />
              </div>
            ) : null}
          </div>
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
    </div>
  );
}
