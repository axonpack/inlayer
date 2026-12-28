## Unreleased

- iOS: the file server answers `Range` requests (206, `Content-Range`, 416 past the end) and sends
  `Content-Length` and `Accept-Ranges`, so a page's video can seek.
- iOS: a page's video plays inline.
- iOS: a page's video starts when it is tapped in the Flutter view (WebKit no longer asks for a user gesture before `play()`).

## 1.1.0

- No Flutter changes; released to match @inlayer/web 1.1.0.

## 1.0.0

- Disposing an `InlayerView` fails its open calls at once with `TIMEOUT` (`The view was closed`)
  instead of leaving them until their timeout, and stops the debug no-ready hint.
- Android: the page can't load `content://` URLs (`allowContentAccess` is off, as `file://`
  already was). Files picked from a file input still reach the page.
- Android: a file input that takes images or videos offers the camera next to the file picker, and
  opens it straight away with `capture`.
- `InlayerController.navigate(path)` moves the page with the web app's own router, as on React
  Native and KMP.
- Debug builds print a hint when a page loads and doesn't call `inlayer()` within 10 seconds.
- `InlayerView(timeouts: {...})` sets a timeout per page method for the controller's calls;
  `Duration.zero` means no timeout.
- A handler that throws `InlayerBridgeError` with its own uppercase code, such as
  `InlayerBridgeError('OUT_OF_STOCK', 'Sold out')`, fails the page's call with that code. Protocol
  codes and lowercase codes still arrive as `HANDLER_FAILED`.
- Android: `<input type=file>` opens the system file picker.
- A renderer crash no longer takes the app down on Android or leaves a blank page on iOS: the view
  reloads the page and `onWebError` reports it.
- iOS: `alert()`, `confirm()` and `prompt()` show native alerts instead of doing nothing.
- Debug builds make the page inspectable: Safari's Web Inspector (iOS 16.4+) and Chrome DevTools.
- iOS: the web view gets taps at once instead of after Flutter's gesture arena, so quick taps no
  longer get lost.
- iOS: `window.open()` goes through the routing rules, like `target="_blank"` links already did,
  instead of doing nothing.

## 0.4.1

- pub.dev links to the docs at https://axonpack.dev/docs/inlayer/ (`homepage` and `documentation`).

## 0.4.0

- Security: a path that climbs out of `inlayer-www` once percent-decoded (a `..` segment such as
  `/..%2Fx`, a NUL or a backslash) gets `404.html` with status 404.
- Breaking: the bridge protocol is now version 2. Update the page's `@inlayer/web` together with this
  package. A `ready` or reply from a page on another version is still read, so calls fail at once
  with `VERSION`, and `onWebError` gets `Protocol mismatch: …` once per page load.
- A call the page already got fails at once with `TIMEOUT` ("The page reloaded") when the page
  reloads, instead of waiting out the timeout. Calls still queued go to the new page.

## 0.3.0

- Breaking: signals no longer carry `$` on the wire. A message with no `id` is a signal, and the
  method name is always plain. Upgrade the page's `@inlayer/web` to 0.3.0 together with this package.
- Breaking: handlers use plain names only, and a signal from the page (`bridge.native.$track()`)
  runs the `track` handler and drops its result. `InlayerController.send(method, args)` sends any page method without
  waiting; `call` no longer takes `$` names. Migration: rename `$` handlers to their plain name and
  replace `call(r'$name')` with `send('name')`.
- `media` on `InlayerView` (`deny`, `prompt` or `grant`) answers the page's camera and microphone
  requests on Android and iOS. iOS needs `NSCameraUsageDescription` and
  `NSMicrophoneUsageDescription` in `Info.plist`.

## 0.1.0

- First release: `InlayerView` shows a web app's static build from Flutter assets on iOS and Android,
  served from a fixed in-app origin, with a two-way bridge to Dart, routing rules and back navigation.
- `dart run inlayer:bundle` copies the export into `inlayer-www/` and lists its folders in
  `pubspec.yaml`.
