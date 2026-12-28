# @inlayer/web

The web side of inlayer. Your web app imports it to call the native app it runs in, to answer the
app's calls, and to build a static export the app can bundle. The same code runs in a plain browser,
where the bridge reports that it isn't available.

Docs: [axonpack.dev/docs/inlayer/web](https://axonpack.dev/docs/inlayer/web/)

Every export, option, CLI flag and error code: [REFERENCE.md](REFERENCE.md). `@inlayer/web/host` is internal, for host packages on the same version.

It has no dependencies. The native side is a host package such as `@inlayer/react-native`.

## Install

```sh
npm install @inlayer/web
```

## Define the contract

One type lists the methods each side implements. Keep it in `bridge.ts` with the page's side of the
bridge (below). The native app imports the type from the same file with `import type`, and
`inlayer build --contract bridge.ts` reads it from there.

```ts
// bridge.ts
import { inlayer } from "@inlayer/web";
import type { InlayerContract } from "@inlayer/web";

export type AppBridge = InlayerContract<{
  native: {
    getUser(id: string): { name: string };
    track(event: string): void;
  };
  web: {
    cartCount(): number;
    showBanner(text: string): void;
  };
}>;
```

`native` runs in the app and `web` runs in the page. Declare what each method returns; a handler may
return it directly or as a promise, and callers always get a promise. You never declare a `$` method,
because the caller gets a `$` twin of every method. `bridge.native.getUser("42")` waits for the answer, and `bridge.native.$getUser("42")`
sends the same call without waiting. A `$` call returns `void`, gets no reply (not even an error) and
never times out. A contract key that starts with `$` is a type error.

## Connect the page

In the same `bridge.ts`, call `inlayer` with the page's handlers and export the result:

```ts
// bridge.ts, below the contract
export const bridge = inlayer<AppBridge>({
  web: {
    cartCount: async () => cart.length,
    showBanner: (text) => showBanner(text),
  },
});
```

Other files call the app through it:

```ts
import { bridge } from "./bridge";

const user = await bridge.native.getUser("42");
bridge.native.$track("opened");
```

Every page has to load `bridge.ts`, because the app holds its calls to the page until `inlayer` runs,
and in-app navigation needs it. A debug build of the app logs `inlayer: the page loaded 10 seconds
ago and never called inlayer() …` when a page doesn't. In a Next.js App Router app the root layout is a server component,
so import the bridge from a small client component and render that in the layout:

```tsx
// app/inlayer-bridge.tsx
"use client";
import "../bridge";

export function InlayerBridge() {
  return null;
}
```

```tsx
// app/layout.tsx
import { InlayerBridge } from "./inlayer-bridge";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <InlayerBridge />
        {children}
      </body>
    </html>
  );
}
```

Calls to the app wait 30 seconds before they fail with `TIMEOUT`. `timeoutMs` changes that for every
call, and `timeouts` changes it per method, keyed by the contract's `native` methods:
`inlayer<AppBridge>({ web, timeouts: { pickPhoto: 0 } })`. `0` means no limit. The first call to
`inlayer` sets both.

When the app moves the page (`navigate(path)`, or a new `path` on the view), Next's router handles
it. Other apps pass their own router so the page doesn't reload:
`inlayer({ web, navigate: (path) => router.push(path) })`, with React Router's or Vue Router's `push`.

During the static export `inlayer` runs on the server too, where it returns a bridge that isn't
available, so nothing breaks.

A missing or extra handler in `web` is a type error. Calls reject with an `InlayerError` whose `code`
is one of:

| Code             | When                                                                         |
| ---------------- | ---------------------------------------------------------------------------- |
| `UNKNOWN_METHOD` | The other side has no handler for the method                                 |
| `FORBIDDEN`      | The app refused the call: it came from another origin or a frame in the page |
| `HANDLER_FAILED` | The handler threw. `message` is its error message                            |
| `VERSION`        | The two sides speak different protocol versions                              |
| `TIMEOUT`        | No answer in time (`timeoutMs`, or the method's entry in `timeouts`)         |
| `UNAVAILABLE`    | The page isn't running inside an app                                         |

A handler can also fail with its own code. When it throws an error with an uppercase `code` that isn't
in the table, such as `throw new InlayerError("OUT_OF_STOCK", "Sold out")`, the caller gets that
`code` and message. Any other code, a lowercase one or one from the table, arrives as
`HANDLER_FAILED`. The same holds for the app's handlers in every host.

In a plain browser, `bridge.available` is `false`, calls reject at once with
`UNAVAILABLE`, and `$` calls do nothing.

Use the same inlayer version for `@inlayer/web` and the app's inlayer package. When the app speaks
another protocol version, the page logs `Protocol mismatch: …` with `console.error` once per load,
and its calls to the app fail with `VERSION`.

## Build for the app

An inlayer build is any build with `INLAYER=1` in the environment. `inlayer build` sets it for you.

### Next.js

```ts
// next.config.ts
import type { NextConfig } from "next";
import { withInlayer } from "@inlayer/web/next";

const nextConfig: NextConfig = {};

export default withInlayer(nextConfig);
```

In an inlayer build, `withInlayer` switches to a static export with unoptimized images and adds the
`.inlayer.*` extensions for webpack and Turbopack. It also gives webpack's build cache its own
name, so a browser build and an inlayer build in the same folder never reuse each other's modules.
Every other build gets your config unchanged.

Each App Router page with a dynamic segment exports one placeholder page, which the app serves for
every value:

```ts
// app/items/[id]/page.tsx
import { placeholderParams } from "@inlayer/web/next";

export const generateStaticParams = placeholderParams("id"); // "...slug" for [...slug], "[...opt]" for [[...opt]]
```

Then build:

```sh
npx inlayer build next --contract bridge.ts
```

### Vite

```js
// vite.config.js
import { inlayer } from "@inlayer/web/vite";

export default { plugins: [inlayer()] };
```

```sh
npx inlayer build spa --contract src/bridge.ts
```

### Dynamic pages in a static build

Without a route manifest, `spa` and `static` look for pages exported under a `__inlayer__` folder or
file name, such as `items/__inlayer__/index.html` or `items/__inlayer__.html`. That page serves
every value of the segment (`/items/123`, `/items/abc`), and the app writes the value into the HTML
wherever the page shows `__inlayer__`. Have your framework export the page once with `__inlayer__` as
its parameter.

### Static sites

```sh
npx inlayer build static --skip-build --out site
```

### Frameworks

Each framework below has a small example in [`example/frameworks`](../../example/frameworks) with
`/`, `/about`, a dynamic `/items/:id` and a 404. CI builds every example and checks its route table
with the same resolver the apps use.

| Framework                                                      | Build                                                                  | Setup                                                                                                                                                                                                                       |
| -------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preact (Vite)                                                  | `inlayer build spa`                                                    | The Vite plugin. With `preact-iso`, pass `navigate` (push the path, then fire `popstate`) so the app's `navigate` doesn't reload                                                                                            |
| React (Vite)                                                   | `inlayer build spa`                                                    | The Vite plugin. With React Router's data router, pass `navigate: (path) => router.navigate(path)`                                                                                                                          |
| React Router 7, SPA mode (`ssr: false`)                        | `inlayer build spa --out build/client`                                 | Add `@react-router/node`. Call `inlayer()` in an effect in the root route with `navigate: useNavigate()`                                                                                                                    |
| React Router 7, framework mode with `prerender` (`ssr: false`) | `inlayer build spa --out build/client --fallback /__spa-fallback.html` | As SPA mode. Listed paths are prerendered; every other path, dynamic ones included, gets `__spa-fallback.html`                                                                                                              |
| Vue (Vite, vue-router)                                         | `inlayer build spa`                                                    | The Vite plugin and `createWebHistory()`. Pass `navigate: (path) => router.push(path)`                                                                                                                                      |
| Nuxt (`ssr: false`)                                            | `inlayer build spa --out .output/public`                               | `nuxt generate` writes one shell page. Call `inlayer()` in a client plugin (`plugins/inlayer.client.ts`)                                                                                                                    |
| SvelteKit (`adapter-static`, `fallback: "200.html"`)           | `inlayer build static --out build --fallback /200.html`                | Prerenders what it can and serves the shell for the rest, such as `/items/123`. Call `inlayer()` in `src/hooks.client.ts`                                                                                                   |
| TanStack Router (Vite, file-based routes)                      | `inlayer build spa`                                                    | The Vite plugin after the router plugin. Pass `navigate: (path) => router.navigate({ to: path })`                                                                                                                           |
| TanStack Start, prerendered                                    | `inlayer build static --out build/client`                              | Needs Vite 8. Set `build.outDir: "build"`, turn on `prerender` with `autoSubfolderIndex: false`, and list `{ path: "/items/__inlayer__" }` and a `/404` route in `pages`. Call `inlayer()` in an effect in the root route   |
| SolidJS (Vite, `@solidjs/router`)                              | `inlayer build spa`                                                    | The Vite plugin. Call `inlayer()` in the root layout with `navigate: useNavigate()`                                                                                                                                         |
| Astro (`output: "static"`)                                     | `inlayer build static`                                                 | A dynamic page returns `{ params: { id: "__inlayer__" } }` from `getStaticPaths`. Call `inlayer()` in a `<script>` in the layout                                                                                            |
| Angular (browser build, no SSR)                                | `inlayer build spa`                                                    | Set `outputPath: { "base": "dist", "browser": "" }` so the app lands in `dist`. Call `inlayer()` after `bootstrapApplication` with `navigate: (path) => router.navigateByUrl(path)`. The builder ignores `.inlayer.*` files |

## Files that only the app build uses

In an inlayer build, an import without an extension, such as `./platform`, finds
`platform.inlayer.tsx`, `.inlayer.ts`, `.inlayer.jsx`, `.inlayer.js` or `.inlayer.mjs` before the
plain file. A browser build never sees those files. An import that names its extension
(`./platform.ts`) is never swapped.

```ts
// platform.ts
export async function platformName(): Promise<string> {
  return "web browser";
}

// platform.inlayer.ts
import { bridge } from "./bridge";

export const platformName = (() =>
  bridge.native.getPlatform()) satisfies typeof import("./platform").platformName;
```

The `satisfies` line keeps the two files' exports in step. For HTML, `index.inlayer.html` replaces
`index.html` in a Vite build, and the host swaps any `x.inlayer.html` for `x.html` when it copies the
export into the app.

### Moving code that uses a package

Variants swap only your own relative imports, never a package import such as `some-sdk`. To change
what a package does in the app, put every use of it behind one file of your own, and give that file
a variant:

```ts
// storage.ts: the browser build
import { get, set } from "some-sdk";
export const storage = { get, set };

// storage.inlayer.ts: the app build
import { bridge } from "./bridge";
export const storage = {
  get: (key: string) => bridge.native.getItem(key),
  set: (key: string, value: string) => bridge.native.setItem(key, value),
} satisfies typeof import("./storage").storage;
```

The rest of the code imports `./storage` and never the package.

### Events from the app

For events the app pushes to the page (battery level, push messages), add one method to `web` and fan
it out in the page. The library has no subscribe API.

```ts
// events.ts
type Listener = (data: unknown) => void;
const listeners = new Map<string, Set<Listener>>();

export function on(name: string, listener: Listener): () => void {
  const set = listeners.get(name) ?? new Set<Listener>();
  listeners.set(name, set);
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

export function event(name: string, data: unknown): void {
  listeners.get(name)?.forEach((listener) => listener(data));
}
```

```ts
// bridge.ts
import { event } from "./events";

// in the contract:  web: { event(name: string, data: unknown): void; … }
export const bridge = inlayer<AppBridge>({ web: { event, … } });
```

The app sends with `bridge.web.$event("battery", 80)`, which doesn't wait for the page. `on` returns a
function that removes the listener, and it returns `void`, so it works as an effect's cleanup:

```ts
useEffect(() => on("battery", (level) => setLevel(level as number)), []);
```

## Sending binary data

Arguments and results are JSON, so binary data goes as a base64 string (or a file path the app can
read). Base64 makes it about a third larger, and the whole message sits in memory on both sides.
It suits images, small documents and signatures. For anything over a few megabytes, keep the file in
the app and pass its path or an id. There are no streams, and a call can't be cancelled.

## Camera, microphone and cookies

The page runs in a secure context on both platforms, so `crypto.subtle` works. Two things differ from
a browser on iOS, where the page is served on a custom scheme:

- There are no cookies. Keep state in `localStorage` or `IndexedDB`, or ask the app.
- The app needs `NSCameraUsageDescription` and `NSMicrophoneUsageDescription` in its `Info.plist`
  before the page uses the camera or microphone, and without them WebKit may hide
  `navigator.mediaDevices`. Without `getUserMedia`, take photos with
  `<input type="file" accept="image/*" capture>`, or add a method to the contract that the app
  implements with its own camera code:

  ```ts
  native: { takePhoto(): string } // the app returns a data URL or a file path
  ```

On both platforms, `getUserMedia` works when the host's media policy allows it. See "Secure context
and device access" in `spec/ROUTES.md`.

## CORS

Requests to your API from the app carry `Origin: inlayer://localhost` on iOS and
`Origin: https://inlayer.localhost` on Android. Add both to the API's allowed origins as exact strings.
A rule that only allows hosts named `localhost` matches the iOS one and not the Android one. See "CORS:
origins your API must allow" in `spec/ROUTES.md`.

## CLI

```
inlayer build <next|spa|static> [--out <dir>] [--csp <policy>] [--contract <file>] [--fallback <file>] [--skip-build]
```

| Option         | Default                     | What it does                                                                                   |
| -------------- | --------------------------- | ---------------------------------------------------------------------------------------------- |
| `next`         |                             | Runs `next build`, then builds the route table from Next's manifest                            |
| `spa`          |                             | Runs `npm run build`; unknown paths get `index.html`                                           |
| `static`       |                             | Runs `npm run build` if `package.json` has a `build` script; unknown paths get `404.html`      |
| `--out`        | `out` for next, else `dist` | The export folder                                                                              |
| `--csp`        | the policy below            | The Content Security Policy sent with every HTML page                                          |
| `--contract`   |                             | Writes `_inlayer/contract.json` with the method names from this file                           |
| `--fallback`   |                             | `spa` and `static` only: the page that serves a path nothing else matches, such as `/200.html` |
| `--skip-build` |                             | Uses the export already on disk                                                                |

It writes `_inlayer/routes.json` into the export. It exits with 1 when the export is missing or a
dynamic page wasn't exported, and with 2 on bad usage.

### Content Security Policy

Every HTML page is served with this policy unless you pass `--csp`:

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; worker-src 'self' blob:; frame-ancestors 'none'
```

`--csp` replaces the whole policy, so start from this one and add what the app needs. Each row adds
one entry to the directive in the first column:

| The page needs                  | Add to                                                                     |
| ------------------------------- | -------------------------------------------------------------------------- |
| WebAssembly                     | `script-src`: `'wasm-unsafe-eval'`                                         |
| Scripts from a CDN              | `script-src`: the CDN's origin, such as `https://cdn.example.com`          |
| Video or audio from the network | `media-src`: `'self' https:` (it falls back to `default-src` when missing) |
| A frame from another site       | `frame-src`: its origin (it falls back to `default-src` when missing)      |

For example, WebAssembly and a CDN script:

```sh
npx inlayer build next --csp "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.example.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; worker-src 'self' blob:; frame-ancestors 'none'"
```

## Sharing the contract between repos

When the web app and the native app live in different repos, publish the contract as a small types
package, or emit it and copy the file:

```sh
npx tsc bridge.ts --declaration --emitDeclarationOnly --outDir types
```

## Protocol

The bridge protocol, the route table and the build rules are in `spec/` in the repo. Every host
follows them.

`@inlayer/web/host` is internal. It holds the protocol pieces that `@inlayer/react-native` builds on,
and it changes whenever they need it, because the two packages are released together at the same
version. Web code and apps shouldn't import it, and it isn't covered by semver.
