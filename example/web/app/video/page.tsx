"use client";
import { useRef, useState } from "react";

/** Plays and seeks a bundled clip, so each host's file serving is checked for media (Range). */
export default function VideoPage() {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState("idle");

  return (
    <main>
      <h1>Video</h1>
      <video
        ref={video}
        src="/clip.mp4"
        muted
        playsInline
        width={160}
        onTimeUpdate={() =>
          video.current!.currentTime > 0 && state === "idle" && setState("playing")
        }
        onSeeked={() => setState("seeked")}
        onError={() => setState("error")}
      />
      <button onClick={() => video.current!.play().catch(() => setState("error"))}>
        Play video
      </button>
      <button
        onClick={() => {
          video.current!.currentTime = 3;
        }}
      >
        Seek video
      </button>
      <p>{`Video: ${state}`}</p>
    </main>
  );
}
