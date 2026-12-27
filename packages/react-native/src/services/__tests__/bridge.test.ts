import { describe, expect, it, vi } from "vitest";

import { createBridge, wire } from "../bridge.service";

type Bridge = {
  native: { getUser(id: string): Promise<string>; track(event: string): Promise<void> };
  web: { cartCount(): Promise<number>; showBanner(text: string): Promise<void> };
};

const origin = "inlayer://localhost";
const ready = JSON.stringify({ v: 2, ready: true });

function setup() {
  const track = vi.fn();
  const onWebError = vi.fn();
  const bridge = createBridge<Bridge>({
    native: { getUser: async (id) => `user ${id}`, track },
    onWebError,
  });
  const sent: unknown[] = [];
  const link = wire(bridge, origin, (text) => sent.push(JSON.parse(text)));
  return { bridge, link, sent, track, onWebError };
}

describe("the app's side of the bridge", () => {
  it("reports what the view did on its own to onWebError", () => {
    const { link, onWebError } = setup();
    link.report("The web view's renderer stopped; reloaded inlayer://localhost/");
    expect(onWebError).toHaveBeenCalledWith({
      message: "The web view's renderer stopped; reloaded inlayer://localhost/",
    });
  });

  it("answers the page's calls and runs its signals", async () => {
    const { link, sent, track, onWebError } = setup();
    await link.receive(
      JSON.stringify({ v: 2, id: "1", method: "getUser", args: ["7"] }),
      `${origin}/items/1`,
      true,
    );
    expect(sent).toEqual([{ v: 2, id: "1", ok: true, value: "user 7" }]);
    await link.receive(
      JSON.stringify({ v: 2, method: "track", args: ["open"] }),
      `${origin}/`,
      true,
    );
    expect(track).toHaveBeenCalledWith("open");
    await link.receive(
      JSON.stringify({ v: 2, method: "getUser", args: ["8"] }),
      `${origin}/`,
      true,
    );
    const report = { message: "boom", stack: "at x" };
    await link.receive(
      JSON.stringify({ v: 2, method: "inlayer:error", args: [report] }),
      `${origin}/`,
      true,
    );
    expect(onWebError).toHaveBeenCalledWith(report);
    expect(sent).toHaveLength(1);
  });

  it("holds calls for a view that comes back until its page is ready", async () => {
    const { bridge, link, sent } = setup();
    await link.receive(ready, `${origin}/`, true);
    const first = bridge.web.cartCount();
    expect(sent).toHaveLength(1);
    link.detach();
    await expect(first).rejects.toMatchObject({ code: "TIMEOUT", message: "The view was closed" });
    const again = wire(bridge, origin, (text) => sent.push(JSON.parse(text)));
    bridge.web.cartCount().catch(() => {});
    expect(sent).toHaveLength(1);
    await again.receive(ready, `${origin}/`, true);
    expect(sent).toHaveLength(2);
  });

  it("refuses calls from another origin", async () => {
    const { link, sent } = setup();
    await link.receive(
      JSON.stringify({ v: 2, id: "1", method: "getUser", args: ["7"] }),
      "https://example.com/",
      true,
    );
    expect(sent).toEqual([
      { v: 2, id: "1", ok: false, error: { code: "FORBIDDEN", message: expect.any(String) } },
    ]);
  });

  it("refuses calls, ready and replies from a frame inside the page", async () => {
    const { bridge, link, sent } = setup();
    await link.receive(
      JSON.stringify({ v: 2, id: "1", method: "getUser", args: ["7"] }),
      `${origin}/frame`,
      false,
    );
    expect(sent).toEqual([
      { v: 2, id: "1", ok: false, error: { code: "FORBIDDEN", message: expect.any(String) } },
    ]);
    const count = bridge.web.cartCount();
    await link.receive(ready, `${origin}/frame`, false);
    expect(sent).toHaveLength(1);
    await link.receive(ready, `${origin}/`, true);
    await link.receive(JSON.stringify({ v: 2, id: "1", ok: true, value: 99 }), `${origin}/`, false);
    await link.receive(JSON.stringify({ v: 2, id: "1", ok: true, value: 3 }), `${origin}/`, true);
    await expect(count).resolves.toBe(3);
  });

  it("holds calls to the page until it's ready, and again while a new page loads", async () => {
    const { bridge, link, sent } = setup();
    const count = bridge.web.cartCount();
    bridge.web.$showBanner("hi");
    link.navigate("/items/2");
    expect(sent).toEqual([]);
    await link.receive(ready, `${origin}/`, true);
    expect(sent).toEqual([
      { v: 2, id: "1", method: "cartCount", args: [] },
      { v: 2, method: "showBanner", args: ["hi"] },
      { v: 2, method: "inlayer:navigate", args: ["/items/2"] },
    ]);
    await link.receive(JSON.stringify({ v: 2, id: "1", ok: true, value: 3 }), `${origin}/`, true);
    await expect(count).resolves.toBe(3);

    link.reset();
    bridge.web.$showBanner("again");
    expect(sent).toHaveLength(3);
    await link.receive(ready, `${origin}/`, true);
    expect(sent).toHaveLength(4);
  });

  it("reports a page on another protocol version once per page load", async () => {
    const { link, onWebError } = setup();
    const old = JSON.stringify({ v: 1, ready: true });
    await link.receive(old, `${origin}/`, true);
    await link.receive(old, `${origin}/`, true);
    expect(onWebError).toHaveBeenCalledTimes(1);
    expect(onWebError).toHaveBeenCalledWith({
      message: expect.stringContaining("the page speaks 1 and the app speaks 2"),
    });
    link.reset();
    await link.receive(old, `${origin}/`, true);
    expect(onWebError).toHaveBeenCalledTimes(2);
  });
});
