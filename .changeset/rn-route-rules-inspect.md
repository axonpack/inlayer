---
"@inlayer/react-native": patch
---

Route rules with the `g` or `y` flag match every time, and the page is inspectable in iOS debug builds.

- A rule such as `/^\/scan/g` matched only every other time, because the regex kept its `lastIndex`. Rules now match the same way on every call
- `InlayerView` sets `webviewDebuggingEnabled` to `__DEV__`, so Safari's Develop menu lists the page in a debug build, as Chrome already did on Android
