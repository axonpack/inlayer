import { EVENT, NAVIGATE, PROTOCOL, TRANSPORT, WEB_ERROR } from "../consts/protocol.const.js";
import type { AnyContract, Caller, Handlers } from "../types/contract.type.js";
import { InlayerError } from "../utils/inlayer-error.util.js";
import { callerProxy } from "../utils/caller-proxy.util.js";
import { mismatchMessage } from "../utils/protocol-message.util.js";
import { createPeer } from "./peer.service.js";
import type { Peer } from "./peer.service.js";

type Transport = { postMessage(text: string): void };

const transport = (): Transport | undefined =>
  typeof window === "undefined"
    ? undefined
    : (window as unknown as Record<string, Transport | undefined>)[TRANSPORT];

export type InlayerOptions<C extends AnyContract> = {
  /** The methods the app can call on this page. */
  web: Handlers<C["web"]>;
  /** How long a call waits for the app before it fails with `TIMEOUT`. The first call to `inlayer` sets it. */
  timeoutMs?: number;
  /** Per-method timeouts in ms that override `timeoutMs`, such as `{ pickPhoto: 0 }`. `0` means no timeout. Set by the first call too. */
  timeouts?: { [K in keyof C["native"]]?: number };
};

export type WebBridge<C extends AnyContract> = {
  /** Calls into the app. */
  native: Caller<C["native"]>;
  /** True inside an inlayer host, false in a plain browser and during server rendering. */
  available: boolean;
};

let peer: Peer | undefined;

/** Outside an app every call fails at once with `UNAVAILABLE`, and `$` twins do nothing. */
const unavailable = callerProxy(
  () => Promise.reject(new InlayerError("UNAVAILABLE", "Not running inside an inlayer app")),
  () => {},
);

function navigate(path: unknown) {
  // A path on this origin only: `//host` and `/\host` would leave it.
  if (typeof path !== "string" || !/^\/(?![/\\])/.test(path)) return;
  const router = (window as unknown as { next?: { router?: { push(href: string): void } } }).next
    ?.router;
  if (router) router.push(path);
  else window.location.assign(path);
}

function install(host: Transport, options: InlayerOptions<AnyContract>): Peer {
  const created = createPeer({
    handlers: {},
    send: (text) => host.postMessage(text),
    timeoutMs: options.timeoutMs,
    timeouts: options.timeouts,
    // An older host can't read anything the page sends, so tell the developer here.
    onMismatch: (version) => console.error(mismatchMessage("app", version)),
  });
  window.addEventListener(EVENT, (event) => {
    const { data } = event as MessageEvent;
    if (typeof data === "string") created.receive(data).catch(() => {});
  });
  const report = (message: string, stack?: string) =>
    created.signal(WEB_ERROR, [{ message, stack }]);
  window.addEventListener("error", (event) => report(event.message, event.error?.stack));
  window.addEventListener("unhandledrejection", (event) =>
    report(String(event.reason?.message ?? event.reason), event.reason?.stack),
  );
  host.postMessage(JSON.stringify({ v: PROTOCOL, ready: true }));
  return created;
}

/**
 * Connects this page to the app. Call it once in code that every page loads (a root layout, for
 * example): the app holds its calls until then, and in-app navigation needs it. A later call
 * replaces the handlers.
 */
export function inlayer<C extends AnyContract>(options: InlayerOptions<C>): WebBridge<C> {
  const host = transport();
  if (!host) return { native: unavailable as unknown as Caller<C["native"]>, available: false };
  peer ??= install(host, options as InlayerOptions<AnyContract>);
  peer.setHandlers({
    ...(options.web as Record<string, (...args: any[]) => unknown>),
    [NAVIGATE]: navigate,
  });
  return { native: peer.caller as unknown as Caller<C["native"]>, available: true };
}
