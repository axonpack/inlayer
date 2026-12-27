package dev.axonpack.inlayer

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.net.Uri
import android.util.Log
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.launch

@SuppressLint("SetJavaScriptEnabled")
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
    val app = LocalContext.current
    val debuggable = app.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
    val currentRules by rememberUpdatedState(rules)
    val currentOnNativeRoute by rememberUpdatedState(onNativeRoute)
    val currentMedia by rememberUpdatedState(media)
    var canGoBack by remember { mutableStateOf(false) }
    // One runtime permission request at a time; a request that overlaps it gets what the app holds.
    var asked by remember { mutableStateOf<(() -> Unit)?>(null) }
    val askLauncher =
        rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
            asked?.invoke()
            asked = null
        }
    // `<input type=file>`: one system picker at a time, with the camera when the input takes images or
    // videos (InlayerWebViewModule in React Native).
    val chooser = remember { InlayerFileChooser(app) }
    var picking by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    val pickLauncher =
        rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
            picking?.onReceiveValue(chooser.result(it.resultCode, it.data))
            picking = null
        }
    val origin = remember { pageOrigin(devServerUrl, debuggable, InlayerRequestInterceptor.ORIGIN) }
    // A dead renderer takes its WebView with it, so a crash swaps in a new one on the same path (D11).
    var generation by remember { mutableStateOf(0) }
    var openPath by remember { mutableStateOf(state.initialPath) }

    if (debuggable) {
        LaunchedEffect(Unit) {
            val contract =
                runCatching {
                    app.assets
                        .open(
                            "${InlayerFiles.WEB_DIR}/$CONTRACT_PATH",
                        ).bufferedReader()
                        .use { it.readText() }
                }
            contract.getOrNull()?.let {
                contractWarnings(it, bridge.handlerNames).forEach { line ->
                    Log.w("inlayer", line)
                }
            }
        }
    }

    DisposableEffect(bridge) { onDispose { bridge.detach() } }

    key(generation) {
        AndroidView(
            modifier = modifier,
            factory = { context ->
                // Chrome DevTools can inspect it in debuggable builds, as in React Native (InlayerWebViewManager.kt).
                if (debuggable) {
                    WebView.setWebContentsDebuggingEnabled(true)
                    bridge.onNoReady = { Log.w("inlayer", Bridge.NO_READY_MESSAGE) }
                }
                WebView(context).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    // Everything is served from the app origin, so the page never needs file:// or content:// URLs.
                    settings.allowFileAccess = false
                    settings.allowContentAccess = false
                    val interceptor = InlayerRequestInterceptor(InlayerFiles.assets(context.assets))
                    webViewClient =
                        object : WebViewClient() {
                            override fun shouldInterceptRequest(
                                view: WebView,
                                request: WebResourceRequest,
                            ) = interceptor.intercept(request)

                            override fun shouldOverrideUrlLoading(
                                view: WebView,
                                request: WebResourceRequest,
                            ): Boolean {
                                if (!request.isForMainFrame) return false
                                val (target, path) = routeTarget(request.url.toString(), origin, currentRules)
                                when (target) {
                                    RouteTarget.Web -> {
                                        return false
                                    }

                                    RouteTarget.Native -> {
                                        currentOnNativeRoute(path)
                                    }

                                    RouteTarget.External -> {
                                        context.startActivity(Intent(Intent.ACTION_VIEW, request.url))
                                    }
                                }
                                return true
                            }

                            // Like InlayerWebViewClient.onRenderProcessGone in React Native: keep the app alive.
                            override fun onRenderProcessGone(
                                view: WebView,
                                detail: RenderProcessGoneDetail,
                            ): Boolean {
                                val url = view.url
                                openPath = url?.removePrefix(origin)?.ifEmpty { "/" } ?: openPath
                                bridge.onWebError?.invoke("The web view's renderer stopped; reloaded $url", null)
                                generation++
                                return true
                            }

                            override fun doUpdateVisitedHistory(
                                view: WebView,
                                url: String?,
                                isReload: Boolean,
                            ) {
                                canGoBack = view.canGoBack()
                            }
                        }
                    webChromeClient =
                        object : WebChromeClient() {
                            override fun onPermissionRequest(request: PermissionRequest) {
                                val policy = InlayerMediaPolicy.valueOf(currentMedia.name.uppercase())
                                InlayerMedia.onPermissionRequest(request, policy, context) { permissions, done ->
                                    if (asked != null) {
                                        done()
                                    } else {
                                        asked = done
                                        askLauncher.launch(permissions)
                                    }
                                }
                            }

                            override fun onShowFileChooser(
                                view: WebView,
                                callback: ValueCallback<Array<Uri>>,
                                params: FileChooserParams,
                            ): Boolean {
                                if (picking != null) return false
                                picking = callback
                                val open = {
                                    runCatching { pickLauncher.launch(chooser.intent(params)) }
                                        .onFailure { picking = null }
                                        .isSuccess
                                }
                                if (!chooser.needsCameraPermission(params)) return open()
                                // CAMERA first when the app declares it, the same queue as media requests.
                                val then = { if (!open()) callback.onReceiveValue(null) }
                                if (asked != null) {
                                    then()
                                } else {
                                    asked = then
                                    askLauncher.launch(arrayOf(Manifest.permission.CAMERA))
                                }
                                return true
                            }
                        }
                    lateinit var transport: InlayerBridge
                    transport =
                        InlayerBridge(this, origin, onLoad = { bridge.pageStarted() }) { text, sender ->
                            scope.launch {
                                bridge.receive(text, sender.origin, sender.isMainFrame)?.let(transport::send)
                            }
                        }
                    bridge.origin = origin
                    bridge.scope = scope
                    bridge.transport = transport::send
                    state.bridge = bridge
                    state.goBackHandler = { canGoBack().also { if (it) goBack() } }
                    state.reloadHandler = ::reload
                    loadUrl(origin + openPath)
                }
            },
            onRelease = {
                bridge.transport = null
                it.destroy()
            },
        )
    }
    BackHandler(enabled = canGoBack) { state.goBack() }
}
