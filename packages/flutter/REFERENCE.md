# inlayer (Flutter) reference

Everything `package:inlayer/inlayer.dart` exports. The [README](README.md) is the guide, and
`spec/RPC.md` and `spec/ROUTES.md` in the repo describe the protocol and the serving.

## `InlayerView`

A widget that shows the bundled web app (or a dev server) and connects it to Dart.

| Parameter       | Type                                | What it does                                                                                                                    |
| --------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `path`          | `String`                            | The path to open. Default `/`. A new value navigates the page in place.                                                         |
| `handlers`      | `Map<String, InlayerHandler>`       | Functions the page can call, by plain name. The page can also send one as a signal, which drops the result.                     |
| `routes`        | `List<InlayerRoute>`                | Rules for paths the web app doesn't own. Other origins open in the system browser by default.                                   |
| `controller`    | `InlayerController?`                | Drives the view from outside.                                                                                                   |
| `onNativeRoute` | `void Function(String path)?`       | Called for a navigation a `native` rule matched.                                                                                |
| `onBridgeCall`  | `void Function(InlayerBridgeCall)?` | Called after each call from the page, for logs and metrics.                                                                     |
| `onWebError`    | `void Function(InlayerWebError)?`   | Called with the page's uncaught errors, a protocol mismatch (once per page load) and a reload after the renderer stopped.       |
| `devServerUrl`  | `String?`                           | In debug builds, loads this dev server instead of the bundle. Release builds ignore it.                                         |
| `media`         | `InlayerMediaPolicy`                | The page's camera and microphone. Default `prompt`.                                                                             |
| `timeouts`      | `Map<String, Duration>`             | Per-method timeouts for the controller's calls to the page, overriding 30 seconds. `Duration.zero` means no timeout. Read once. |

In debug builds the view also compares `handlers` with `_inlayer/contract.json` when the build has
one, and warns about missing and extra names.

## `InlayerController`

| Member                                 | What it does                                                                                                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Future<Object?> call(method, [args])` | Calls a page method and completes with its result. Waits for the page, and fails with `InlayerBridgeError`. Fails with `UNAVAILABLE` when no view uses the controller. |
| `void send(method, [args])`            | Sends a page method as a signal, without waiting. Does nothing when no view uses the controller.                                                                       |
| `void navigate(path)`                  | Moves the page to `path` with its own router, once the page is ready.                                                                                                  |
| `Future<void> goBack()`                | Goes back in the page's history.                                                                                                                                       |
| `Future<void> reload()`                | Reloads the page. Calls the old page had received fail with `TIMEOUT`.                                                                                                 |

## `InlayerHandler`

```dart
typedef InlayerHandler = FutureOr<Object?> Function(List<Object?> args);
```

Arguments and the result are JSON values. A handler that throws an `InlayerBridgeError` with an
uppercase code sends that code to the page. Any other thrown error becomes `HANDLER_FAILED`.

## `InlayerBridgeError`

`InlayerBridgeError(String code, String message)`, an `Exception` with `code` and `message`. It is
what `controller.call` fails with, and what a handler throws to send its own code. The code is one of
`UNKNOWN_METHOD`, `FORBIDDEN`, `HANDLER_FAILED`, `VERSION`, `TIMEOUT`, `UNAVAILABLE`, or the
handler's own uppercase code (`^[A-Z][A-Z0-9_]*$`, not one of those). Open calls fail with
`TIMEOUT` and the message `The page reloaded` when the page reloads after it got them, and with `The
view was closed` when the `InlayerView` is disposed.

## `InlayerBridgeCall`

`InlayerBridgeCall(String method, Duration time, [String? error])`. One call from the page, reported
after it ran. `error` is the error code when the call failed.

## `InlayerWebError`

`InlayerWebError(String message, [String? stack])`. An uncaught error or rejection in the page, a
protocol mismatch report (`Protocol mismatch: …`), or `The web view's renderer stopped; reloaded <url>`.

## `InlayerRoute` and `InlayerTarget`

```dart
enum InlayerTarget { web, native, external }
const InlayerRoute(RegExp match, InlayerTarget target);
```

Rules are checked in order and the first whose `match` fits the path (or the full URL, off the app
origin) decides. `web` loads in the view, `native` calls `onNativeRoute`, `external` opens the system
browser.

## `InlayerMediaPolicy`

| Value    | What it does                                                                         |
| -------- | ------------------------------------------------------------------------------------ |
| `deny`   | Every request is refused                                                             |
| `prompt` | Granted, and the system asks for a permission the app doesn't hold yet (the default) |
| `grant`  | Granted when the app already holds the permission, with no prompt                    |

Only the app origin is ever granted, and only the camera and microphone.

## `bundleOrigin()`

`String bundleOrigin()` returns the origin the bundle is served from: `inlayer://localhost` on iOS
and `https://inlayer.localhost` on Android.
