# Web view

What the web view does on its own, so a page behaves as it does in the React Native host's web view.

- [x] Android: `<input type=file>` opens the system picker (`FileChooserParams.createIntent()` through `rememberLauncherForActivityResult`)
- [x] A renderer crash reloads the page and reports through `onWebError`: Android swaps in a new `WebView` (a dead renderer takes its `WebView` with it), iOS reloads the same `WKWebView`
- [x] iOS: `alert`, `confirm` and `prompt` as `UIAlertController`s from `UiDelegate`, shown over the top view controller; with nothing to show them on, they answer as cancelled
- [x] Inspectable in debug builds: `setWebContentsDebuggingEnabled` when the app is debuggable (Android), `inspectable` when `Platform.isDebugBinary` on iOS 16.4+
- [x] `window.open` and `target=_blank` go through the route rules: on iOS `UiDelegate.createWebView` and new-window links in `NavigationDelegate` call `open`, which loads `Web` targets in place; Android keeps one window, so both reach `shouldOverrideUrlLoading`
- [x] Android: `allowFileAccess` and `allowContentAccess` are off, since every file comes from the app origin
- [x] Android: the file input offers the camera (or opens it, with `capture`) through `native/android`'s `InlayerFileChooser` and its `InlayerFileProvider` (`${applicationId}.inlayer.files`, `res/xml/inlayer_file_paths.xml`); `CAMERA` is asked for first when the app declares it
- [x] iOS: `SchemeHandler` answers `Range` requests through `respond(byteRanges = true)` (206, `Content-Range`, 416 past the end, `Content-Length`, `Accept-Ranges`), which WebKit's media loader needs to seek; the web view plays video inline (`allowsInlineMediaPlayback`)
