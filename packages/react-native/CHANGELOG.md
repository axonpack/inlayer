# @inlayer/react-native

## 1.1.2

### Patch Changes

- a697411: - iOS: when the web view's renderer stops, the view reloads the page it was on. Before, it went back to the start page.
- @inlayer/web@1.1.2

## 1.1.1

### Patch Changes

- b1ad286: - iOS: a page's video plays inline by default (`allowsInlineMediaPlayback`); pass the prop to turn it off.
  - iOS: the scheme handler answers `Range` requests with 206 and `Content-Range` (416 past the end) and sends `Content-Length` and `Accept-Ranges`, so video seeks. The same handler serves the Flutter host, and KMP's iOS handler now does the same.
- @inlayer/web@1.1.1

## 1.1.0

### Minor Changes

- acab4bf: `inlayer build spa` and `inlayer build static` serve dynamic pages from frameworks without a route manifest.

  - A page exported under a `__inlayer__` folder or file name, such as `items/__inlayer__/index.html`, now serves every value of that segment (`/items/123`), and the app writes the value into the HTML in place of `__inlayer__`. Astro's `getStaticPaths` and TanStack Start's prerender `pages` can export such a page
  - `example/frameworks` has TanStack Router, TanStack Start, SolidJS, Astro and Angular apps, and the web README says how to set up each

### Patch Changes

- Updated dependencies [cbf0bd0]
- Updated dependencies [acab4bf]
  - @inlayer/web@1.1.0

## 1.0.0

### Major Changes

- 73aed62: 1.0.0: the wire protocol, the origins and the public API are now stable.

  - Protocol version 2 and the origins `inlayer://localhost` (iOS) and `https://inlayer.localhost` (Android) stay as they are for every 1.x release
  - The exports of `@inlayer/web` and `@inlayer/react-native`, and `InlayerView`'s props, follow semver from here. A breaking change waits for 2.0
  - All four packages share this version: `@inlayer/web`, `@inlayer/react-native`, `inlayer` on pub.dev and `dev.axonpack:inlayer` on Maven Central

### Minor Changes

- 3847d7b: Handlers can fail a call with their own error code.

  - A handler that throws an error with an uppercase `code` that isn't a protocol code, such as `new InlayerError("OUT_OF_STOCK", "Sold out")`, rejects the caller with that `code` and message, in both directions
  - A lowercase code or a protocol code (`TIMEOUT`, `FORBIDDEN` and the others) still arrives as `HANDLER_FAILED`
  - `InlayerError` takes any code string, typed as `ErrorCode` plus your own

- 97156ae: The public API is smaller before 1.0. This is a breaking change.

  - `InlayerView` passes through only these web view props: `style`, `containerStyle`, `testID`, `onLoadStart`, `onLoadEnd`, `onLoadProgress`, `onError`, `onHttpError`, `injectedJavaScriptBeforeContentLoaded`, `onMessage`, `webviewDebuggingEnabled`, `bounces`, `pullToRefreshEnabled`, `allowsBackForwardNavigationGestures`, `textZoom`, `keyboardDisplayRequiresUserAction`, `onRenderProcessGone`, `onContentProcessDidTerminate` and `onNavigationStateChange`. Any other prop is now a type error
  - `@inlayer/web/host` is internal. Only `@inlayer/react-native` should import it, and it can change in any release
  - The Kotlin Multiplatform library (`dev.axonpack:inlayer`) no longer exposes the shared Android core: `RouteTable`, `Resolution`, `RouteResolver`, `parseRouteTable`, `InlayerBridge`, `InlayerSender`, `InlayerFiles`, `InlayerMedia`, `InlayerMediaDecision`, `InlayerMediaPolicy` and `InlayerRequestInterceptor` are internal

  Migration:

  - `onShouldStartLoadWithRequest`: move the decision into `routes` (`web`, `native` or `external`) and handle `native` paths in `onNativeRoute`
  - `source`, `originWhitelist`, `mediaCapturePermissionGrantType`: use `path`, `devServerUrl` and `media`
  - Other web view props: open an issue with the prop and what it's for
  - Kotlin: use `InlayerView`, `Bridge` and `MediaPolicy`. Serving a `WebView` you create yourself is no longer supported; open an issue if you need it

- e8de701: Calls take a timeout per method.

  - `inlayer({ timeouts: { pickPhoto: 0 } })` on the page and `createBridge({ timeouts: { confirmPayment: 0 } })` in React Native override `timeoutMs` for the methods they name, in ms
  - `0` means the call waits for its answer with no limit; a reload still fails it with `TIMEOUT`
  - The keys come from the contract, so a name that isn't a method of the other side is a type error

### Patch Changes

- 9284b41: A debug build warns when `InlayerView` gets a new `bridge` prop after mounting, since the view keeps the bridge it was mounted with. The docs now say `bridge` and `devServerUrl` are read once.
- 4a00f10: Safer in-app navigation, and a hint when a page never connects.

  - The page ignores a host navigation to `//host` or `/\host`, which would have left the app origin
  - React Native debug builds warn when a page loads and doesn't call `inlayer()` within 10 seconds, so calls that wait for it no longer time out with no reason given

- 97cd19a: `window.open()` and `target="_blank"` links work on Android.

  - They load in the view through the routing rules, as on iOS: a page of the app opens in place and other origins open in the system browser. Before, Android opened them in a detached web view, which sent app pages to the browser

- daebead: The bridge refuses messages from frames inside the page in React Native, as the spec says.

  - A same-origin `<iframe>` used to get the bridge, because the built-in web view didn't say which frame sent a message. Its calls now get `FORBIDDEN`, and it can't open the queue, answer the app's calls or reset the bridge
  - On Android web views without `WEB_MESSAGE_LISTENER`, which can't tell frames apart, the bridge doesn't connect
  - `onMessage` events carry `mainFrame`
  - The page-side and JavaScript host peer ignores `ready` and replies from a frame or another origin, like the Flutter and KMP hosts

- 6737cc6: The view reloads the page once when the web view's renderer stops.

  - Before, a stopped renderer left the page blank on iOS and an unusable web view on Android. The view now reloads the same URL (on Android it swaps in a new web view) and reports it through `onWebError`. Your `onRenderProcessGone` and `onContentProcessDidTerminate` handlers are still called

- 9f21f39: Route rules with the `g` or `y` flag match every time, and the page is inspectable in iOS debug builds.

  - A rule such as `/^\/scan/g` matched only every other time, because the regex kept its `lastIndex`. Rules now match the same way on every call
  - `InlayerView` sets `webviewDebuggingEnabled` to `__DEV__`, so Safari's Develop menu lists the page in a debug build, as Chrome already did on Android

- 5de66b3: A `timeouts` entry set to `undefined` uses `timeoutMs` again, instead of turning the timeout off.
- ae0a861: A bridge handles its `InlayerView` going away and coming back.

  - When the view unmounts, calls its page already got fail at once with `TIMEOUT` and the message `The view was closed`, instead of waiting for their timeout (or forever with `0`)
  - Calls made while no view is mounted, or before a new view's page is ready, wait for that page instead of being lost
  - The debug "never called inlayer()" hint stops when the view goes away

- Updated dependencies [3847d7b]
- Updated dependencies [97156ae]
- Updated dependencies [4a00f10]
- Updated dependencies [08b3fb1]
- Updated dependencies [e8de701]
- Updated dependencies [73aed62]
- Updated dependencies [daebead]
- Updated dependencies [45cbaed]
- Updated dependencies [5de66b3]
- Updated dependencies [ae0a861]
  - @inlayer/web@1.0.0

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
