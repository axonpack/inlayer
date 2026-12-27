# @inlayer/react-native

## 0.4.1

### Patch Changes

- 79fc86a: The npm pages link to the docs at https://axonpack.dev/docs/inlayer/.

  - `homepage` in both packages is the docs site instead of the GitHub README

- Updated dependencies [79fc86a]
  - @inlayer/web@0.4.1

## 0.4.0

### Minor Changes

- 0ff5fef: The bridge protocol is now version 2, and a version mismatch is reported instead of failing silently.

  - Breaking: update `@inlayer/web` and every host together (`@inlayer/react-native`, `inlayer` on pub, `dev.axonpack:inlayer`). The messages are the same as in 0.3.0, but they carry `v: 2`
  - A `ready` or a reply from the other side is read whatever its version, so a call across versions fails at once with `VERSION` instead of timing out
  - The app's `onWebError` gets `Protocol mismatch: the page speaks 1 and the app speaks 2. …` once per page load. The page logs the same with `console.error`
  - `@inlayer/web/host`: `createPeer` takes `onMismatch(version)`, and `mismatchMessage` builds the report text

### Patch Changes

- 7eb5d1a: Security: paths that climb out of `inlayer-www` get the 404 page.

  - A path that, percent-decoded once, has a `..` segment (`/..%2Fsecret`, `/a/%2e%2e/x`), a NUL or a backslash is answered with `/404.html` and status 404 on iOS and Android

- ad33e13: A call the page already got fails at once when the page reloads.

  - `bridge.web` calls sent to a page that then reloads reject at once with `TIMEOUT` and the message `The page reloaded`, instead of waiting out `timeoutMs`
  - Calls still waiting for the page stay queued and go to the new page once it loads

- Updated dependencies [0ff5fef]
- Updated dependencies [ad33e13]
  - @inlayer/web@0.4.0

## 0.3.0

### Minor Changes

- fcf239f: Signals no longer carry `$` on the wire, and contract methods can return plain values.

  - A message with no `id` is a signal. Method names in messages, handlers and `contract.json` are always plain; `$name` only exists on the caller's side (`bridge.native.$track("open")` sends `track`)
  - Contract methods declare the value they return: `getUser(id: string): User` or `track(event: string): void`. A promise return still works, handlers may return either, and callers always get a promise
  - `available` is no longer exported from `@inlayer/web`. Use `bridge.available`
  - Breaking: a page built with an older `@inlayer/web` can't signal a host on this version, and the other way round. Upgrade the page's `@inlayer/web` and the host together to 0.3.0 (`@inlayer/react-native`, `inlayer` on pub and `dev.axonpack:inlayer` are all 0.3.0)

### Patch Changes

- Updated dependencies [fcf239f]
  - @inlayer/web@0.3.0

## 0.2.0

### Minor Changes

- 727b2c2: Every contract method gets a `$` twin that doesn't wait.

  - Declare each method once, with its plain name and a promise return: `track(event: string): Promise<void>`
  - Callers get `$name` for every method on both sides: `bridge.native.$getUser("1")` and `bridge.web.$cartCount()` send without waiting and return `void`
  - Handlers implement the plain name only. A `$track` signal runs the `track` handler, drops its result and never sends an error back
  - A contract key that starts with `$` is now a type error, and `contract.json` lists plain names
  - Migration: remove the `$` methods from your contract (declare them as plain methods that return a promise), rename their handlers to the plain name, and call `$name` wherever you don't want to wait

### Patch Changes

- Updated dependencies [727b2c2]
  - @inlayer/web@0.2.0

## 0.1.0

### Minor Changes

- 6d3382b: First release of the React Native host.

  - `InlayerView` shows the bundled web build on `inlayer://localhost` (iOS) or `https://inlayer.localhost` (Android), with every route resolved from the build's route table and no local server
  - `createBridge<Contract>({ native })` is the app's side of the bridge: typed handlers for the page and typed calls to it through `web`, including `$` methods that send without waiting
  - Only the main frame on the app's origin can call the app; other callers get `FORBIDDEN`
  - `path` changes and the ref's `navigate(path)` move the page in place, Android back and the iOS swipe walk the web history, and `routes` rules send paths to native screens or the browser
  - The config plugin copies the web build into `inlayer-www`, declares `INTERNET` on Android and keeps `_inlayer/` and `_next/` in the APK
  - `media` (`deny`, `prompt` or `grant`, default `prompt`) decides the page's camera and microphone requests on iOS and Android
  - The config plugin adds the iOS camera and microphone usage keys that `getUserMedia` needs, with `cameraUsage` and `microphoneUsage` to change the text
  - `injectedJavaScriptBeforeContentLoaded` runs after inlayer's script, and `onMessage` gets the messages that aren't the bridge's
  - Brings its own copy of react-native-webview under its own names, so it can sit next to an app's react-native-webview

### Patch Changes

- Updated dependencies [df4da89]
  - @inlayer/web@0.1.0
