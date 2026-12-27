type Fn = (...args: any[]) => any;
type Side = Record<string, Fn>;

/** No name starts with `$`: every method already has a `$` twin on the caller's side. */
type CheckedSide<S> = {
  [K in keyof S]: K extends `$${string}`
    ? "Don't declare $ methods: every method already has a $ twin that doesn't wait"
    : S[K];
};

/**
 * The methods each side implements: `native` runs in the app, `web` in the page. A method returns
 * its value or a promise of it; callers always get a promise. The caller also gets a `$` twin of
 * each one (`$track`) that sends without waiting and returns `void`.
 *
 * ```ts
 * export type AppBridge = InlayerContract<{
 *   native: { getUser(id: string): User; track(event: string): void };
 *   web: { cartCount(): number; refresh(): void };
 * }>;
 * ```
 */
export type InlayerContract<
  T extends { native: CheckedSide<T["native"]>; web: CheckedSide<T["web"]> },
> = T;

type AnyContract = { native: Side; web: Side };

/** The functions one side implements. A missing method is a type error, and so is an extra one. */
export type Handlers<S extends Side> = {
  [K in keyof S]: (
    ...args: Parameters<S[K]>
  ) => Awaited<ReturnType<S[K]>> | Promise<Awaited<ReturnType<S[K]>>>;
};

/** Calls into the other side: each method returns a promise, and its `$` twin returns nothing. */
export type Caller<S extends Side> = {
  readonly [K in keyof S]: (...args: Parameters<S[K]>) => Promise<Awaited<ReturnType<S[K]>>>;
} & {
  readonly [K in keyof S & string as `$${K}`]: (...args: Parameters<S[K]>) => void;
};

export type NativeSide<C extends AnyContract> = C["native"];
export type WebSide<C extends AnyContract> = C["web"];
export type { AnyContract };
