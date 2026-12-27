---
"@inlayer/web": major
"@inlayer/react-native": major
---

1.0.0: the wire protocol, the origins and the public API are now stable.

- Protocol version 2 and the origins `inlayer://localhost` (iOS) and `https://inlayer.localhost` (Android) stay as they are for every 1.x release
- The exports of `@inlayer/web` and `@inlayer/react-native`, and `InlayerView`'s props, follow semver from here. A breaking change waits for 2.0
- All four packages share this version: `@inlayer/web`, `@inlayer/react-native`, `inlayer` on pub.dev and `dev.axonpack:inlayer` on Maven Central
