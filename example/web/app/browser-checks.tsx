"use client";
import { useState } from "react";

/** Browser features every host's web view has to handle, for the shared e2e flow. */
export function BrowserChecks() {
  const [confirmed, setConfirmed] = useState("");

  return (
    <section>
      <button onClick={() => setConfirmed(window.confirm("Continue?") ? "yes" : "no")}>
        Confirm
      </button>
      {confirmed && <p>{`Confirmed: ${confirmed}`}</p>}
      <button onClick={() => window.open("/items/7")}>Open item 7</button>
    </section>
  );
}
