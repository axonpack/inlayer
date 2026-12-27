# Public API

What the package exports, and why the list is this short. Reviewed before 1.0.

- [x] `InlayerView` passes through only `style`, `containerStyle`, `testID`, `onLoadStart`, `onLoadEnd`,
      `onLoadProgress`, `onError`, `onHttpError`, `injectedJavaScriptBeforeContentLoaded`, `onMessage`,
      `webviewDebuggingEnabled`, `bounces`, `pullToRefreshEnabled`, `allowsBackForwardNavigationGestures`,
      `textZoom` and `keyboardDisplayRequiresUserAction` (decision D4), plus `onRenderProcessGone` and
      `onContentProcessDidTerminate`, which `InlayerView` still calls after it reloads a crashed page, and `onNavigationStateChange`.
      The other web view props are gone: `source`, `onShouldStartLoadWithRequest` and the window and
      file-access settings would get around the routing, and every extra prop is one more to keep
      working after 1.0.
- [x] `onNavigationStateChange` stays too, called after `InlayerView`'s own handling, so an app can
      read `canGoBack` for its own Back button.
- [x] `bundleOrigin` stays: the README uses it to build URLs on the app origin.
- [x] `createBridge`, `BridgeOptions`, `InlayerBridge`, `InlayerViewProps`, `InlayerViewRef`, `RouteRule`,
      `RouteTarget`, `InlayerError`, `Caller`, `Handlers` and `InlayerContract` stay; each is in the README.
