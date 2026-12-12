import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Radio } from "lucide-react";

import { AutoRefresh } from "@/components/auto-refresh";
import { FightCard } from "@/components/fight-card";
import { SiteHeader } from "@/components/site-header";
import { StreamChat } from "@/components/stream-chat";
import { StreamLayout } from "@/components/stream-layout";
import { StreamPlayer } from "@/components/stream-player";
import { cn } from "@/lib/utils";
import { getEventStream, type Matchup } from "@/lib/streams";

// One page per event. It is the same for every viewer, so it is built on
// first visit and then rebuilt at most every 10 seconds and shared, instead
// of asking the database for each person. Going live, ending, a new bout and
// a new result all show up within that window.
export const revalidate = 10;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

// Browser tab: the two fighters when a bout is on, otherwise the event.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getEventStream((await params).slug);
  if (!data) return {};
  const { matchup, live, event } = data;
  return {
    title: live && matchup ? `${matchup.red} vs ${matchup.blue} · ${event.name}` : event.name,
    description: `Watch ${event.name} live.`,
  };
}

function fmtDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default async function EventStreamPage({ params }: Props) {
  const data = await getEventStream((await params).slug);
  if (!data) notFound();
  const { event, live, card, matchup } = data;

  const chatId = live?.chat ? live.streamId : null;
  const cardSection = card ? (
    <section aria-label="Fight card" className="lg:mt-2 lg:rounded-xl lg:bg-card lg:ring-1 lg:ring-border">
      <h2 className="hidden border-b border-border px-4 py-2.5 text-sm font-semibold lg:block">
        Fight card
      </h2>
      <FightCard bouts={card} />
    </section>
  ) : null;

  return (
    // While live, a phone gets one fixed screen: video on top, chat and fight
    // card sharing the rest. A wide screen, or an event that isn't live, flows.
    <div
      className={cn(
        "flex flex-1 flex-col",
        live && "h-dvh overflow-hidden lg:h-auto lg:overflow-visible",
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
          live && chatId ? "max-w-[1500px]" : "max-w-6xl",
          !live && "pb-10",
        )}
      >
        {live ? (
          <StreamLayout
            video={
              <>
                <StreamPlayer key={live.videoId} videoId={live.videoId} matchup={matchup} />
                <EventHeading name={event.name} matchup={matchup} />
              </>
            }
            chat={
              chatId ? (
                <StreamChat key={chatId} streamId={chatId} className="absolute inset-0" />
              ) : null
            }
            card={cardSection}
          />
        ) : (
          <>
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-card px-6 text-center sm:rounded-xl sm:ring-1 sm:ring-border">
              <Radio className="size-8 text-muted-foreground" aria-hidden />
              <h1 className="font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                {event.name}
              </h1>
              <p className="text-sm text-muted-foreground">
                {[fmtDate(event.date), event.place].filter(Boolean).join(" · ")}
              </p>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                The stream isn&apos;t live right now. Keep this page open and it starts here by
                itself.
              </p>
            </div>
            {cardSection ? (
              <div className="mt-4">
                <h2 className="px-4 pb-1 text-sm font-semibold lg:hidden">Fight card</h2>
                {cardSection}
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}

function EventHeading({ name, matchup }: { name: string; matchup: Matchup | null }) {
  return (
    <div className="px-4 py-2.5 sm:px-0 lg:pt-4 phone-landscape:hidden">
      <h1 className="truncate font-heading text-base font-semibold tracking-tight sm:text-xl lg:text-2xl">
        {name}
      </h1>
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
          {matchup.weightClass ? <span className="capitalize">· {matchup.weightClass}</span> : null}
        </p>
      ) : null}
    </div>
  );
}
