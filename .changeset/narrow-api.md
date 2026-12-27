---
"@inlayer/react-native": minor
"@inlayer/web": minor
---

The public API is smaller before 1.0. This is a breaking change.

- `InlayerView` passes through only these web view props: `style`, `containerStyle`, `testID`, `onLoadStart`, `onLoadEnd`, `onLoadProgress`, `onError`, `onHttpError`, `injectedJavaScriptBeforeContentLoaded`, `onMessage`, `webviewDebuggingEnabled`, `bounces`, `pullToRefreshEnabled`, `allowsBackForwardNavigationGestures`, `textZoom`, `keyboardDisplayRequiresUserAction`, `onRenderProcessGone`, `onContentProcessDidTerminate` and `onNavigationStateChange`. Any other prop is now a type error
- `@inlayer/web/host` is internal. Only `@inlayer/react-native` should import it, and it can change in any release
- The Kotlin Multiplatform library (`dev.axonpack:inlayer`) no longer exposes the shared Android core: `RouteTable`, `Resolution`, `RouteResolver`, `parseRouteTable`, `InlayerBridge`, `InlayerSender`, `InlayerFiles`, `InlayerMedia`, `InlayerMediaDecision`, `InlayerMediaPolicy` and `InlayerRequestInterceptor` are internal

Migration:

- `onShouldStartLoadWithRequest`: move the decision into `routes` (`web`, `native` or `external`) and handle `native` paths in `onNativeRoute`
- `source`, `originWhitelist`, `mediaCapturePermissionGrantType`: use `path`, `devServerUrl` and `media`
- Other web view props: open an issue with the prop and what it's for
- Kotlin: use `InlayerView`, `Bridge` and `MediaPolicy`. Serving a `WebView` you create yourself is no longer supported; open an issue if you need it
