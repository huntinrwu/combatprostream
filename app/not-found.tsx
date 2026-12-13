import Link from "next/link";
import { Radio } from "lucide-react";

import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Page not found" };

// A mistyped or out-of-date link. Say so plainly and offer the way back.
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-0 pb-10 sm:px-6">
        <div className="flex w-full flex-col items-center justify-center gap-3 bg-card px-6 py-10 text-center sm:aspect-video sm:py-0 sm:rounded-xl sm:ring-1 sm:ring-border">
          <Radio className="size-8 text-muted-foreground" aria-hidden />
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            We couldn&apos;t find that stream
          </h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            The link may be mistyped, or the event is no longer available.
          </p>
          <Link
            href="/"
            className="mt-1 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            See what&apos;s live
          </Link>
        </div>
      </main>
    </>
  );
}
