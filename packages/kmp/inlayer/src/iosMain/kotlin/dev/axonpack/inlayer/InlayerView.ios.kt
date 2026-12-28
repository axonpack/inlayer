package dev.axonpack.inlayer

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.UIKitInteropProperties
import androidx.compose.ui.viewinterop.UIKitView
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.readValue
import kotlinx.coroutines.launch
import platform.CoreGraphics.CGRectZero
import platform.Foundation.NSBundle
import platform.Foundation.NSSelectorFromString
import platform.Foundation.NSString
import platform.Foundation.NSURL
import platform.Foundation.NSURLRequest
import platform.Foundation.NSUTF8StringEncoding
import platform.Foundation.stringWithContentsOfFile
import platform.WebKit.WKWebView
import platform.WebKit.WKWebViewConfiguration
import kotlin.experimental.ExperimentalNativeApi
import kotlin.native.Platform

@OptIn(ExperimentalForeignApi::class, ExperimentalNativeApi::class)
@Composable
public actual fun InlayerView(
    state: InlayerState,
    bridge: Bridge,
    modifier: Modifier,
    rules: List<RouteRule>,
    onNativeRoute: (path: String) -> Unit,
    media: MediaPolicy,
    devServerUrl: String?,
) {
    val scope = rememberCoroutineScope()
    // WebKit only takes a scheme handler before the web view exists, and keeps its delegates weakly.
    val origin = remember { pageOrigin(devServerUrl, Platform.isDebugBinary, IOS_ORIGIN) }
    val delegate = remember { NavigationDelegate(origin, rules, onNativeRoute, bridge) }
    delegate.rules = rules
    delegate.onNativeRoute = onNativeRoute
    val uiDelegate = remember { UiDelegate(media, delegate) }
    uiDelegate.policy = media
    val webView =
        remember {
            lateinit var webView: WKWebView
            lateinit var transport: WebTransport
            transport =
                WebTransport(origin) { text, sender, mainFrame ->
                    scope.launch { bridge.receive(text, sender, mainFrame)?.let { transport.send(webView, it) } }
                }
            val configuration =
                WKWebViewConfiguration().apply {
                    setURLSchemeHandler(SchemeHandler(), IOS_SCHEME)
                    // Without it iOS opens a page's video in the full-screen player.
                    allowsInlineMediaPlayback = true
                    transport.install(userContentController)
                }
            webView = WKWebView(CGRectZero.readValue(), configuration)
            webView.navigationDelegate = delegate
            webView.UIDelegate = uiDelegate
            webView.allowsBackForwardNavigationGestures = true
            // Safari's Web Inspector can attach in debug builds (iOS 16.4+), as in React Native (InlayerWebViewImpl.m).
            if (Platform.isDebugBinary && webView.respondsToSelector(NSSelectorFromString("setInspectable:"))) {
                webView.inspectable = true
            }
            if (Platform.isDebugBinary) bridge.onNoReady = { println(Bridge.NO_READY_MESSAGE) }
            bridge.scope = scope
            bridge.origin = origin
            bridge.transport = { transport.send(webView, it) }
            state.bridge = bridge
            state.goBackHandler = { webView.canGoBack.also { if (it) webView.goBack() } }
            state.reloadHandler = { webView.reload() }
            NSURL.URLWithString(origin + state.initialPath)?.let { webView.loadRequest(NSURLRequest(it)) }
            webView
        }
    if (Platform.isDebugBinary) {
        LaunchedEffect(Unit) {
            val path = NSBundle.mainBundle.resourcePath + "/inlayer-www/$CONTRACT_PATH"
            NSString.stringWithContentsOfFile(path, NSUTF8StringEncoding, null)?.let { contract ->
                contractWarnings(contract, bridge.handlerNames).forEach(::println)
            }
        }
    }
    DisposableEffect(webView) {
        onDispose {
            bridge.detach()
            webView.configuration.userContentController.removeScriptMessageHandlerForName(NAME)
        }
    }
    UIKitView(
        factory = { webView },
        modifier = modifier,
        // Without it the page is hidden from VoiceOver (and from UI tests).
        properties = UIKitInteropProperties(isNativeAccessibilityEnabled = true),
    )
}
