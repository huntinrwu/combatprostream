import Link from "next/link";

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="flex h-12 shrink-0 items-center sm:h-14 phone-landscape:hidden justify-between gap-4 px-4 sm:px-6">
      <Link href="/" className="flex items-center gap-2.5">
        <svg viewBox="0 0 32 32" aria-hidden className="size-7 text-white">
          <path
            fill="currentColor"
            d="M21 8c4.5 0 7 2.5 7 7v2c0 4.5-2.5 7-7 7h-6c-2 0-3.5-1-4-2.5c-1 1-2.5 1.5-4 1.5c-1.5 0-3-1-3-3v-8c0-2 1.5-3 3-3c1.5 0 3 .5 4 1.5c.5-1.5 2-2.5 4-2.5h6z"
          />
        </svg>
        <span className="text-sm font-semibold tracking-tight">
          CombatPro <span className="font-normal text-muted-foreground">Stream</span>
        </span>
      </Link>
      <div className="flex items-center gap-2">{children}</div>
    </header>
  );
}
