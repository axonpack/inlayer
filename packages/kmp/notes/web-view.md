# Web view

What the web view does on its own, so a page behaves as it does in the React Native host's web view.

- [x] Android: `<input type=file>` opens the system picker (`FileChooserParams.createIntent()` through `rememberLauncherForActivityResult`)
- [x] A renderer crash reloads the page and reports through `onWebError`: Android swaps in a new `WebView` (a dead renderer takes its `WebView` with it), iOS reloads the same `WKWebView`
- [x] iOS: `alert`, `confirm` and `prompt` as `UIAlertController`s from `UiDelegate`, shown over the top view controller; with nothing to show them on, they answer as cancelled
- [x] Inspectable in debug builds: `setWebContentsDebuggingEnabled` when the app is debuggable (Android), `inspectable` when `Platform.isDebugBinary` on iOS 16.4+
- [x] `window.open` and `target=_blank` go through the route rules: on iOS `UiDelegate.createWebView` and new-window links in `NavigationDelegate` call `open`, which loads `Web` targets in place; Android keeps one window, so both reach `shouldOverrideUrlLoading`
- [x] Android: `allowFileAccess` and `allowContentAccess` are off, since every file comes from the app origin
- [ ] Android: taking a photo from the file input (needs a `FileProvider`)
