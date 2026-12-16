"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import { Maximize, Minimize, Pause, Play, Volume1, Volume2, VolumeX } from "lucide-react";

import { cn } from "@/lib/utils";

// The slice of YouTube's IFrame Player API this component uses.
type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  mute(): void;
  unMute(): void;
  setVolume(volume: number): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getDuration(): number;
  destroy(): void;
};
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string;
      width: string;
      height: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

// Measured: the embedded player's own pause button stays up about 4 seconds
// after playback starts.
const REVEAL_AFTER_MS = 4500;
const ENDED = 0;
const PLAYING = 1;
const BUFFERING = 3;
const VOLUME_KEY = "cps:volume";

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  apiPromise ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT!);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.head.appendChild(script);
  });
  return apiPromise;
}

function savedVolume(): number {
  try {
    const n = Number(localStorage.getItem(VOLUME_KEY));
    return Number.isFinite(n) && n > 0 && n <= 100 ? n : 80;
  } catch {
    return 80;
  }
}

type FullscreenEl = HTMLElement & { webkitRequestFullscreen?: () => void };
type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

export function StreamPlayer({
  videoId,
  matchup,
}: {
  videoId: string;
  matchup?: { red: string; blue: string } | null;
}) {
  // Open the connection to the video provider while the page is still
  // loading, so the picture starts sooner.
  preconnect("https://www.youtube.com");

  const frameRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touch = useRef(false);
  const controlsWereShown = useRef(false);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  // True once the picture is safe to show (see REVEAL_AFTER_MS).
  const [revealed, setRevealed] = useState(false);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Browsers only allow autoplay with the sound off, so every viewer starts
  // muted and turns the sound on with one tap.
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(80);
  const [fullscreen, setFullscreen] = useState(false);
  // Phones without a real fullscreen mode (iPhone) get the player stretched
  // over the whole page instead.
  const [fillPage, setFillPage] = useState(false);
  const [controlsShown, setControlsShown] = useState(false);
  // Bumped by "Try again" to load the player afresh.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const startVolume = savedVolume();

    loadYouTubeApi().then((YT) => {
      if (cancelled || !mountRef.current) return;
      // YouTube swaps this element for its iframe, so give it a throwaway
      // child and keep React's own node intact.
      const target = document.createElement("div");
      mountRef.current.replaceChildren(target);

      playerRef.current = new YT.Player(target, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          playsinline: 1,
          iv_load_policy: 3,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            // Keep the keyboard and screen readers out of the embedded player.
            const iframe = mountRef.current?.querySelector("iframe");
            if (iframe) {
              iframe.title = "Live stream";
              iframe.tabIndex = -1;
              iframe.setAttribute("aria-hidden", "true");
            }
            playerRef.current?.setVolume(startVolume);
            playerRef.current?.playVideo();
            setVolume(startVolume);
            setReady(true);
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const isPlaying = e.data === PLAYING || e.data === BUFFERING;
            setPlaying(isPlaying);
            setEnded(e.data === ENDED);
            if (e.data === PLAYING) {
              setStarted(true);
              // The embedded player flashes its own pause button for a few
              // seconds whenever playback starts. Keep our cover up until
              // that has gone.
              revealTimer.current ??= setTimeout(() => setRevealed(true), REVEAL_AFTER_MS);
            } else if (!isPlaying) {
              if (revealTimer.current) clearTimeout(revealTimer.current);
              revealTimer.current = null;
              setRevealed(false);
            }
          },
          onError: (e) => {
            console.warn("[stream] YouTube player error", e.data);
            if (!cancelled) setFailed(true);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (revealTimer.current) clearTimeout(revealTimer.current);
      revealTimer.current = null;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [videoId, attempt]);

  const showControls = useCallback(() => {
    setControlsShown(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsShown(false), 3000);
  }, []);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  useEffect(() => {
    const onChange = () => {
      const doc = document as FullscreenDoc;
      setFullscreen(Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement));
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, []);

  const togglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (playing) {
      player.pauseVideo();
    } else {
      // Coming back from a pause on a live broadcast: jump to the live moment
      // instead of resuming minutes behind.
      const end = player.getDuration();
      if (started && end > 0) player.seekTo(end, true);
      player.playVideo();
    }
    showControls();
  }, [playing, started, showControls]);

  const applyVolume = useCallback((next: number) => {
    const player = playerRef.current;
    if (!player) return;
    const value = Math.max(0, Math.min(100, Math.round(next)));
    player.setVolume(value);
    if (value === 0) {
      player.mute();
    } else {
      player.unMute();
      try {
        localStorage.setItem(VOLUME_KEY, String(value));
      } catch {
        // private browsing — the volume just isn't remembered
      }
    }
    setVolume(value);
    setMuted(value === 0);
  }, []);

  const toggleMute = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (muted) {
      const value = volume > 0 ? volume : 80;
      player.unMute();
      player.setVolume(value);
      setVolume(value);
      setMuted(false);
    } else {
      player.mute();
      setMuted(true);
    }
    showControls();
  }, [muted, volume, showControls]);

  // With a mouse, clicking the picture pauses and plays. On a touch screen
  // that would pause the fight every time someone taps to find the controls,
  // so a tap only shows them (or hides them again); pausing is the button.
  const tapPicture = () => {
    if (!touch.current || !playing) return togglePlay();
    if (controlsWereShown.current) {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setControlsShown(false);
    }
  };

  const toggleFullscreen = useCallback(() => {
    const el = frameRef.current as FullscreenEl | null;
    const doc = document as FullscreenDoc;
    if (!el) return;

    if (doc.fullscreenElement ?? doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) void doc.exitFullscreen();
      else doc.webkitExitFullscreen?.();
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => setFillPage((v) => !v));
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    } else {
      setFillPage((v) => !v);
    }
    showControls();
  }, [showControls]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(el.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          break;
        case "m":
          toggleMute();
          break;
        case "f":
          toggleFullscreen();
          break;
        case "ArrowUp":
          e.preventDefault();
          applyVolume((muted ? 0 : volume) + 5);
          showControls();
          break;
        case "ArrowDown":
          e.preventDefault();
          applyVolume((muted ? 0 : volume) - 5);
          showControls();
          break;
        case "Escape":
          setFillPage(false);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, toggleMute, toggleFullscreen, applyVolume, showControls, muted, volume]);

  const isFull = fullscreen || fillPage;
  const barVisible = controlsShown || !playing;
  const shownVolume = muted ? 0 : volume;
  const VolumeIcon = shownVolume === 0 ? VolumeX : shownVolume < 50 ? Volume1 : Volume2;

  return (
    <div
      ref={frameRef}
      onPointerMove={showControls}
      onPointerDown={(e) => {
        touch.current = e.pointerType === "touch";
        controlsWereShown.current = controlsShown && playing;
        showControls();
      }}
      className={cn(
        "group relative w-full overflow-hidden bg-black select-none",
        isFull
          ? "fixed inset-0 z-50 h-dvh"
          : "aspect-video sm:rounded-xl sm:ring-1 sm:ring-white/10 phone-landscape:aspect-auto phone-landscape:h-dvh phone-landscape:rounded-none phone-landscape:ring-0",
        !barVisible && "cursor-none",
      )}
    >
      {/* The embedded player, with its buttons switched off. It is made much
          taller than the frame: the picture stays centred and exactly fills
          the frame, while the provider's title bar (top) and logo and links
          (bottom) land in the cropped-off parts. It never receives clicks. */}
      <div
        ref={mountRef}
        className={cn(
          "pointer-events-none absolute -top-[400px] -bottom-[400px] [&>iframe]:size-full",
          // The crop only works while the player is no wider than 16:9. When
          // the frame is the whole screen and wider than that (a phone held
          // sideways, an ultrawide monitor), keep the player 16:9 and centred.
          isFull
            ? "left-1/2 w-[min(100%,calc(100dvh*16/9))] -translate-x-1/2"
            : "inset-x-0 phone-landscape:inset-x-auto phone-landscape:left-1/2 phone-landscape:w-[min(100%,calc(100dvh*16/9))] phone-landscape:-translate-x-1/2",
        )}
      />

      {/* Catches every tap and right-click, so nothing reaches the player. */}
      <button
        type="button"
        aria-label={playing ? "Pause" : "Play"}
        onClick={tapPicture}
        onDoubleClick={toggleFullscreen}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 size-full cursor-[inherit] outline-none"
      />

      {/* Whenever the picture isn't moving, the provider would show its own
          screen (thumbnail, play button, suggested videos). Cover it. */}
      {!failed && !revealed ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black text-white">
          {ended ? (
            <p className="font-medium">The stream has ended.</p>
          ) : ready && !playing ? (
            <span className="flex size-16 items-center justify-center rounded-full bg-white/15">
              <Play className="size-7 translate-x-0.5" aria-hidden />
            </span>
          ) : (
            <p className="text-sm text-white/60">Connecting…</p>
          )}
        </div>
      ) : null}

      {failed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black px-6 text-center">
          <p className="font-medium text-white">The stream can&apos;t be played here.</p>
          <p className="text-sm text-white/60">It may not have started yet.</p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setReady(false);
              setStarted(false);
              setPlaying(false);
              setEnded(false);
              setRevealed(false);
              setMuted(true);
              setAttempt((n) => n + 1);
            }}
            className="mt-3 inline-flex h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-black outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/70"
          >
            Try again
          </button>
        </div>
      ) : null}

      {/* Who is fighting. Sits in the corner above the controls, shows for a
          few seconds when the picture appears or the bout changes, then
          fades; it comes back whenever the controls are showing. */}
      {matchup && revealed && !failed ? (
        <div
          key={`${matchup.red}|${matchup.blue}`}
          className={cn(
            "pointer-events-none absolute bottom-16 left-3 flex max-w-[calc(100%-1.5rem)] animate-[cps-show-then-hide_12s_ease_forwards] items-center gap-2 rounded-md bg-black/65 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm sm:left-4 sm:text-sm",
            barVisible && "opacity-100!",
          )}
        >
          <span className="size-2 shrink-0 rounded-full bg-red-500" />
          <span className="truncate">{matchup.red}</span>
          <span className="shrink-0 font-normal text-white/60">vs</span>
          <span className="size-2 shrink-0 rounded-full bg-blue-500" />
          <span className="truncate">{matchup.blue}</span>
        </div>
      ) : null}

      {ready && muted && !failed ? (
        <button
          type="button"
          onClick={toggleMute}
          className="absolute top-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black shadow-lg transition-transform hover:scale-105"
        >
          <VolumeX className="size-4" aria-hidden />
          <span className="pointer-fine:hidden">Tap for sound</span>
          <span className="hidden pointer-fine:inline">Click for sound</span>
        </button>
      ) : null}

      <div
        className={cn(
          "absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/85 to-transparent px-3 pt-10 pb-3 text-white transition-opacity duration-200 sm:px-4",
          barVisible ? "opacity-100" : "pointer-events-none opacity-0",
          // Nothing to control when the stream can't be played.
          failed && "hidden",
        )}
      >
        <ControlButton label={playing ? "Pause" : "Play"} onClick={togglePlay}>
          {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </ControlButton>

        <ControlButton label={muted ? "Turn sound on" : "Mute"} onClick={toggleMute}>
          <VolumeIcon className="size-5" />
        </ControlButton>

        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={shownVolume}
          aria-label="Volume"
          onChange={(e) => {
            applyVolume(Number(e.target.value));
            showControls();
          }}
          style={{
            background: `linear-gradient(to right, #fff ${shownVolume}%, rgb(255 255 255 / 0.35) ${shownVolume}%)`,
          }}
          className="h-1 w-16 cursor-pointer appearance-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:w-32 [&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
        />

        <span className="ml-3 flex items-center gap-1.5 text-xs font-semibold tracking-wide">
          <span className="size-1.5 rounded-full bg-red-500" />
          LIVE
        </span>

        <div className="flex-1" />

        <ControlButton
          label={isFull ? "Exit full screen" : "Full screen"}
          onClick={toggleFullscreen}
        >
          {isFull ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
        </ControlButton>
      </div>
    </div>
  );
}

function ControlButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-10 items-center justify-center rounded-full outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/70"
    >
      {children}
    </button>
  );
}
