import { describe, expect, it, vi } from "vitest";

import { inlayer } from "../../index.js";

// Runs before the imports, so the page has a transport when the web package loads.
const { posted, assign } = vi.hoisted(() => {
  const posted: string[] = [];
  const assign = vi.fn();
  const window = Object.assign(new EventTarget(), {
    __inlayerTransport: { postMessage: (text: string) => posted.push(text) },
    location: { assign },
  });
  Object.assign(globalThis, { window });
  return { posted, assign };
});

type Bridge = {
  native: { getUser(id: string): Promise<{ name: string }>; track(name: string): Promise<void> };
  web: { cartCount(): Promise<number>; refresh(): Promise<void> };
};

const fromHost = (message: object) =>
  window.dispatchEvent(new MessageEvent("__inlayer", { data: JSON.stringify(message) }));
const last = () => JSON.parse(posted.at(-1)!);
const tick = () => new Promise((resolve) => setTimeout(resolve));

describe("inside an app", () => {
  const refresh = vi.fn();
  const bridge = inlayer<Bridge>({ web: { cartCount: async () => 3, refresh } });

  it("is available and tells the host it's ready", () => {
    expect(bridge.available).toBe(true);
    expect(JSON.parse(posted[0]!)).toEqual({ v: 2, ready: true });
  });

  it("calls the app and gets the reply", async () => {
    const user = bridge.native.getUser("1");
    expect(last()).toEqual({ v: 2, id: "1", method: "getUser", args: ["1"] });
    fromHost({ v: 2, id: "1", ok: true, value: { name: "Ada" } });
    await expect(user).resolves.toEqual({ name: "Ada" });
  });

  it("sends $ calls as signals with the plain name and no id", () => {
    expect(bridge.native.$track("open")).toBeUndefined();
    expect(last()).toEqual({ v: 2, method: "track", args: ["open"] });
    bridge.native.$getUser("2");
    expect(last()).toEqual({ v: 2, method: "getUser", args: ["2"] });
  });

  it("answers the app's calls and runs its signals", async () => {
    fromHost({ v: 2, id: "h1", method: "cartCount", args: [] });
    await tick();
    expect(last()).toEqual({ v: 2, id: "h1", ok: true, value: 3 });
    fromHost({ v: 2, method: "refresh", args: [] });
    await tick();
    expect(refresh).toHaveBeenCalledOnce();
    expect(last()).toEqual({ v: 2, id: "h1", ok: true, value: 3 });
  });

  it("navigates when the app asks", async () => {
    fromHost({ v: 2, method: "inlayer:navigate", args: ["/items/9"] });
    await tick();
    expect(assign).toHaveBeenCalledWith("/items/9");
  });

  it("hands navigate to the page's own router when it passes one", async () => {
    const push = vi.fn();
    inlayer<Bridge>({ web: { cartCount: async () => 3, refresh }, navigate: push });
    assign.mockClear();
    fromHost({ v: 2, method: "inlayer:navigate", args: ["/cart"] });
    await tick();
    expect(push).toHaveBeenCalledWith("/cart");
    expect(assign).not.toHaveBeenCalled();
    inlayer<Bridge>({ web: { cartCount: async () => 3, refresh } });
  });

  it("ignores a navigate that would leave the origin", async () => {
    assign.mockClear();
    for (const path of ["//evil.example/x", "/\\evil.example", "https://evil.example", "items"])
      fromHost({ v: 2, method: "inlayer:navigate", args: [path] });
    await tick();
    expect(assign).not.toHaveBeenCalled();
  });

  it("logs a host on another protocol version once", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    fromHost({ v: 1, method: "refresh", args: [] });
    fromHost({ v: 1, method: "refresh", args: [] });
    await tick();
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0]![0]).toContain("the app speaks 1 and the page speaks 2");
    error.mockRestore();
  });
});
