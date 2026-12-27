import { describe, expect, it, vi } from "vitest";

import fixture from "../../../../../spec/fixtures/rpc.json" with { type: "json" };
import { WEB_ERROR } from "../../consts/protocol.const.js";
import { InlayerError } from "../../utils/inlayer-error.util.js";
import { createPeer } from "../peer.service.js";

type Reply = { ok: boolean; error?: { code: string; message?: string } } & Record<string, unknown>;

describe("receiving (spec/fixtures/rpc.json)", () => {
  it.each(fixture.cases)("$name", async (test) => {
    const sent: string[] = [];
    const calls: unknown[] = [];
    const webErrors: string[] = [];
    const reports: number[] = [];
    const peer = createPeer({
      origin: fixture.origin,
      onMismatch: (version) => reports.push(version),
      send: (text) => sent.push(text),
      handlers: {
        echo: (...args: unknown[]) => {
          calls.push(["echo", args]);
          return args[0];
        },
        fail: (...args: unknown[]) => {
          calls.push(["fail", args]);
          throw new Error("boom");
        },
        failWith: (...args: unknown[]) => {
          calls.push(["failWith", args]);
          throw new InlayerError(args[0] as string, "boom");
        },
        log: (...args: unknown[]) => {
          calls.push(["log", args]);
        },
        [WEB_ERROR]: (report: { message: string }) => {
          webErrors.push(report.message);
        },
      },
    });
    await peer.receive(test.message, test.from);

    const reply = sent[0] === undefined ? null : (JSON.parse(sent[0]) as Reply);
    const want = test.reply as Reply | null;
    // Error messages are compared only when the case gives one.
    if (reply?.error && want?.error?.message === undefined) delete reply.error.message;
    expect(reply).toEqual(want);
    expect(sent.length).toBeLessThanOrEqual(1);
    expect(calls).toEqual(test.calls);
    expect(webErrors).toEqual("webErrors" in test ? test.webErrors : []);
    expect(reports).toHaveLength((test as { report?: number }).report ?? 0);
  });
});

describe("calling", () => {
  const pair = () => {
    const sent: string[] = [];
    const peer = createPeer({ handlers: {}, send: (text) => sent.push(text), timeoutMs: 50 });
    return { peer, sent, last: () => JSON.parse(sent.at(-1)!) };
  };

  it("resolves with the value from the reply", async () => {
    const { peer, last } = pair();
    const result = (peer.caller as any).getUser("1");
    expect(last()).toEqual({ v: 2, id: "1", method: "getUser", args: ["1"] });
    await peer.receive(JSON.stringify({ v: 2, id: "1", ok: true, value: { name: "Ada" } }));
    await expect(result).resolves.toEqual({ name: "Ada" });
  });

  it("rejects with the error code from the reply", async () => {
    const { peer, last } = pair();
    const result = (peer.caller as any).getUser("1");
    await peer.receive(
      JSON.stringify({
        v: 2,
        id: last().id,
        ok: false,
        error: { code: "FORBIDDEN", message: "no" },
      }),
    );
    await expect(result).rejects.toMatchObject({ code: "FORBIDDEN", message: "no" });
  });

  it("times out", async () => {
    await expect((pair().peer.caller as any).slow()).rejects.toMatchObject({ code: "TIMEOUT" });
  });

  it("uses the default timeout for a method whose timeouts entry is undefined or inherited", async () => {
    const peer = createPeer({
      handlers: {},
      send: () => {},
      timeoutMs: 50,
      timeouts: { slow: undefined },
    });
    await expect(peer.call("slow", [])).rejects.toMatchObject({ code: "TIMEOUT" });
    await expect(peer.call("toString", [])).rejects.toMatchObject({ code: "TIMEOUT" });
  });

  it("sends the $ twin of any method as a signal: the plain name, no id, and nothing back", () => {
    const { peer, last } = pair();
    expect((peer.caller as any).$getUser("1")).toBeUndefined();
    expect(last()).toEqual({ v: 2, method: "getUser", args: ["1"] });
  });

  it("holds the host's messages until the page is ready, and again after a new page starts", async () => {
    const send = vi.fn();
    const host = createPeer({ handlers: {}, send, waitForReady: true });
    host.signal("a", []);
    host.signal("b", []);
    expect(send).not.toHaveBeenCalled();
    await host.receive(JSON.stringify({ v: 2, ready: true }));
    expect(send.mock.calls.map(([text]) => JSON.parse(text).method)).toEqual(["a", "b"]);
    host.reset();
    host.signal("c", []);
    expect(send).toHaveBeenCalledTimes(2);
    await host.receive(JSON.stringify({ v: 2, ready: true }));
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("tells the host when a page loaded and sent no ready within 10 seconds", async () => {
    vi.useFakeTimers();
    const onNoReady = vi.fn();
    const host = createPeer({ handlers: {}, send: () => {}, waitForReady: true, onNoReady });
    host.reset();
    vi.advanceTimersByTime(9_999);
    expect(onNoReady).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onNoReady).toHaveBeenCalledOnce();
    host.reset();
    await host.receive(JSON.stringify({ v: 2, ready: true }));
    vi.advanceTimersByTime(10_000);
    expect(onNoReady).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it("stops the no-ready hint when the view goes away", () => {
    vi.useFakeTimers();
    const onNoReady = vi.fn();
    const host = createPeer({ handlers: {}, send: () => {}, waitForReady: true, onNoReady });
    host.reset();
    host.detach();
    vi.advanceTimersByTime(10_000);
    expect(onNoReady).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
