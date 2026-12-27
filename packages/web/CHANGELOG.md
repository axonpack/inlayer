# @inlayer/web

## 0.4.1

### Patch Changes

- 79fc86a: The npm pages link to the docs at https://axonpack.dev/docs/inlayer/.

  - `homepage` in both packages is the docs site instead of the GitHub README

## 0.4.0

### Minor Changes

- 0ff5fef: The bridge protocol is now version 2, and a version mismatch is reported instead of failing silently.

  - Breaking: update `@inlayer/web` and every host together (`@inlayer/react-native`, `inlayer` on pub, `dev.axonpack:inlayer`). The messages are the same as in 0.3.0, but they carry `v: 2`
  - A `ready` or a reply from the other side is read whatever its version, so a call across versions fails at once with `VERSION` instead of timing out
  - The app's `onWebError` gets `Protocol mismatch: the page speaks 1 and the app speaks 2. …` once per page load. The page logs the same with `console.error`
  - `@inlayer/web/host`: `createPeer` takes `onMismatch(version)`, and `mismatchMessage` builds the report text

### Patch Changes

- ad33e13: A call the page already got fails at once when the page reloads.

  - `bridge.web` calls sent to a page that then reloads reject at once with `TIMEOUT` and the message `The page reloaded`, instead of waiting out `timeoutMs`
  - Calls still waiting for the page stay queued and go to the new page once it loads

## 0.3.0

### Minor Changes

- fcf239f: Signals no longer carry `$` on the wire, and contract methods can return plain values.

  - A message with no `id` is a signal. Method names in messages, handlers and `contract.json` are always plain; `$name` only exists on the caller's side (`bridge.native.$track("open")` sends `track`)
  - Contract methods declare the value they return: `getUser(id: string): User` or `track(event: string): void`. A promise return still works, handlers may return either, and callers always get a promise
  - `available` is no longer exported from `@inlayer/web`. Use `bridge.available`
  - Breaking: a page built with an older `@inlayer/web` can't signal a host on this version, and the other way round. Upgrade the page's `@inlayer/web` and the host together to 0.3.0 (`@inlayer/react-native`, `inlayer` on pub and `dev.axonpack:inlayer` are all 0.3.0)

## 0.2.0

### Minor Changes

- 727b2c2: Every contract method gets a `$` twin that doesn't wait.

  - Declare each method once, with its plain name and a promise return: `track(event: string): Promise<void>`
  - Callers get `$name` for every method on both sides: `bridge.native.$getUser("1")` and `bridge.web.$cartCount()` send without waiting and return `void`
  - Handlers implement the plain name only. A `$track` signal runs the `track` handler, drops its result and never sends an error back
  - A contract key that starts with `$` is now a type error, and `contract.json` lists plain names
  - Migration: remove the `$` methods from your contract (declare them as plain methods that return a promise), rename their handlers to the plain name, and call `$name` wherever you don't want to wait

## 0.1.0

### Minor Changes

- df4da89: First release of the web side of inlayer.

  - `inlayer<Contract>({ web })` connects a page to the app it runs in: typed calls to the app through `native`, handlers the app can call, and `$` methods that send without waiting
  - `InlayerContract` checks the contract: `$` methods return `void`, every other method returns a promise, and a missing or extra handler is a type error
  - In a plain browser `available` is false and calls fail at once with `UNAVAILABLE`
  - `withInlayer` and `placeholderParams` from `@inlayer/web/next` turn a Next.js app into a static export that serves every dynamic route; `withInlayer` takes Next's own `NextConfig` type, as in create-next-app's `next.config.ts`
  - `inlayer()` from `@inlayer/web/vite` for Vite builds
  - `.inlayer.*` files replace their plain siblings in an inlayer build, with Next (webpack and Turbopack) and Vite
  - `inlayer build <next|spa|static>` CLI writes the route table and, with `--contract`, the contract file the hosts read
  - An inlayer build keeps its own webpack cache, so browser and inlayer builds in one folder don't mix
  - The default Content Security Policy allows `blob:` workers; `--csp` replaces it
