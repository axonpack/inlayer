/** Calls the other side: `name(...)` calls and returns a promise, `$name(...)` sends a signal. */
export function callerProxy(
  call: (method: string, args: unknown[]) => Promise<unknown>,
  signal: (method: string, args: unknown[]) => void,
) {
  return new Proxy({} as Record<string, (...args: unknown[]) => unknown>, {
    get: (_, method) => {
      if (typeof method !== "string" || method === "then") return undefined;
      return method.startsWith("$")
        ? (...args: unknown[]) => {
            signal(method.slice(1), args);
          }
        : (...args: unknown[]) => call(method, args);
    },
  });
}
