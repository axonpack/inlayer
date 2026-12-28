# @inlayer/web reference

Everything the package exports. The [README](README.md) is the guide, and `spec/RPC.md` in the repo
describes the protocol.

## Entry points

| Import              | What it holds                                       |
| ------------------- | --------------------------------------------------- |
| `@inlayer/web`      | The page's side of the bridge                       |
| `@inlayer/web/next` | `withInlayer` and `placeholderParams` for Next.js   |
| `@inlayer/web/vite` | The Vite plugin                                     |
| `@inlayer/web/host` | Internal: shared code for host packages (see below) |
| `inlayer` (the CLI) | `inlayer build`                                     |

## `@inlayer/web`

### `inlayer(options)`

```ts
function inlayer<C extends AnyContract>(options: InlayerOptions<C>): WebBridge<C>;
```

Connects the page to the app. Call it once in code every page loads. The first call sets the
timeouts; a later call replaces the handlers. Outside an app (a plain browser, or the static export
on the server) it returns `available: false`, every call rejects at once with `UNAVAILABLE`, and `$`
calls do nothing.

### `InlayerOptions<C>`

| Option      | Type                          | What it does                                                                               |
| ----------- | ----------------------------- | ------------------------------------------------------------------------------------------ |
| `web`       | the contract's `web` handlers | The methods the app can call on the page. A missing or extra one is a type error.          |
| `timeoutMs` | `number`                      | How long a call to the app waits before `TIMEOUT`. Default 30000.                          |
| `timeouts`  | `{ [method]?: number }`       | Per-method timeouts in ms, keyed by the contract's `native` methods. `0` means no timeout. |
| `navigate`  | `(path: string) => void`      | Moves the page when the app navigates, for a router other than Next's. See below.          |

