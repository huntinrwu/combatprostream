import { Check } from "lucide-react";

import type { CardBout } from "@/lib/streams";
import { cn } from "@/lib/utils";

// The event's fight card: who is on now, who is next, and how finished bouts
// ended. Read-only; it follows what staff do in CombatPro.
export function FightCard({ bouts, className }: { bouts: CardBout[]; className?: string }) {
  if (bouts.length === 0) {
    return (
      <p className={cn("px-4 py-8 text-center text-sm text-muted-foreground", className)}>
        The fight card hasn&apos;t been announced yet.
      </p>
    );
  }

  return (
    <ol className={cn("divide-y divide-border", className)}>
      {bouts.map((b) => (
        <li
          key={b.id}
          // Lets the phone layout jump straight to the bout that matters.
          data-current={b.state === "live" || b.state === "next" ? "" : undefined}
          className={cn(
            "flex items-start gap-3 px-4 py-3",
            b.state === "live" && "bg-red-500/10",
            b.state === "done" && "text-muted-foreground",
          )}
        >
          <span className="w-5 shrink-0 pt-0.5 text-right text-xs tabular-nums text-muted-foreground">
            {b.number}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
              <Corner name={b.red} color="bg-red-500" won={b.winner === "red"} />
              <span className="text-xs text-muted-foreground">vs</span>
              <Corner name={b.blue} color="bg-blue-500" won={b.winner === "blue"} />
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {[b.weightClass, b.amateur ? "Amateur" : null, b.resultLine]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          {b.state === "live" ? (
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white">
              <span className="size-1.5 animate-pulse rounded-full bg-white" />
              NOW
            </span>
          ) : b.state === "next" ? (
            <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-foreground">
              Up next
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function Corner({ name, color, won }: { name: string; color: string; won: boolean }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", won && "font-semibold text-foreground")}>
      <span className={cn("size-2 shrink-0 rounded-full", color)} />
      <span className="truncate">{name}</span>
      {won ? <Check className="size-3.5 shrink-0 text-emerald-400" aria-label="Winner" /> : null}
    </span>
  );
}
