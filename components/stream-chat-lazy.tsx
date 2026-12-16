"use client";

import dynamic from "next/dynamic";


// The chat and the database library it needs are the heaviest code on the
// site. They load on their own, after the video, and only on pages that
// actually show a chat. Until then: an empty box of the same shape.
const Chat = dynamic(() => import("./stream-chat").then((m) => m.StreamChat), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 border-t border-border bg-card lg:rounded-xl lg:border-t-0 lg:ring-1 lg:ring-border" />
  ),
});

export function StreamChatLazy({ streamId, className }: { streamId: string; className?: string }) {
  return <Chat key={streamId} streamId={streamId} className={className} />;
}
