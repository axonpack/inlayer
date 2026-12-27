package dev.axonpack.inlayer

import platform.AVFoundation.AVAuthorizationStatusAuthorized
import platform.AVFoundation.AVCaptureDevice
import platform.AVFoundation.AVMediaTypeAudio
import platform.AVFoundation.AVMediaTypeVideo
import platform.AVFoundation.authorizationStatusForMediaType
import platform.UIKit.UIAlertAction
import platform.UIKit.UIAlertActionStyleCancel
import platform.UIKit.UIAlertActionStyleDefault
import platform.UIKit.UIAlertController
import platform.UIKit.UIAlertControllerStyleAlert
import platform.UIKit.UITextField
import platform.UIKit.UIViewController
import platform.WebKit.WKFrameInfo
import platform.WebKit.WKMediaCaptureType
import platform.WebKit.WKNavigationAction
import platform.WebKit.WKPermissionDecision
import platform.WebKit.WKPermissionDecision.WKPermissionDecisionDeny
import platform.WebKit.WKPermissionDecision.WKPermissionDecisionGrant
import platform.WebKit.WKSecurityOrigin
import platform.WebKit.WKUIDelegateProtocol
import platform.WebKit.WKWebView
import platform.WebKit.WKWebViewConfiguration
import platform.WebKit.WKWindowFeatures
import platform.darwin.NSObject

/**
 * The web view's UI delegate: answers the page's camera and microphone requests with [policy] (WebKit's
 * own prompt never shows), and shows `alert`, `confirm` and `prompt` as native alerts.
 */
internal class UiDelegate(
    var policy: MediaPolicy,
    private val navigation: NavigationDelegate,
) : NSObject(),
    WKUIDelegateProtocol {
    override fun webView(
        webView: WKWebView,
        requestMediaCapturePermissionForOrigin: WKSecurityOrigin,
        initiatedByFrame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: (WKPermissionDecision) -> Unit,
    ) {
        val origin = requestMediaCapturePermissionForOrigin
        val port = if (origin.port == 0L) "" else ":${origin.port}"
        val needed =
            when (type) {
                WKMediaCaptureType.WKMediaCaptureTypeCamera -> listOf(Capture.Video)
                WKMediaCaptureType.WKMediaCaptureTypeMicrophone -> listOf(Capture.Audio)
                else -> listOf(Capture.Video, Capture.Audio)
            }
        val from = "${origin.protocol}://${origin.host}$port"
        val granted = grantsMedia(policy, from, initiatedByFrame.isMainFrame(), needed, ::held, IOS_ORIGIN)
        decisionHandler(if (granted) WKPermissionDecisionGrant else WKPermissionDecisionDeny)
    }

    // window.open, like createWebViewWithConfiguration in React Native's InlayerWebViewImpl.m: no second web view.
    override fun webView(
        webView: WKWebView,
        createWebViewWithConfiguration: WKWebViewConfiguration,
        forNavigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures,
    ): WKWebView? {
        navigation.open(webView, forNavigationAction.request)
        return null
    }

    // alert, confirm and prompt, like the panels in React Native's InlayerWebViewImpl.m.
    override fun webView(
        webView: WKWebView,
        runJavaScriptAlertPanelWithMessage: String,
        initiatedByFrame: WKFrameInfo,
        completionHandler: () -> Unit,
    ) {
        val alert = alert(runJavaScriptAlertPanelWithMessage)
        alert.addAction(UIAlertAction.actionWithTitle("OK", UIAlertActionStyleDefault) { completionHandler() })
        present(alert, webView, completionHandler)
    }

    override fun webView(
        webView: WKWebView,
        runJavaScriptConfirmPanelWithMessage: String,
        initiatedByFrame: WKFrameInfo,
        completionHandler: (Boolean) -> Unit,
    ) {
        val alert = alert(runJavaScriptConfirmPanelWithMessage)
        alert.addAction(UIAlertAction.actionWithTitle("Cancel", UIAlertActionStyleCancel) { completionHandler(false) })
        alert.addAction(UIAlertAction.actionWithTitle("OK", UIAlertActionStyleDefault) { completionHandler(true) })
        present(alert, webView) { completionHandler(false) }
    }

    override fun webView(
        webView: WKWebView,
        runJavaScriptTextInputPanelWithPrompt: String,
        defaultText: String?,
        initiatedByFrame: WKFrameInfo,
        completionHandler: (String?) -> Unit,
    ) {
        val alert = alert(runJavaScriptTextInputPanelWithPrompt)
        alert.addTextFieldWithConfigurationHandler { it?.text = defaultText }
        alert.addAction(UIAlertAction.actionWithTitle("Cancel", UIAlertActionStyleCancel) { completionHandler(null) })
        alert.addAction(
            UIAlertAction.actionWithTitle("OK", UIAlertActionStyleDefault) {
                completionHandler((alert.textFields?.firstOrNull() as? UITextField)?.text)
            },
        )
        present(alert, webView) { completionHandler(null) }
    }

    private fun alert(message: String) =
        UIAlertController.alertControllerWithTitle(null, message, UIAlertControllerStyleAlert)

    /** Shows [alert] over whatever the app shows; with nothing to show it on, answers with [otherwise]. */
    private fun present(
        alert: UIAlertController,
        webView: WKWebView,
        otherwise: () -> Unit,
    ) {
        var top: UIViewController = webView.window?.rootViewController ?: return otherwise()
        while (true) top = top.presentedViewController ?: break
        top.presentViewController(alert, animated = true, completion = null)
    }

    private fun held(capture: Capture): Boolean {
        val type = if (capture == Capture.Video) AVMediaTypeVideo else AVMediaTypeAudio
        return AVCaptureDevice.authorizationStatusForMediaType(type) == AVAuthorizationStatusAuthorized
    }
}
