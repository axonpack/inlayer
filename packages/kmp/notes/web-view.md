# Web view

What the web view does on its own, so a page behaves as it does in the React Native host's web view.

- [x] Android: `<input type=file>` opens the system picker (`FileChooserParams.createIntent()` through `rememberLauncherForActivityResult`)
- [x] A renderer crash reloads the page and reports through `onWebError`: Android swaps in a new `WebView` (a dead renderer takes its `WebView` with it), iOS reloads the same `WKWebView`
- [x] iOS: `alert`, `confirm` and `prompt` as `UIAlertController`s from `UiDelegate`, shown over the top view controller; with nothing to show them on, they answer as cancelled
- [ ] Android: taking a photo from the file input (needs a `FileProvider`)
