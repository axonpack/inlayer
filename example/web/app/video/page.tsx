"use client";
import { useEffect, useRef, useState } from "react";

const events = [
  "loadedmetadata",
  "canplay",
  "seeking",
  "waiting",
  "stalled",
  "ended",
  "suspend",
  "play",
  "playing",
  "pause",
];

/** Plays and seeks a bundled clip, so each host's file serving is checked for media (Range). */
export default function VideoPage() {
  const video = useRef<HTMLVideoElement>(null);
  // Looping seeks by itself, so only a seek the button asked for counts.
  const seeking = useRef(false);
  const [state, setState] = useState("idle");
  const [log, setLog] = useState<string[]>([]);
  const note = (text: string) => setLog((old) => [...old.slice(-15), text]);

  // Plain listeners for the events React has no prop for under that name.
  useEffect(() => {
    const el = video.current!;
    const listeners = events.map((name) => {
      const listener = () => note(name);
      el.addEventListener(name, listener);
      return () => el.removeEventListener(name, listener);
    });
    // Whether a tap reaches the page at all, and where.
    const tap = (event: Event) => note(`${event.type} ${(event.target as HTMLElement).tagName}`);
    document.addEventListener("touchstart", tap, true);
    document.addEventListener("click", tap, true);
    return () => {
      listeners.forEach((off) => off());
      document.removeEventListener("touchstart", tap, true);
      document.removeEventListener("click", tap, true);
    };
  }, []);

  return (
    <main>
      <h1>Video</h1>
      <video
        ref={video}
        src="/clip.mp4"
        muted
        loop
        playsInline
        // The clip's own size, so the buttons beside it don't move when its metadata loads.
        width={160}
        height={120}
        onTimeUpdate={() =>
          video.current!.currentTime > 0 && setState((s) => (s === "idle" ? "playing" : s))
        }
        onSeeked={() => {
          note("seeked");
          if (seeking.current) setState("seeked");
        }}
        onError={() => {
          setState("error");
          note(`error ${video.current?.error?.code}`);
        }}
      />
      <button
        onClick={() =>
          video.current!.play().catch((error: Error) => {
            note(`play ${error.name}`);
            setState("error");
          })
        }
      >
        Play video
      </button>
      <button
        onClick={() => {
          const el = video.current!;
          note(
            `seek from ${el.currentTime.toFixed(1)} ready ${el.readyState} seekable ${el.seekable.length}`,
          );
          seeking.current = true;
          el.currentTime = 1;
        }}
      >
        Seek video
      </button>
      <p>{`Video: ${state}`}</p>
      <p id="video-debug">{log.join(" ")}</p>
    </main>
  );
}
