import { describe, expectTypeOf, it } from "vitest";

import type { InlayerOptions } from "../../services/web-bridge.service.js";
import type { Caller, Handlers, InlayerContract } from "../contract.type.js";

// Checked by `check-types`; the runtime part only keeps Vitest happy.
type AppBridge = InlayerContract<{
  native: { getUser(id: string): Promise<{ name: string }>; track(event: string): Promise<void> };
  web: { cartCount(): Promise<number> };
}>;

describe("InlayerContract", () => {
  it("types callers from the contract, with a $ twin of every method", () => {
    expectTypeOf<Caller<AppBridge["native"]>["getUser"]>().toEqualTypeOf<
      (id: string) => Promise<{ name: string }>
    >();
    expectTypeOf<Caller<AppBridge["native"]>["$getUser"]>().toEqualTypeOf<(id: string) => void>();
    expectTypeOf<Caller<AppBridge["native"]>["$track"]>().toEqualTypeOf<(event: string) => void>();
    expectTypeOf<Caller<AppBridge["web"]>["$cartCount"]>().toEqualTypeOf<() => void>();
    // @ts-expect-error no twin for a method the contract doesn't have
    expectTypeOf<Caller<AppBridge["web"]>["$other"]>().not.toBeNever();
  });

  it("types handlers from the contract, with plain names only", () => {
    const handlers: Handlers<AppBridge["native"]> = {
      getUser: (id) => ({ name: id }),
      track: () => {},
    };
    expectTypeOf(handlers.getUser).returns.toEqualTypeOf<
      { name: string } | Promise<{ name: string }>
    >();

    // @ts-expect-error a handler is missing
    const missing: Handlers<AppBridge["native"]> = { getUser: () => ({ name: "" }) };
    const extra: Handlers<AppBridge["web"]> = {
      cartCount: () => 3,
      // @ts-expect-error handlers never implement the $ twin
      $cartCount: () => {},
    };
    // @ts-expect-error a handler that returns the wrong type
    const wrong: Handlers<AppBridge["web"]> = { cartCount: () => "3" };
    expectTypeOf([missing, extra, wrong]).not.toBeNever();
  });

  it("accepts methods that return a plain value, and callers still get a promise", () => {
    type Sync = InlayerContract<{
      native: { getUser(): string; track(): void };
      web: Record<string, never>;
    }>;
    expectTypeOf<Caller<Sync["native"]>["getUser"]>().toEqualTypeOf<() => Promise<string>>();
    expectTypeOf<Caller<Sync["native"]>["$track"]>().toEqualTypeOf<() => void>();
    const handlers: Handlers<Sync["native"]> = { getUser: async () => "Ada", track: () => {} };
    expectTypeOf(handlers).not.toBeNever();
  });

  it("rejects a $ method in the contract", () => {
    // @ts-expect-error $ methods aren't declared
    type BadSignal = InlayerContract<{
      native: { $track(): Promise<void> };
      web: Record<string, never>;
    }>;
    expectTypeOf<BadSignal>().not.toBeNever();
  });

  it("keys per-method timeouts by the app's methods", () => {
    const timeouts: InlayerOptions<AppBridge>["timeouts"] = {
      getUser: 0,
      // @ts-expect-error not a method of the app
      cartCount: 5,
    };
    expectTypeOf(timeouts).not.toBeNever();
  });
});
