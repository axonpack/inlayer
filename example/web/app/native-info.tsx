"use client";
import { useEffect, useState } from "react";

import { bridge } from "./bridge";
import { platformName } from "./platform";

export function NativeInfo() {
  const [platform, setPlatform] = useState("");
  const [answer, setAnswer] = useState("");

  useEffect(() => {
    platformName().then(setPlatform);
  }, []);

  const ask = async () =>
    setAnswer((await bridge.native.confirm("Do you like it?")) ? "yes" : "no");

  return (
    <section>
      {/* One text node per line: WebKit splits "a {b}" into two accessibility elements, and the e2e flows match whole lines. */}
      <p id="platform">{`Running on: ${platform}`}</p>
      {bridge.available && (
        <>
          <button id="ask" onClick={ask}>
            {answer ? `Ask native (answer: ${answer})` : "Ask native"}
          </button>
          <button id="track" onClick={() => bridge.native.$track("tapped")}>
            Track
          </button>
        </>
      )}
    </section>
  );
}
