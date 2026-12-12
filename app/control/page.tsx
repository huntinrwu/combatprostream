import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { requireController } from "@/lib/auth/session";
import { getCurrentStream } from "@/lib/streams";

import { endStream } from "./actions";
import { GoLiveForm } from "./go-live-form";

export const metadata: Metadata = { title: "Control" };
export const dynamic = "force-dynamic";

export default async function ControlPage() {
  const user = await requireController();
  const { stream, tableMissing } = await getCurrentStream();

  return (
    <>
      <SiteHeader>
        <span className="hidden text-xs text-muted-foreground sm:inline">{user.email}</span>
        <form action="/logout" method="post">
          <Button type="submit" variant="ghost" size="sm">
            Sign out
          </Button>
        </form>
      </SiteHeader>

      <main className="mx-auto grid w-full max-w-xl flex-1 content-start gap-8 px-4 py-10">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Stream control</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Start the broadcast on YouTube first, then paste its link here.
          </p>
        </div>

        {tableMissing ? (
          <p className="rounded-lg bg-amber-500/10 p-4 text-sm text-amber-200 ring-1 ring-amber-500/30">
            One-time database setup hasn&apos;t been done yet, so going live won&apos;t save.
            Run <code className="font-mono">supabase/migrations/stream_0001_streams.sql</code> in
            the Supabase SQL editor.
          </p>
        ) : null}

        {stream ? (
          <section className="grid gap-4 rounded-xl bg-card p-5 ring-1 ring-border">
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-white" />
                LIVE NOW
              </span>
              <Link
                href="/"
                target="_blank"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Open watch page <ExternalLink />
              </Link>
            </div>
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- remote YouTube thumbnail */}
              <img
                src={`https://i.ytimg.com/vi/${stream.youtube_video_id}/mqdefault.jpg`}
                alt=""
                className="aspect-video w-36 rounded-md bg-black object-cover"
              />
              <div className="min-w-0">
                <p className="truncate font-medium">{stream.title || "Untitled stream"}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  youtu.be/{stream.youtube_video_id}
                </p>
              </div>
            </div>
            <form action={endStream}>
              <Button type="submit" variant="destructive" size="lg" className="px-5">
                End stream
              </Button>
            </form>
          </section>
        ) : null}

        <section className="grid gap-4">
          <h2 className="text-sm font-medium text-muted-foreground">
            {stream ? "Switch to a different video" : "Go live"}
          </h2>
          <GoLiveForm replacing={Boolean(stream)} />
        </section>
      </main>
    </>
  );
}
