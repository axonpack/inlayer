# Public API

What `dev.axonpack:inlayer` makes public, checked by `inlayer.api` and `inlayer.klib.api`.

- [x] The module builds with `explicitApi()`, so a new public name has to say `public`.
- [x] The shared core from `native/android` (`RouteTable`, `Resolution`, `RouteResolver`,
      `parseRouteTable`, `InlayerBridge`, `InlayerSender`, `InlayerFiles`, `InlayerMedia`,
      `InlayerMediaDecision`, `InlayerMediaPolicy`, `InlayerRequestInterceptor`) is `internal`. It
      compiles into each host's own module (KMP, React Native, Flutter), so `internal` still works there,
      and core refactors no longer change this package's API.
- [x] Public: `InlayerView`, `rememberInlayerState`, `InlayerState`, `Bridge`, `Args`, `BridgeException`,
      `RouteRule`, `RouteTarget` and `MediaPolicy`. Each is in the README.
