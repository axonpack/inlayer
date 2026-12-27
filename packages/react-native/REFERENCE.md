# @inlayer/react-native reference

Everything the package exports. The [README](README.md) is the guide, and `spec/RPC.md` and
`spec/ROUTES.md` in the repo describe the protocol and the serving.

## Exports

### `InlayerView`

```tsx
<InlayerView path="/items/1" bridge={bridge} routes={[…]} media="prompt" />
```

Shows the bundled web app and connects it to `bridge`. It forwards a ref of type `InlayerViewRef`.

| Prop                                                                     | Type                            | What it does                                                                                        |
| ------------------------------------------------------------------------ | ------------------------------- | --------------------------------------------------------------------------------------------------- |
| `path`                                                                   | `string`                        | The path to open. Default `/`. A new value moves the page in place, without a reload.               |
| `bridge`                                                                 | `InlayerBridge`                 | The app's side of the bridge, from `createBridge`. One bridge per view.                             |
| `routes`                                                                 | `RouteRule[]`                   | Rules for paths the web app doesn't own. Other origins open in the system browser by default.       |
| `onNativeRoute`                                                          | `(path: string) => void`        | Called for a navigation a `native` rule matched.                                                    |
| `media`                                                                  | `"deny" \| "prompt" \| "grant"` | How the page's camera and microphone requests are answered. Default `prompt`.                       |
| `devServerUrl`                                                           | `string`                        | In development builds, loads this dev server instead of the bundle.                                 |
| `style`, `containerStyle`, `testID`                                      | as in a React Native view       | Layout and test id.                                                                                 |
| `onLoadStart`, `onLoadEnd`, `onLoadProgress`                             | web view events                 | Page load events.                                                                                   |
| `onError`, `onHttpError`                                                 | web view events                 | Load errors and HTTP error responses.                                                               |
| `onMessage`                                                              | web view event                  | Messages that aren't the bridge's. `nativeEvent.mainFrame` says whether the main frame sent it.     |
| `onNavigationStateChange`                                                | web view event                  | Called when the page's URL or history state changes.                                                |
| `onRenderProcessGone`                                                    | web view event (Android)        | Called when the renderer stopped. The view reloads the page once on its own.                        |
| `onContentProcessDidTerminate`                                           | web view event (iOS)            | The same on iOS.                                                                                    |
| `injectedJavaScriptBeforeContentLoaded`                                  | `string`                        | A script that runs after the bridge's own, before the page's scripts.                               |
| `webviewDebuggingEnabled`                                                | `boolean`                       | Lets Safari or Chrome inspect the page. On by default in debug builds, off in release builds.       |
| `bounces`, `pullToRefreshEnabled`, `allowsBackForwardNavigationGestures` | `boolean`                       | iOS scrolling and gestures, and Android's pull to refresh. The swipe-back gesture is on by default. |
| `textZoom`                                                               | `number`                        | Android text zoom in percent.                                                                       |
| `keyboardDisplayRequiresUserAction`                                      | `boolean`                       | Whether the page needs a tap before it can open the keyboard.                                       |

No other web view prop is accepted: the rest would bypass routing or the bridge. `bridge` and
`devServerUrl` are read once, on mount; a debug build warns when `bridge` changes.

### `InlayerViewRef`

| Method           | What it does                                                                  |
| ---------------- | ----------------------------------------------------------------------------- |
| `goBack()`       | Goes back in the page's history                                               |
| `reload()`       | Reloads the page                                                              |
| `navigate(path)` | Moves the page to `path` with its own router, even when it's the current path |

### `createBridge(options)`

```ts
function createBridge<C extends AnyContract>(options: BridgeOptions<C>): InlayerBridge<C>;
```

| Option       | Type                            | What it does                                                                                                   |
| ------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `native`     | the contract's `native` methods | What the page can call. Arguments and results must be JSON values.                                             |
| `timeoutMs`  | `number`                        | How long a call to the page waits before `TIMEOUT`. Default 30000.                                             |
| `timeouts`   | `{ [method]?: number }`         | Per-method timeouts in ms, keyed by the contract's `web` methods. `0` means no timeout.                        |
| `onWebError` | `({ message, stack? }) => void` | The page's uncaught errors, a protocol mismatch (once per page load), and a reload after the renderer stopped. |

### `InlayerBridge<C>`

`{ web: Caller<C["web"]> }`. Each method calls the page and returns a promise. Its `$` twin sends
without waiting and returns `void`. Calls made before the page has loaded wait for it.

### `BridgeOptions<C>`

The options type of `createBridge`, above.

### `RouteRule` and `RouteTarget`

```ts
type RouteTarget = "web" | "native" | "external";
type RouteRule = { match: RegExp; target: RouteTarget };
```

Rules are checked in order and the first whose `match` fits the path (or the full URL, off the app
origin) decides. `web` loads in the view, `native` calls `onNativeRoute`, `external` opens the system
browser.

### `InlayerViewProps`

The props type of `InlayerView`, listed above.

### `bundleOrigin()`

Returns the origin the bundle is served from: `inlayer://localhost` on iOS and
`https://inlayer.localhost` on Android.

### Re-exports from `@inlayer/web`

`InlayerError` (what a failed call rejects with, and what a handler throws to send its own uppercase
code), and the `InlayerContract`, `Handlers` and `Caller` types.

## Errors

A call rejects with an `InlayerError` whose `code` is one of `UNKNOWN_METHOD`, `FORBIDDEN`,
`HANDLER_FAILED`, `VERSION`, `TIMEOUT` or a handler's own uppercase code. See `@inlayer/web`'s
`REFERENCE.md` for when each is used. `UNAVAILABLE` isn't raised by the host. Calls the page already
got fail with `TIMEOUT` and `The page reloaded` when it reloads, and with `The view was closed` when
the `InlayerView` unmounts. Calls still queued wait for the next page or view.

## Config plugin

Add `["@inlayer/react-native", { webDir }]` to `plugins` in the Expo config.

| Option            | Type                            | What it does                                                                      |
| ----------------- | ------------------------------- | --------------------------------------------------------------------------------- |
| `webDir`          | `string`                        | The web export, relative to the Expo project, for example `../web/out`. Required. |
| `media`           | `"deny" \| "prompt" \| "grant"` | `deny` leaves the iOS camera and microphone usage keys out.                       |
| `cameraUsage`     | `string`                        | The iOS camera usage text                                                         |
| `microphoneUsage` | `string`                        | The iOS microphone usage text                                                     |

At prebuild it copies `webDir` into `inlayer-www`, adds `android.permission.INTERNET`, adds the iOS
usage keys and keeps folders that start with `_` in the Android assets. It fails when `webDir` has no
`_inlayer/routes.json`.
