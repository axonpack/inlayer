---
"@inlayer/web": minor
"@inlayer/react-native": minor
---

The bridge protocol is now version 2, and a version mismatch is reported instead of failing silently.

- Breaking: update `@inlayer/web` and every host together (`@inlayer/react-native`, `inlayer` on pub, `dev.axonpack:inlayer`). The messages are the same as in 0.3.0, but they carry `v: 2`
- A `ready` or a reply from the other side is read whatever its version, so a call across versions fails at once with `VERSION` instead of timing out
- The app's `onWebError` gets `Protocol mismatch: the page speaks 1 and the app speaks 2. …` once per page load. The page logs the same with `console.error`
- `@inlayer/web/host`: `createPeer` takes `onMismatch(version)`, and `mismatchMessage` builds the report text
