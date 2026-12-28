import { DEFAULT_TIMEOUT_MS, PROTOCOL } from "../consts/protocol.const.js";
import type { ErrorCode, Message, Sender } from "../types/message.type.js";
import { callerProxy } from "../utils/caller-proxy.util.js";
import { InlayerError } from "../utils/inlayer-error.util.js";

type Fn = (...args: any[]) => unknown;

export type PeerOptions = {
  /** Methods the other side may call, including the reserved ones this side answers. */
  handlers: Record<string, Fn>;
  /** Hands a message's text to the transport. */
  send: (text: string) => void;
  timeoutMs?: number;
  /** Per-method timeouts in ms that override `timeoutMs`. `0` means no timeout. */
  timeouts?: Record<string, number | undefined>;
  /** Host only: hold outgoing messages until the page sends `ready`. */
  waitForReady?: boolean;
  /** Host only: the app origin. Calls from another origin or a frame inside the page are refused. */
  origin?: string;
  /** Host only: called when a document sent no `ready` within 10 seconds of loading (after `reset`). */
  onNoReady?: () => void;
  /** Called with the other side's protocol version the first time it differs from ours, and again after `reset`. */
  onMismatch?: (version: number) => void;
};

export type Peer = ReturnType<typeof createPeer>;

/**
 * One side of the bridge (`spec/RPC.md`). Both the page and every JavaScript host use it: it
 * answers calls and signals with `handlers`, makes calls and signals of its own, and matches replies.
 */
export function createPeer(options: PeerOptions) {
  const { send, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  let handlers = options.handlers;
  let queue: string[] | null = options.waitForReady ? [] : null;
  let lastId = 0;
  let reported = false;
  let noReady: ReturnType<typeof setTimeout> | undefined;
  const pending = new Map<
    string,
    { resolve: (value: unknown) => void; reject: (error: unknown) => void; sent: boolean }
  >();

  /** Sends the message, or holds it until `ready`. Returns whether it went out. */
  const post = (message: Message) => {
    const text = JSON.stringify(message);
    if (queue) queue.push(text);
    else send(text);
    return !queue;
  };

  const call = (method: string, args: unknown[]) =>
    new Promise<unknown>((resolve, reject) => {
      const id = String(++lastId);
      // Own keys only (a method named `toString` gets the default), and `undefined` means the default too.
      const own = options.timeouts && Object.hasOwn(options.timeouts, method);
      const ms = (own ? options.timeouts![method] : undefined) ?? timeoutMs;
      const timer =
        ms > 0
          ? setTimeout(() => {
              pending.delete(id);
              reject(new InlayerError("TIMEOUT", `${method} got no answer in ${ms} ms`));
            }, ms)
          : undefined;
      const settle = (fn: (value: unknown) => void) => (value: unknown) => {
        clearTimeout(timer);
        pending.delete(id);
        fn(value);
      };
      const entry = { resolve: settle(resolve), reject: settle(reject), sent: false };
      pending.set(id, entry);
      entry.sent = post({ v: PROTOCOL, id, method, args });
    });

  /** Sends `method` as a signal: no id, no answer. */
  const signal = (method: string, args: unknown[]) => post({ v: PROTOCOL, method, args });

  async function receive(text: string, from?: Sender): Promise<void> {
    let message: Message;
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }
    if (typeof message !== "object" || message === null || Array.isArray(message)) return;
    if (typeof message.v !== "number") return;
    const allowed =
      options.origin === undefined || !from || (from.mainFrame && from.origin === options.origin);
    if (message.v !== PROTOCOL && allowed && !reported) {
      reported = true;
      options.onMismatch?.(message.v);
    }
    // Read whatever their version, so a call to an older or newer peer comes back as VERSION. A
    // frame or another origin can't open the queue or answer the host's calls.
    if (message.ready === true) return allowed ? flush() : undefined;
    if (typeof message.ok === "boolean") return allowed ? settle(message) : undefined;

    const { id, method, args = [] } = message;
    if (typeof method !== "string" || !Array.isArray(args)) return;
    // A message without an id is a signal, and never gets an answer.
    const answers = typeof id === "string";
    const reply = (result: Omit<Message, "v" | "id">) => {
      if (answers) send(JSON.stringify({ v: PROTOCOL, id, ...result }));
    };
    const fail = (code: string, text: string) =>
      reply({ ok: false, error: { code, message: text } });

    if (message.v !== PROTOCOL) return fail("VERSION", `Protocol ${message.v} isn't supported`);
    if (!allowed) {
      return fail("FORBIDDEN", `${method} isn't allowed from ${from?.origin}`);
    }
    // Own keys only, so `toString` and `__proto__` don't count as methods.
    if (!Object.hasOwn(handlers, method)) return fail("UNKNOWN_METHOD", `No handler for ${method}`);
    try {
      const value = await handlers[method]!(...args);
      reply(value === undefined ? { ok: true } : { ok: true, value });
    } catch (error) {
      const code = (error as { code?: unknown } | null)?.code;
      fail(
        isAppCode(code) ? code : "HANDLER_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  function settle({ id, ok, value, error }: Message) {
    const call = id === undefined ? undefined : pending.get(id);
    if (!call) return;
    if (ok) call.resolve(value);
    else
      call.reject(
        new InlayerError(error?.code ?? "HANDLER_FAILED", error?.message ?? "Call failed"),
      );
  }

  function flush() {
    clearTimeout(noReady);
    if (!queue) return;
    const held = queue;
    queue = null;
    held.forEach(send);
    for (const call of pending.values()) call.sent = true;
  }

  return {
    caller: callerProxy(call, signal),
    call,
    signal,
    receive,
    setHandlers: (next: Record<string, Fn>) => {
      handlers = next;
    },
    /**
     * Host only: a new document started loading, so hold messages until it sends `ready`. Calls
     * already sent to the old document fail at once with `TIMEOUT`; queued ones go to the new one.
     */
    reset: () => {
      if (!close("The page reloaded")) return;
      if (options.onNoReady) noReady = setTimeout(options.onNoReady, NO_READY_MS);
    },
    /**
     * Host only: the view went away. Calls already sent fail at once with `TIMEOUT`; queued calls
     * and signals wait for the next view's page.
     */
    detach: () => {
      close("The view was closed");
    },
  };

  /** Holds messages until the next `ready` and fails the calls already sent. False on the page. */
  function close(reason: string) {
    if (!options.waitForReady) return false;
    queue ??= [];
    reported = false;
    clearTimeout(noReady);
    for (const call of pending.values())
      if (call.sent) call.reject(new InlayerError("TIMEOUT", reason));
    return true;
  }
}

const RESERVED = new Set<unknown>([
  "UNKNOWN_METHOD",
  "FORBIDDEN",
  "HANDLER_FAILED",
  "VERSION",
  "TIMEOUT",
  "UNAVAILABLE",
] satisfies ErrorCode[]);

/** A handler's own error code passes through when it's uppercase and not reserved (`spec/RPC.md`, "Errors"). */
const isAppCode = (code: unknown): code is string =>
  typeof code === "string" && /^[A-Z][A-Z0-9_]*$/.test(code) && !RESERVED.has(code);

const NO_READY_MS = 10_000;
