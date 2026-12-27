import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import fixture from "../../../../../spec/fixtures/rpc-caller.json" with { type: "json" };
import { createPeer } from "../peer.service.js";

type Step = {
  call?: string;
  signal?: string;
  args?: unknown[];
  receive?: string;
  reply?: number;
  message?: Record<string, unknown>;
  advance?: number;
  load?: boolean;
  detach?: boolean;
};
type Case = {
  name: string;
  host?: boolean;
  steps: Step[];
  sent: unknown[];
  settled: unknown[];
  report?: number;
};

const cases = fixture.cases as Case[];

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// The page and every JavaScript host (React Native included) use the same peer.
describe.each([
  ["page", cases.filter((test) => !test.host), false],
  ["host", cases, true],
] as const)("calling as the %s (spec/fixtures/rpc-caller.json)", (_, list, host) => {
  it.each(list)("$name", async (test) => {
    const sent: Record<string, unknown>[] = [];
    const ids: string[] = [];
    const reports: number[] = [];
    const peer = createPeer({
      onMismatch: (version) => reports.push(version),
      handlers: {},
      timeoutMs: fixture.timeoutMs,
      timeouts: fixture.timeouts,
      waitForReady: host,
      origin: host ? fixture.origin : undefined,
      send: (text) => {
        const message = JSON.parse(text);
        if (typeof message.id === "string" && !ids.includes(message.id)) ids.push(message.id);
        sent.push(message);
      },
    });
    const from = { origin: fixture.origin, mainFrame: true };
    const settled: unknown[] = [];

    for (const step of test.steps) {
      if (step.call !== undefined) {
        const index = settled.push(null) - 1;
        peer.call(step.call, step.args!).then(
          (value) => (settled[index] = { value: value ?? null }),
          (error) => (settled[index] = { code: error.code }),
        );
      } else if (step.signal !== undefined) peer.signal(step.signal, step.args!);
      else if (step.receive !== undefined) await peer.receive(step.receive, from);
      else if (step.reply !== undefined)
        await peer.receive(JSON.stringify({ ...step.message, id: ids[step.reply] }), from);
      else if (step.advance !== undefined) await vi.advanceTimersByTimeAsync(step.advance);
      else if (step.load) peer.reset();
      else if (step.detach) peer.detach();
      await vi.advanceTimersByTimeAsync(0);
    }

    const withMarkers = sent.map((message) =>
      typeof message.id === "string" ? { ...message, id: `#${ids.indexOf(message.id)}` } : message,
    );
    expect(withMarkers).toEqual(test.sent);
    expect(settled).toEqual(test.settled);
    expect(reports).toHaveLength(test.report ?? 0);
  });
});
