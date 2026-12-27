---
"@inlayer/web": patch
"@inlayer/react-native": patch
---

Safer in-app navigation, and a hint when a page never connects.

- The page ignores a host navigation to `//host` or `/\host`, which would have left the app origin
- React Native debug builds warn when a page loads and doesn't call `inlayer()` within 10 seconds, so calls that wait for it no longer time out with no reason given
