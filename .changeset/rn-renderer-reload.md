---
"@inlayer/react-native": patch
---

The view reloads the page once when the web view's renderer stops.

- Before, a stopped renderer left the page blank on iOS and an unusable web view on Android. The view now reloads the same URL (on Android it swaps in a new web view) and reports it through `onWebError`. Your `onRenderProcessGone` and `onContentProcessDidTerminate` handlers are still called
