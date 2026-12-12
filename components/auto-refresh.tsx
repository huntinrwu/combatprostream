"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Re-asks the server what is live, so the page switches on (or off) by itself
// when the stream starts or ends. Skips while the tab is in the background.
export function AutoRefresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);

  return null;
}