When the app calls `navigate(path)` (or changes the view's path), the page uses `navigate` if a call
to `inlayer` passed one, then Next's router, then `location.assign(path)`, which reloads the page. A
path that doesn't start with a single `/` is ignored. The latest call to `inlayer` decides.

### `WebBridge<C>`

| Member      | Type                  | What it does                                                                        |
| ----------- | --------------------- | ----------------------------------------------------------------------------------- |
| `native`    | `Caller<C["native"]>` | Calls into the app. Each method returns a promise, and its `$` twin returns `void`. |
| `available` | `boolean`             | True inside an inlayer host, false in a plain browser and during server rendering.  |

### `InlayerContract<T>`

Declares the methods each side implements: `native` runs in the app and `web` in the page. Return
types are what callers get, wrapped in a promise. A key that starts with `$` is a type error.

### `Handlers<S>` and `Caller<S>`

`Handlers<S>` is the functions one side implements: each returns the declared value or a promise of
it. `Caller<S>` is what the other side calls: each method returns a promise, and every method has a
`$` twin that sends without waiting, returns `void`, gets no reply and never times out.

### `InlayerError`

```ts
class InlayerError extends Error {
  constructor(code: ErrorCode | (string & {}), message: string);
  readonly code: ErrorCode | (string & {});
}
```

What a failed call rejects with. Throw one from a handler to send its code to the caller. A thrown
error whose `code` is uppercase (`^[A-Z][A-Z0-9_]*$`) and isn't one of the reserved codes below
reaches the caller with that code. Any other thrown error becomes `HANDLER_FAILED`.

### `ErrorCode`

| Code             | When                                                               |
| ---------------- | ------------------------------------------------------------------ |
| `UNKNOWN_METHOD` | The other side has no handler for the method                       |
| `FORBIDDEN`      | The app refused the call: another origin or a frame in the page    |
| `HANDLER_FAILED` | The handler threw. `message` is its error message                  |
| `VERSION`        | The two sides speak different protocol versions                    |
| `TIMEOUT`        | No answer in time, or the page reloaded after the app got the call |
| `UNAVAILABLE`    | The page isn't running inside an app                               |

### Console output

| Output                                  | When                                                        |
| --------------------------------------- | ----------------------------------------------------------- |
| `console.error("Protocol mismatch: …")` | Once per load, when the app speaks another protocol version |

## `@inlayer/web/next`

| Export                       | What it does                                                                                                                                                                              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `withInlayer(config)`        | In an inlayer build: static export, unoptimized images, `.inlayer.*` extensions for webpack and Turbopack, its own webpack cache name. Other builds get `config` unchanged.               |
| `placeholderParams(segment)` | A `generateStaticParams` for a dynamic segment: one placeholder page in an inlayer build, no params elsewhere. Pass `"id"`, `"...slug"` for `[...slug]` or `"[...opt]"` for `[[...opt]]`. |

## `@inlayer/web/vite`

`inlayer()` is a Vite plugin. In an inlayer build it puts the `.inlayer.*` extensions first in
`resolve.extensions` and builds from `x.inlayer.html` when it sits next to `x.html`. Other builds are
left alone.

## CLI

```
inlayer build <next|spa|static> [--out <dir>] [--csp <policy>] [--contract <file>] [--fallback <file>] [--skip-build]
```

| Option         | Default                     | What it does                                                                                                                             |
| -------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `next`         |                             | Runs `next build` with `INLAYER=1`, then builds the route table from `.next/routes-manifest.json`                                        |
| `spa`          |                             | Runs `npm run build` with `INLAYER=1`; unknown paths get `index.html`                                                                    |
| `static`       |                             | Runs `npm run build` with `INLAYER=1` when `package.json` has a `build` script; unknown paths get `404.html`                             |
| `--out`        | `out` for next, else `dist` | The export folder                                                                                                                        |
| `--csp`        | the policy in the README    | The Content Security Policy sent with every HTML page                                                                                    |
| `--contract`   |                             | Writes `_inlayer/contract.json` with the method names from this file                                                                     |
| `--fallback`   |                             | `spa` and `static` only: the page that serves a path nothing else matches, such as `/200.html`. Exit 1 when the file isn't in the export |
| `--skip-build` |                             | Uses the export already on disk                                                                                                          |

`spa` and `static` also add a route for each page exported under a `__inlayer__` folder or file name
(`items/__inlayer__/index.html`, `items/__inlayer__.html`). It serves every value of that segment,
with the value swapped in for `__inlayer__` when the page has only one.

Output lines:

| Line                                                  | When                        |
| ----------------------------------------------------- | --------------------------- |
| `Wrote _inlayer/routes.json with <n> dynamic routes.` | The route table was written |
| `Wrote _inlayer/contract.json.`                       | `--contract` was given      |

Exit codes and errors:

| Exit code | When                                                                                                                                                                                                                                                                               |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0         | Done                                                                                                                                                                                                                                                                               |
| 1         | The export has no `index.html` (`No index.html in <dir>. Build the web app first, or pass --out.`); for `next`, `.next/routes-manifest.json` is missing; a dynamic page wasn't exported (`These dynamic pages weren't exported: …`); or the app's build failed (its own exit code) |
| 2         | Bad usage: the usage line is printed                                                                                                                                                                                                                                               |

## `@inlayer/web/host` (internal)

For host packages such as `@inlayer/react-native`, which must be on the same version. App code
doesn't import it, and it can change in any release.

| Export                                                    | What it is                      |
| --------------------------------------------------------- | ------------------------------- |
| `createPeer`, `Peer`, `PeerOptions`                       | One side of the bridge protocol |
| `mismatchMessage`, `NO_READY_MESSAGE`                     | The texts hosts report          |
| `EVENT`, `NAVIGATE`, `PROTOCOL`, `TRANSPORT`, `WEB_ERROR` | Protocol names and the version  |
| `InlayerError`, `ErrorCode`, `Sender`                     | Error class and types           |
| `AnyContract`, `Caller`, `Handlers`, `InlayerContract`    | Contract types                  |
