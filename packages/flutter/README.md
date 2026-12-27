# inlayer

The Flutter host for inlayer. It shows a web app's static build (a Next.js export, a single-page app
or a plain static site) inside a Flutter app on iOS and Android. The files ship as Flutter assets and
are served from a fixed origin inside the app, with no local server. Every route resolves from the
build's own output, and the page and Dart call each other through a typed bridge.

Docs: [axonpack.dev/docs/inlayer/flutter](https://axonpack.dev/docs/inlayer/flutter/)

Every export, option and error code: [REFERENCE.md](REFERENCE.md).

Set up the web app with [`@inlayer/web`](https://github.com/axonpack/inlayer/tree/main/packages/web). Its README covers installing it, the build config for Next.js and Vite, and calling the app from the page.

## Requirements

- Flutter 3.50 or later, iOS 15.1+, Android 7 (API 24)+.
- On Android, a system web view that supports `WEB_MESSAGE_LISTENER` and `DOCUMENT_START_SCRIPT`.
  Without them the view fails to start.

## Install

```sh
flutter pub add inlayer
```

## Bundle the web build

Build the web app with `inlayer build` (see `@inlayer/web`), then copy the export into the Flutter
app. Run this in the folder that holds the app's `pubspec.yaml`:

```sh
dart run inlayer:bundle ../web/out
```

It replaces `inlayer-www/` with the export, puts `x.inlayer.html` in place of `x.html`, and lists every
folder of `inlayer-www/` under `flutter: assets:` in `pubspec.yaml`, since Flutter doesn't include
subfolders on its own. Its lines sit between two `# inlayer-www` comments, and a later run rewrites
only those lines. Run it again after each web build.

| Output or error                                                       | Exit code |
| --------------------------------------------------------------------- | --------- |
| `Copied <dir> into inlayer-www/ (<n> folders listed in pubspec.yaml)` | 0         |
| ``<dir>/_inlayer/routes.json is missing. Run `inlayer build` first.`` | 1         |
| `No pubspec.yaml in <folder>`                                         | 1         |
| `Usage: dart run inlayer:bundle <export dir>`                         | 64        |

Folders whose names start with `_` (`_inlayer/`, `_next/`) and file names with `[`, `]` or `$` all
reach the app.

## Show the web app

```dart
import 'dart:io';

import 'package:inlayer/inlayer.dart';

final controller = InlayerController();

InlayerView(
  path: '/items/42',
  controller: controller,
  handlers: {
    'getPlatform': (args) => Platform.operatingSystem,
    'track': (args) => analytics.log(args.first as String),
  },
  routes: [InlayerRoute(RegExp(r'^/native-only/'), InlayerTarget.native)],
  onNativeRoute: (path) => Navigator.of(context).pushNamed(path),
);
```

### `InlayerView`

| Parameter       | Type                                | What it does                                                                                                                                          |
| --------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `path`          | `String`                            | Path to open, default `/`. A new value moves the running page there, as a deep link would.                                                            |
| `handlers`      | `Map<String, InlayerHandler>`       | The methods the page can call. Each gets the arguments as a list and returns a JSON value, or a future of one.                                        |
| `routes`        | `List<InlayerRoute>`                | Rules for full page loads, checked in order. See below.                                                                                               |
| `controller`    | `InlayerController?`                | Calls the page, goes back, reloads.                                                                                                                   |
| `onNativeRoute` | `void Function(String path)?`       | Called when a `native` rule stops a load.                                                                                                             |
| `onBridgeCall`  | `void Function(InlayerBridgeCall)?` | Called after each call from the page, with `method`, `time` and the error code if it failed.                                                          |
| `onWebError`    | `void Function(InlayerWebError)?`   | Called with errors and rejections the page didn't catch (`message`, `stack`), and once per page load when the page speaks another protocol version.   |
| `devServerUrl`  | `String?`                           | In debug builds, loads this dev server instead of the bundle. Release builds ignore it.                                                               |
| `media`         | `InlayerMediaPolicy`                | Camera and microphone for the page: `deny`, `prompt` (default) or `grant`. See below.                                                                 |
| `timeouts`      | `Map<String, Duration>`             | Per-method timeouts for the controller's calls to the page, such as `{'confirmPayment': Duration.zero}`. `Duration.zero` means no timeout. Read once. |

Handlers use plain names. The page can call any of them without waiting by adding `$` (`$track`
runs the `track` handler), and then the return value and any error are dropped. To fail a call with your own code, throw `InlayerBridgeError('OUT_OF_STOCK', 'Sold out')`: an
uppercase code that isn't one of the protocol's (`UNKNOWN_METHOD`, `FORBIDDEN`, `HANDLER_FAILED`,
`VERSION`, `TIMEOUT`, `UNAVAILABLE`) reaches the page as it is, and any other code becomes
`HANDLER_FAILED` with your message. Anything else a handler throws reaches the page as
`HANDLER_FAILED` with the error's `toString()`.

In debug builds, when a page loads and doesn't call `inlayer()` within 10 seconds, the view prints a
line that starts with `inlayer: the page loaded 10 seconds ago and never called inlayer()`.

In debug builds, when the export has `_inlayer/contract.json`, the view prints a line for each
method the contract lists that `handlers` lacks, and for each handler the contract doesn't list.

### `InlayerController`

| Method                 | What it does                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `call(method, [args])` | Calls a `web` method of the page and completes with its result. Calls wait until the page has loaded its bridge. |
| `send(method, [args])` | Sends a `web` method to the page as a signal, without waiting. Its result and errors are dropped.                |
| `navigate(path)`       | Moves the page to `path` with the web app's own router, once the page is ready.                                  |
| `goBack()`             | Goes back in the web app's history.                                                                              |
| `reload()`             | Reloads the page.                                                                                                |

Pass plain names to both: `send('showBanner', ['Saved'])` reaches the page's `showBanner` handler.
Calls fail with an `InlayerBridgeError` whose `code`
is `UNKNOWN_METHOD`, `HANDLER_FAILED`, `VERSION` or `TIMEOUT` (no answer in 30 seconds, or in the method's `timeouts` entry),
`UNAVAILABLE` when no `InlayerView` uses the controller, or the page handler's own uppercase code. When the page reloads, a call it already got
fails at once with `TIMEOUT` and the message `The page reloaded`, and a call still waiting for the
page goes to the new one. When the `InlayerView` is disposed, every open call fails at once with
`TIMEOUT` and the message `The view was closed`. When the page was built with another protocol version, `onWebError` gets
`Protocol mismatch: the page speaks 1 and the app speaks 2. …` once per page load. Upgrade the page's
`@inlayer/web` together with this package.

`bundleOrigin()` returns the origin the bundle is served from: `inlayer://localhost` on iOS and
`https://inlayer.localhost` on Android.

### Routing rules

- A load on the app's origin stays in the web view unless a rule says otherwise.
- A load on any other origin opens in the system browser unless a rule says otherwise.
- `InlayerTarget.native` stops the load and calls `onNativeRoute` with the path.
- Rules see full page loads only. Client-side navigation inside the web app (Next's `Link`, React
  Router) never reaches them, so for a path a rule owns, link with a plain `<a>`, call
  `location.assign`, or add a bridge method. Frames inside the page load on their own terms.

### Camera and microphone

The page can call `getUserMedia`, and `media` decides what it gets. Only pages from the app's origin
are ever granted, and only the camera and microphone.

| `media`            | What happens                                                                    |
| ------------------ | ------------------------------------------------------------------------------- |
| `deny`             | Every request is refused                                                        |
| `prompt` (default) | Granted, and the system asks first when the app doesn't hold the permission yet |
| `grant`            | Granted when the app already holds the permission, with no prompt               |

A new `media` value applies to the next request. A dev server (`devServerUrl`) isn't the app's
origin, so its requests are refused.

On Android, declare `android.permission.CAMERA` and `android.permission.RECORD_AUDIO` in the app's
manifest for whatever the page may use. Missing permissions are requested at runtime. A frame on the
same origin counts as the page, since Android doesn't say which frame asked.

On iOS, add `NSCameraUsageDescription` and `NSMicrophoneUsageDescription` to the app's
`Info.plist`. Without them WebKit gives the page no `navigator.mediaDevices` at all. Only the main
frame is granted, and iOS's own permission dialog is the only one the user sees. WebKit keeps a
camera or microphone grant after it's given, across navigations, until the page is reloaded or the
view goes away. A stricter `media` takes effect at the next reload. A refusal isn't kept.

### Back navigation

On Android, the back button walks the web history while there is any, through a `PopScope`. That
needs a route above the view, which `MaterialApp`, `CupertinoApp` and `WidgetsApp` with
`onGenerateRoute` all give. On iOS the swipe from the left edge walks the web history.

Android's web view skips history entries that were added without a user gesture. So after a new
`path` moves the page, `goBack()` on Android goes one entry further back than on iOS.

## Web view behaviour

What the web view does on its own, the same as in the React Native host:

- On Android, `<input type=file>` opens the system file picker, with the camera offered next to it
  when the input takes images or videos (`accept` empty, `image/*`, `video/*` or a matching
  extension). With the `capture` attribute the camera opens straight away. When the app declares
  `android.permission.CAMERA` and doesn't hold it yet, the input asks for it first, and if the user
  refuses, only the picker shows. The library declares a `FileProvider` with the authority
  `${applicationId}.inlayer.files` for the camera's output, so it doesn't clash with the app's own
  providers.
- When the web view's renderer stops (it crashed, or the system killed it for memory), the view
  reloads the page on the same URL and `onWebError` gets `The web view's renderer stopped; reloaded
  <url>`. Calls the old page had already received fail with `TIMEOUT`.
- On iOS, `alert()`, `confirm()` and `prompt()` show native alerts. Android's web view shows its
  own.
- In debug builds the page can be inspected: Safari's Web Inspector on iOS 16.4+, and Chrome
  DevTools (`chrome://inspect`) on Android. Release builds can't be inspected.
- On Android the page can't load `file://` or `content://` URLs (`allowFileAccess` and
  `allowContentAccess` are off). Every file it needs comes from the app origin, and files picked
  from a file input still reach it.
- `window.open()` and links with `target="_blank"` don't open a second web view. The URL goes
  through the routing rules like any navigation: a page of the app opens in place, and other origins
  open in the system browser.

## Storage

`localStorage` and `IndexedDB` stay across launches and app updates, since the origin never changes.
Cookies don't work on iOS, and secrets belong in the Keychain or Keystore behind a bridge method.
The repo's README has the details ([Storage](../../README.md#storage)).

## Security

- Only pages from the app's origin, in the main frame, can call `handlers`. Anything else gets
  `FORBIDDEN`. Only the names in `handlers` can be called.
- Messages are JSON text. Nothing from the page runs as Dart or native code.
- The web app gets no file access and no cleartext traffic. Every HTML response carries the Content
  Security Policy that `inlayer build` wrote.

## Example

`example/` shows the shared site in `example/web` of the repo and implements the native side of its
bridge. Its README has the steps. The Maestro flows in `example/e2e` at the repo root check it on an
iOS simulator and an Android emulator; every host's example runs the same flows.

## Tests

| Command                                                                                                                      | What it checks                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `flutter test`                                                                                                               | The bridge protocol against `spec/fixtures/rpc.json`, routing rules, the contract check and the bundle step         |
| `maestro test -e APP_ID=dev.axonpack.inlayer.flutterexample -e HOST=flutter example/e2e/bridge-and-routing.yaml` (repo root) | Calls both ways, `$` signals, each kind of route, reloads, back, a new `path` and a native rule, in the example app |
| `maestro test -e APP_ID=dev.axonpack.inlayer.flutterexample example/e2e/media-android.yaml`                                  | Android only: `prompt` with the user allowing, `deny` while the app holds `CAMERA`, and `grant` with and without it |
| `maestro test -e APP_ID=dev.axonpack.inlayer.flutterexample example/e2e/media-ios.yaml`                                      | iOS only: `prompt`, `deny` while the app holds the camera permission, and `grant` with and without it               |

The route resolver and the transport live in the shared native core (`native/` in the repo) and are
tested there.

## Publishing

The plugin builds the shared native core through two links, `ios/inlayer/Sources/inlayer/core` and
`android/src/main/core`. pub.dev ships only files inside the package, so run `tool/prepublish.sh`
before `dart pub publish` to replace the links with copies, and `git checkout -- ios android`
afterwards.

## License

MIT
