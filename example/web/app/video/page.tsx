"use client";
import { useEffect, useRef, useState } from "react";

const events = ["loadedmetadata", "canplay", "seeking", "waiting", "stalled", "ended", "suspend"];

/** Plays and seeks a bundled clip, so each host's file serving is checked for media (Range). */
export default function VideoPage() {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState("idle");
  const [log, setLog] = useState<string[]>([]);
  const note = (text: string) => setLog((old) => [...old.slice(-9), text]);

  // Plain listeners for the events React has no prop for under that name.
  useEffect(() => {
    const el = video.current!;
    const listeners = events.map((name) => {
      const listener = () => note(name);
      el.addEventListener(name, listener);
      return () => el.removeEventListener(name, listener);
    });
    return () => listeners.forEach((off) => off());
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
        width={160}
        onTimeUpdate={() =>
          video.current!.currentTime > 0 && setState((s) => (s === "idle" ? "playing" : s))
        }
        onSeeked={() => {
          setState("seeked");
          note("seeked");
        }}
        onError={() => {
          setState("error");
          note(`error ${video.current?.error?.code}`);
        }}
      />
      <button onClick={() => video.current!.play().catch(() => setState("error"))}>
        Play video
      </button>
      <button
        onClick={() => {
          const el = video.current!;
          note(
            `seek from ${el.currentTime.toFixed(1)} ready ${el.readyState} seekable ${el.seekable.length}`,
          );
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
