package dev.axonpack.inlayer

import platform.Foundation.NSURL
import platform.Foundation.NSURLRequest
import platform.UIKit.UIApplication
import platform.WebKit.WKNavigationAction
import platform.WebKit.WKNavigationActionPolicy
import platform.WebKit.WKNavigationDelegateProtocol
import platform.WebKit.WKWebView
import platform.darwin.NSObject
import platform.WebKit.WKNavigationActionPolicy.WKNavigationActionPolicyAllow as ALLOW
import platform.WebKit.WKNavigationActionPolicy.WKNavigationActionPolicyCancel as CANCEL

/** Applies the route rules to main-frame navigations, and reloads the page when its renderer dies. */
internal class NavigationDelegate(
    val origin: String,
    var rules: List<RouteRule>,
    var onNativeRoute: (String) -> Unit,
    private val bridge: Bridge,
) : NSObject(),
    WKNavigationDelegateProtocol {
    override fun webView(
        webView: WKWebView,
        decidePolicyForNavigationAction: WKNavigationAction,
        decisionHandler: (WKNavigationActionPolicy) -> Unit,
    ) {
        val action = decidePolicyForNavigationAction
        val frame = action.targetFrame
        // Frames inside the page load on their own terms; the route rules see top-level loads only.
        if (frame != null && !frame.isMainFrame()) return decisionHandler(ALLOW)
        // A link that asks for a new window (no target frame) opens in place, like window.open.
        if (frame == null) {
            open(webView, action.request)
            return decisionHandler(CANCEL)
        }
        val url = action.request.URL ?: return decisionHandler(ALLOW)
        decisionHandler(if (route(url)) ALLOW else CANCEL)
    }

    /** `window.open` and `target=_blank`: no second web view; the route rules decide, and `Web` loads in place. */
    fun open(
        webView: WKWebView,
        request: NSURLRequest,
    ) {
        val url = request.URL ?: return
        if (route(url)) webView.loadRequest(request)
    }

    /** Applies the rules to a top-level [url]. Returns true when it should load in the web view. */
    private fun route(url: NSURL): Boolean {
        val (target, path) = routeTarget(url.absoluteString ?: "", origin, rules)
        when (target) {
            RouteTarget.Web -> return true
            RouteTarget.Native -> onNativeRoute(path)
            RouteTarget.External -> UIApplication.sharedApplication.openURL(url, emptyMap<Any?, Any>(), null)
        }
        return false
    }

    // Like webViewWebContentProcessDidTerminate in React Native's InlayerWebViewImpl.m, plus the reload (D11).
    override fun webViewWebContentProcessDidTerminate(webView: WKWebView) {
        val url = webView.URL?.absoluteString
        webView.reload()
        bridge.onWebError?.invoke("The web view's renderer stopped; reloaded $url", null)
    }
}
