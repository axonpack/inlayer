# Public API

What the package exports. Reviewed before 1.0.

- [x] `@inlayer/web`: `inlayer`, `InlayerOptions`, `WebBridge`, `InlayerError`, `Caller`, `Handlers`,
      `InlayerContract` and `ErrorCode`. All are used in the README; nothing to remove.
- [x] `@inlayer/web/next`: `withInlayer` and `placeholderParams`; `@inlayer/web/vite`: `inlayer`. Both stay.
- [x] `@inlayer/web/host` is internal: only `@inlayer/react-native` imports it, and the two release
      together at one version. It isn't covered by semver, so it isn't trimmed. A few of its exports
      (`PeerOptions`, `PROTOCOL`, `Sender`) have no user today; they can go whenever the host changes.
