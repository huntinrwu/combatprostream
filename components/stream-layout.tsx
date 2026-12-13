"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

type Tab = "chat" | "card";

// Arranges the three parts of a live event page.
//
// Wide screen: video on the left with the fight card under it, chat on the
// right, as tall as the video.
// Phone: one fixed screen. Video on top, then Chat / Fight card tabs sharing
// the space underneath, so nobody scrolls away from the fight.
export function StreamLayout({
  video,
  chat,
  card,
}: {
  video: React.ReactNode;
  chat: React.ReactNode | null;
  card: React.ReactNode | null;
}) {
  const [tab, setTab] = useState<Tab>(chat ? "chat" : "card");
  const both = Boolean(chat && card);
  const shown: Tab = !chat ? "card" : !card ? "chat" : tab;

  // Phone: opening the fight card lands on the bout in the ring (or the next
  // one), not at bout 1 of a long card. On a wide screen the card isn't a
  // scrolling box, so this does nothing there.
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = cardRef.current;
    const row = box?.querySelector<HTMLElement>("[data-current]");
    if (shown !== "card" || !box || !row) return;
    const offset = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTop += offset - (box.clientHeight - row.clientHeight) / 2;
  }, [shown]);

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col lg:grid lg:flex-none lg:items-start lg:gap-4",
        chat && "lg:grid-cols-[minmax(0,1fr)_22rem]",
      )}
    >
      <div className="min-w-0 shrink-0 lg:col-start-1 lg:row-start-1">{video}</div>

      {both ? (
        <div
          role="tablist"
          className="flex shrink-0 border-y border-border lg:hidden phone-landscape:hidden"
        >
          {(["chat", "card"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={shown === t}
              onClick={() => setTab(t)}
              className={cn(
                "h-11 flex-1 border-b-2 text-sm font-medium outline-none",
                shown === t
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground",
              )}
            >
              {t === "chat" ? "Chat" : "Fight card"}
            </button>
          ))}
        </div>
      ) : null}

      {chat ? (
        <div
          className={cn(
            "relative min-h-0 flex-1 lg:col-start-2 lg:row-start-1 lg:block lg:h-full lg:min-h-[24rem] lg:flex-none phone-landscape:hidden",
            shown !== "chat" && "hidden",
          )}
        >
          {chat}
        </div>
      ) : null}

      {card ? (
        <div
          ref={cardRef}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain lg:col-start-1 lg:row-start-2 lg:block lg:flex-none lg:overflow-visible phone-landscape:hidden",
            shown !== "card" && "hidden",
          )}
        >
          {card}
        </div>
      ) : null}
    </div>
  );
}
