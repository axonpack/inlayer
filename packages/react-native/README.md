# @inlayer/react-native

Runs a static web build inside a React Native app. The app ships the build in its bundle and serves
it on a fixed origin with no local server, every route resolves from the build's own output
(including `[id]`, `[...slug]` and `[[...opt]]`), and the page and the app call each other through
one typed contract.

Docs: [axonpack.dev/docs/inlayer/react-native](https://axonpack.dev/docs/inlayer/react-native/)

Every export, option and error code: [REFERENCE.md](REFERENCE.md).

Set up the web app with [`@inlayer/web`](https://github.com/axonpack/inlayer/tree/main/packages/web). Its README covers installing it, the build config for
Next.js and Vite, and calling the app from the page. This package is the host: the view, the bridge's
app side and the config plugin.

- Every path loads the right page: `/items/123`, `/docs/a/b`, `/shop`, a reload on any of them, and
  a deep link straight into one.
- URLs look the same as on the web, so Next's `Link` and router work unchanged and no base path is
  needed.
- Android back and the iOS swipe go back through the web app's history.
- Only pages on the app's origin can call the app, and only the methods in the contract.
- iOS serves the files through a URL scheme handler on `inlayer://localhost`, Android through request
  interception on `https://inlayer.localhost`. No cleartext traffic.

## Requirements

- React Native 0.80 or later with the New Architecture, iOS 15.1 or later, Android 7 (API 24) or
  later.
- On Android, a system web view that supports `WEB_MESSAGE_LISTENER`. An older one can't tell which
  frame sent a message, so the bridge doesn't connect: calls to the page wait, and the page's calls get
  `FORBIDDEN`.
- The config plugin needs Expo SDK 55 or later. Without Expo, see
  [Without the config plugin](#without-the-config-plugin).
- A web build from `inlayer build` (see `@inlayer/web`): Next.js 15 or 16 with `output: 'export'`, a
  Vite or other SPA, or a plain static site.

## Install

```sh
npm install @inlayer/react-native @inlayer/web
```

The package brings its own web view: a copy of
[react-native-webview](https://github.com/react-native-webview/react-native-webview) under its own
names, with a few small native hooks that serve the bundled files and answer camera requests. An app
that also uses react-native-webview keeps working, because the two share no class, package or
component name. What was copied and changed is in [`VENDORED.md`](VENDORED.md), and the license in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## Bundle the web build

Build the web app with `inlayer build` from `@inlayer/web`, then point the config plugin at the
output:

```json
{
  "expo": {
    "plugins": [["@inlayer/react-native", { "webDir": "../web/out" }]]
  }
}
```

At `expo prebuild` the plugin:

- copies `webDir` into `inlayer-www` in the Android assets and in the iOS app (as a folder
  reference, so paths are kept), and renames each `x.inlayer.html` to `x.html` on the way;
- fails if `webDir` has no `_inlayer/routes.json`, which means the build didn't run through
  `inlayer build`;
- declares `android.permission.INTERNET`, without which Android's web view fails every load with
  `ERR_CACHE_MISS`;
- adds `NSCameraUsageDescription` and `NSMicrophoneUsageDescription` to the iOS `Info.plist`, so the
  page can call `getUserMedia`. Set the plugin's `cameraUsage` and `microphoneUsage` options to
  change the text, or `media: "deny"` to leave both out. Values the app already sets are kept;
- makes sure the Android Gradle plugin's `ignoreAssetsPattern` doesn't skip folders starting with
  `_`, so `_inlayer/` and `_next/` reach the APK. An app's own pattern is kept, minus its `<dir>_*`
  entry.

Run `expo prebuild` again after each web build.

### Without Expo

A bare React Native app has no `expo prebuild`, so do by hand what the plugin does. Neither the
package nor the view needs Expo: `expo` is an optional peer dependency, and the native code links
through React Native's autolinking (run `pod install` in `ios` after installing).

1. Build the web app with `inlayer build`. The export must hold `_inlayer/routes.json`.
2. Android: copy the export into `android/app/src/main/assets/inlayer-www`, and delete any
   `*.inlayer.html` file after copying it over its `*.html` twin (`index.inlayer.html` replaces
   `index.html`).
3. iOS: copy the export to a folder named `inlayer-www` next to the Xcode project, with the same
   `.inlayer.html` swap, and drag it into the app target as a folder reference ("Create folder
   references", the blue folder), so the paths are kept and the folder is in the target's "Copy
   Bundle Resources".
4. Android: declare `android.permission.INTERNET` in `AndroidManifest.xml`.
5. Android: in `android/app/build.gradle`, set a pattern without `<dir>_*`, so `_inlayer/` and
   `_next/` reach the APK:

   ```groovy
   android {
     androidResources {
       ignoreAssetsPattern = "!.svn:!.cvs:!.git:!.ds_store:!*.scc:.*:!CVS:!thumbs.db:!picasa.ini:!*~"
     }
   }
   ```

6. iOS, for `getUserMedia`: add `NSCameraUsageDescription` and `NSMicrophoneUsageDescription` to
   `Info.plist`.

Repeat steps 2 and 3 after each web build. Keep a script for it, because a stale `inlayer-www`
serves the old pages.

## Show the web app

The contract lives in the web app's `bridge.ts` (see `@inlayer/web`), next to the page's side of
the bridge:

```ts
// web/bridge.ts
import type { InlayerContract } from "@inlayer/web";

export type AppBridge = InlayerContract<{
  native: {
    getPlatform(): string;
    track(event: string): void;
  };
  web: {
    cartCount(): number;
    showBanner(text: string): void;
  };
}>;
```

Create the app's side and pass it to the view:

```tsx
import { createBridge, InlayerView } from "@inlayer/react-native";
import { Platform } from "react-native";

// A type-only import, so none of the page's code ends up in the app.
import type { AppBridge } from "../web/bridge";

const bridge = createBridge<AppBridge>({
  native: {
    getPlatform: async () => Platform.OS,
    track: (event) => console.log("track", event),
  },
});

export function Screen({ path }: { path: string }) {
  return <InlayerView path={path} bridge={bridge} />;
}

// Elsewhere in the app:
const count = await bridge.web.cartCount();
bridge.web.$showBanner("Saved");
```

`native` must have exactly the contract's methods, by their plain names: a missing or extra one is
a type error. `bridge.web` has a `$` twin of every page method (`$showBanner`, `$cartCount`) that
sends without waiting and returns `void`, and the page can do the same with the app's methods: its
`$track("open")` runs your `track` handler and drops the result. Calls through `bridge.web` made
before the page has loaded wait for it. When the page reloads, a call it already got fails at once
with `TIMEOUT` and the message `The page reloaded`, and a call still waiting to go out goes to the
new page. When the `InlayerView` unmounts, calls the page already got fail with `TIMEOUT` and `The
view was closed`, and later calls wait for the next `InlayerView` that uses the bridge. In debug builds, when a page loads and doesn't call `inlayer()` within 10 seconds, the app
logs a warning that starts with `inlayer: the page loaded 10 seconds ago and never called inlayer()`.

### `createBridge(options)`

| Option       | Type                            | What it does                                                                                                                                                      |
| ------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `native`     | the contract's `native` methods | What the page can call. Arguments and results must be JSON values.                                                                                                |
| `timeoutMs`  | `number`                        | How long a call to the page waits before `TIMEOUT`. Default 30000.                                                                                                |
| `timeouts`   | `{ [method]?: number }`         | Per-method timeouts in ms for calls to the page, keyed by the contract's `web` methods. `0` means no timeout.                                                     |
| `onWebError` | `({ message, stack? }) => void` | Called with errors the page didn't catch, once per page load when the page speaks another protocol version, and when the view reloads after its renderer stopped. |

It returns `{ web }`, whose methods call the page's handlers and whose `$` twins send to them
without waiting. Create a bridge once, outside render
or in `useMemo`, and pass it to one `InlayerView`.

### `InlayerView` props

`InlayerView` passes these web view props through, with the same meaning as in react-native-webview:
`style`, `containerStyle`, `testID`, `onLoadStart`, `onLoadEnd`, `onLoadProgress`, `onError`,
`onHttpError`, `injectedJavaScriptBeforeContentLoaded`, `onMessage`, `webviewDebuggingEnabled`,
`bounces`, `pullToRefreshEnabled`, `allowsBackForwardNavigationGestures`, `textZoom`,
`keyboardDisplayRequiresUserAction`, `onRenderProcessGone`, `onContentProcessDidTerminate` and
`onNavigationStateChange` (use its `canGoBack` for a Back button of your own).
Other web view props aren't accepted, because they would get around the routing or the bridge. Its
own props are:

| Prop            | Type                                                           | What it does                                                                                             |
| --------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `path`          | `string`                                                       | Path to open, default `/`. A later change navigates the page in place, which is how deep links reach it. |
| `bridge`        | from `createBridge`                                            | The app's side of the bridge.                                                                            |
| `routes`        | `{ match: RegExp; target: "web" \| "native" \| "external" }[]` | Rules for paths the web app doesn't own, checked in order.                                               |
| `onNativeRoute` | `(path) => void`                                               | Called when a `native` rule matches.                                                                     |
| `devServerUrl`  | `string`                                                       | In development builds, loads a dev server instead of the bundle, for example `http://localhost:3000`.    |
| `media`         | `"deny" \| "prompt" \| "grant"`                                | How the page's camera and microphone requests are answered. Default `prompt`.                            |

`bridge` and `devServerUrl` are read once, when the view mounts. A debug build warns when `bridge`
changes; give the view a new `key` to switch bridges.

`media` answers `getUserMedia` for the app origin only (on iOS, the main frame only). `deny` refuses
every request. `prompt` lets the system ask for a permission the app doesn't hold yet, then grants it
if the user allows it. `grant` grants what the app already holds, without asking. On Android, declare
`android.permission.CAMERA` and `android.permission.RECORD_AUDIO` for what you grant. On iOS, the app needs
`NSCameraUsageDescription` and `NSMicrophoneUsageDescription` (the config plugin adds them), and
without them WebKit may hide `navigator.mediaDevices`.

`injectedJavaScriptBeforeContentLoaded` runs after inlayer's own script, so the bridge is set up
first. `onMessage` gets only messages that aren't the bridge's, for example from a devtools script
you inject.

The ref's type is `InlayerViewRef`, with `goBack()`, `reload()` and `navigate(path)`. `navigate` moves
the page in place like a new `path` prop, and also works when the path is the same as before.
`allowsBackForwardNavigationGestures` is on by default.

```tsx
import { InlayerView } from "@inlayer/react-native";
import type { InlayerViewRef } from "@inlayer/react-native";
import { useRef } from "react";
import { Button } from "react-native";

export function Shop() {
  const web = useRef<InlayerViewRef>(null);
  return (
    <>
      <Button title="Cart" onPress={() => web.current?.navigate("/cart")} />
      <InlayerView ref={web} bridge={bridge} />
    </>
  );
}
```

`bundleOrigin()` returns the origin the bundle is served from: `inlayer://localhost` on iOS,
`https://inlayer.localhost` on Android.

The package also exports `InlayerError` and the `InlayerContract`, `Handlers` and `Caller` types
from `@inlayer/web`.

### Routing rules

- A path on the app's origin loads in the web view unless a rule says otherwise.
- A URL on any other origin opens in the system browser unless a rule says otherwise.
- A `native` rule only sees full page loads, so use it for paths the web app doesn't have: a Next
  `Link` to a missing page falls back to a full load, which the rule catches. A client-side router
  navigation (Next's `Link`, React Router) never reaches the rules, so for a path a rule owns, link
  with a plain `<a>`, call `location.assign`, or add a bridge method. Frames inside the page are
  never redirected.
- `window.open()` and links with `target="_blank"` don't open a second web view. The URL goes
  through these rules like any navigation, so a page of the app opens in place.

### When the renderer stops

When the web view's renderer stops (it crashed, or the system killed it for memory), the view
reloads the page on the same URL, once. On Android the view replaces the web view with a new one, so
its back history is gone. `onWebError` gets `The web view's renderer stopped; reloaded <url>`. Calls
the old page had already received fail with `TIMEOUT`. If the renderer stops again before the
reloaded page has finished loading, the view doesn't reload again and `onWebError` says so. Your
`onRenderProcessGone` (Android) and `onContentProcessDidTerminate` (iOS) handlers are still called.

### Errors

Calls reject with an `InlayerError` whose `code` is one of:

| Code             | When                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------ |
| `UNKNOWN_METHOD` | The other side has no handler with that name.                                                                |
| `FORBIDDEN`      | The message came from a page that isn't on the app's origin, or from a frame.                                |
| `TIMEOUT`        | No reply in time (`timeoutMs`, or the method's entry in `timeouts`), or the page reloaded before it replied. |
| `HANDLER_FAILED` | The handler threw. The message is the handler's.                                                             |
| `VERSION`        | The page and the app speak different protocol versions.                                                      |

A handler can fail with its own code: throw an error with an uppercase `code` that isn't in the table,
for example `throw new InlayerError("OUT_OF_STOCK", "Sold out")` (`InlayerError` comes from
`@inlayer/web`), and the page's call rejects with that `code` and message. Any other code arrives as
`HANDLER_FAILED`. Codes the page's handlers throw reach the app's calls the same way.

When the page was built with another protocol version, `onWebError` gets `{ message: "Protocol
mismatch: the page speaks 1 and the app speaks 2. …" }` once per page load. Upgrade `@inlayer/web`
and `@inlayer/react-native` together.

## CORS

The page's requests to your API carry the app origin: `inlayer://localhost` on iOS and
`https://inlayer.localhost` on Android. Allow both, as exact strings, in the API's CORS rules. A rule
that only allows hosts named `localhost` covers the iOS origin and not the Android one. See "CORS:
origins your API must allow" in `spec/ROUTES.md`.

## Storage

`localStorage` and `IndexedDB` stay across launches and app updates, since the origin never changes.
Cookies don't work on iOS, and secrets belong in the Keychain or Keystore behind a bridge method.
The repo's README has the details ([Storage](../../README.md#storage)).

## Security

- The bundle is served on its own origin. Pages from it can call the app, and nothing else can.
- Only own keys of `native` can be called; inherited names like `toString` can't.
- Messages are JSON. Nothing from the page is ever evaluated as code.
- Every HTML response carries the Content Security Policy that `inlayer build` wrote (`--csp`).
- No file access and no cleartext traffic are needed. `devServerUrl` only applies in development
  builds.

## Example

`example` is an Expo app that bundles the shared web example in `example/web` at the repo root.

```sh
bun install
bun run build
(cd example/web && bun run build)
cd packages/react-native/example
npx expo prebuild --clean
npx expo run:ios
xcrun simctl openurl <udid> inlayerexample://items/42
```

## Tests

| Command                                                                                                                                | What it checks                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run test` (in this folder)                                                                                                        | The bridge's app side, routing rules and the web copy step                                                                                                              |
| `maestro test -e APP_ID=dev.axonpack.inlayer.example -e HOST=rn example/e2e/bridge-and-routing.yaml` (repo root, with a Release build) | Calls each way, `$` methods each way, client navigation, reload, back, a native route rule, and (`deep-links.yaml`) deep links into each kind of route and the 404 page |

The route resolver and the RPC protocol are tested in `native/` and `@inlayer/web` against the
shared fixtures in `spec/fixtures`.

## License

MIT
