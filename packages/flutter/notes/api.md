# Public API

What `package:inlayer/inlayer.dart` exports. Reviewed before 1.0.

- [x] The library already lists its exports with `show`: `InlayerView`, `InlayerController`,
      `InlayerMediaPolicy`, `bundleOrigin`, `InlayerRoute`, `InlayerTarget`, `InlayerBridgeCall`,
      `InlayerBridgeError`, `InlayerHandler` and `InlayerWebError`. Each is in the README; nothing to remove.
- [x] `InlayerRpc` and the rest of `lib/src` stay private to the package.
- [x] The Android plugin compiles the shared core from `native/android`, whose classes are now
      `internal`. They're used only inside the plugin's own module, so nothing changes for apps.
