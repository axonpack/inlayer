import { EVENT } from "@inlayer/web/host";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { ComponentType, Ref } from "react";
import { BackHandler, Linking, Platform } from "react-native";

import { LOAD_MARKER } from "../consts/message.const";
import { bundleOrigin, TRANSPORT_SCRIPT } from "../consts/web-view.const";
import { isInlayerMessage } from "../utils/inlayer-message.util";
import { createBridge, wire } from "../services/bridge.service";
import type { InlayerViewProps, InlayerViewRef } from "../types/inlayer-view.type";
import { decideNavigation } from "../utils/navigation-decision.util";
import { createRendererRecovery } from "../utils/renderer-recovery.util";
import VendoredWebView from "../webview/WebView";
import type { WebViewProps } from "../webview/WebView";
import type { WebViewMessageEvent } from "../webview/WebViewTypes";

declare const __DEV__: boolean;

const BRIDGE_CHANGED =
  "inlayer: InlayerView keeps the bridge it was mounted with, so the new `bridge` prop is ignored. Create the bridge once (outside render or in useMemo), or give the view a new `key`.";

/** The methods InlayerView uses on the web view's ref. */
type WebViewHandle = { goBack(): void; reload(): void; injectJavaScript(script: string): void };
// The platform files (`WebView.ios.tsx`, `WebView.android.tsx`) forward a ref; the fallback the
// type checker sees doesn't declare one.
const WebView = VendoredWebView as unknown as ComponentType<
  WebViewProps & { ref?: Ref<WebViewHandle> }
>;

/** Shows the bundled web app (or a dev server) and connects it to the app through `bridge`. */
export const InlayerView = forwardRef<InlayerViewRef, InlayerViewProps>(function InlayerView(
  { path = "/", bridge, routes, onNativeRoute, media = "prompt", devServerUrl, ...props },
  ref,
) {
  const webView = useRef<WebViewHandle>(null);
  const origin = __DEV__ && devServerUrl ? devServerUrl.replace(/\/$/, "") : bundleOrigin();
  const [initialUri] = useState(() => origin + path);
  // Android can't revive a web view whose renderer died, so a new one replaces it (a new `key`)
  // and opens `uri`, the page the old one was on.
  const [replacement, setReplacement] = useState({ key: 0, uri: initialUri });
  const [canGoBack, setCanGoBack] = useState(false);
  const pageUrl = useRef(initialUri);
  // The send callback runs later, from the bridge, so reading the refs there is safe.
  // oxlint-disable-next-line react/refs
  const [link] = useState(() =>
    wire(bridge ?? createBridge({ native: {} }), origin, (text) => {
      // Only a page on the app's own origin hears from the app.
      if (pageUrl.current !== origin && !pageUrl.current.startsWith(`${origin}/`)) return;
      const event = `new MessageEvent(${JSON.stringify(EVENT)}, { data: ${JSON.stringify(text)} })`;
      webView.current?.injectJavaScript(`window.dispatchEvent(${event}); true;`);
    }),
  );

  useEffect(() => link.detach, [link]);

  const firstBridge = useRef(bridge);
  useEffect(() => {
    if (__DEV__ && bridge !== firstBridge.current) console.warn(BRIDGE_CHANGED);
  }, [bridge]);

  useImperativeHandle(ref, () => ({
    goBack: () => webView.current?.goBack(),
    reload: () => webView.current?.reload(),
    navigate: (to: string) => link.navigate(to),
  }));

  // A new `path` (for example from a deep link) moves the page without reloading it. The bridge
  // holds it until the page is ready.
  const firstPath = useRef(path);
  useEffect(() => {
    if (path === firstPath.current) return;
    firstPath.current = path;
    link.navigate(path);
  }, [path, link]);

  // After the renderer dies the page reloads once. If it dies again before the reloaded page
  // finishes loading, it stays down and only reports.
  const [recovery] = useState(createRendererRecovery);
  const rendererStopped = () => {
    const { reload, message } = recovery.stopped(pageUrl.current);
    if (!reload) {
      link.report(message);
      return;
    }
    const url = pageUrl.current;
    link.reset();
    if (Platform.OS === "android") {
      setReplacement((last) => ({ key: last.key + 1, uri: url }));
      setCanGoBack(false);
    } else webView.current?.reload();
    link.report(message);
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack) return false;
      webView.current?.goBack();
      return true;
    });
    return () => subscription.remove();
  }, [canGoBack]);

  return (
    <WebView
      allowsBackForwardNavigationGestures
      // Android turns this on for debug builds by itself; iOS needs the prop.
      webviewDebuggingEnabled={__DEV__}
      // One window on Android, so window.open and target=_blank load here, through the route rules.
      setSupportMultipleWindows={false}
      // iOS plays a page's video inline only with this; otherwise it opens the full-screen player.
      allowsInlineMediaPlayback
      {...props}
      key={replacement.key}
      ref={webView}
      source={{ uri: replacement.uri }}
      originWhitelist={[`${origin}*`]}
      // Ours runs first, so the transport exists before the app's own script (a debugging hook, say).
      injectedJavaScriptBeforeContentLoaded={
        props.injectedJavaScriptBeforeContentLoaded
          ? `${TRANSPORT_SCRIPT}\n${props.injectedJavaScriptBeforeContentLoaded}`
          : TRANSPORT_SCRIPT
      }
      // Read by the media handlers in InlayerPackage (Android) and InlayerSchemeSetup (iOS).
      mediaCapturePermissionGrantType={media}
      onMessage={(event: WebViewMessageEvent) => {
        const { data, url, mainFrame } = event.nativeEvent;
        // Anything that isn't the bridge's goes to the app's own handler.
        if (!isInlayerMessage(data)) return props.onMessage?.(event);
        if (data === LOAD_MARKER) {
          // A new document: hold messages for it until its bridge says it's ready. Only the main
          // frame starts one; a frame inside the page can't reset the bridge.
          if (mainFrame !== true) return;
          pageUrl.current = url;
          link.reset();
          return;
        }
        link.receive(data, url, mainFrame === true).catch(() => {});
      }}
      onLoadStart={(event) => {
        pageUrl.current = event.nativeEvent.url;
        props.onLoadStart?.(event);
      }}
      onLoadEnd={(event) => {
        recovery.loaded();
        props.onLoadEnd?.(event);
      }}
      onRenderProcessGone={(event) => {
        rendererStopped();
        props.onRenderProcessGone?.(event);
      }}
      onContentProcessDidTerminate={(event) => {
        rendererStopped();
        props.onContentProcessDidTerminate?.(event);
      }}
      onNavigationStateChange={(state) => {
        pageUrl.current = state.url;
        setCanGoBack(state.canGoBack);
        props.onNavigationStateChange?.(state);
      }}
      onShouldStartLoadWithRequest={(request) => {
        const decision = decideNavigation(request, origin, routes);
        if (decision.native !== undefined) onNativeRoute?.(decision.native);
        if (decision.external) Linking.openURL(decision.external).catch(() => {});
        return decision.load;
      }}
    />
  );
});
