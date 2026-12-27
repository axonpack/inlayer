---
"@inlayer/react-native": patch
---

`window.open()` and `target="_blank"` links work on Android.

- They load in the view through the routing rules, as on iOS: a page of the app opens in place and other origins open in the system browser. Before, Android opened them in a detached web view, which sent app pages to the browser
