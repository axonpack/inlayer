package dev.axonpack.inlayer

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

/**
 * Shows the web app bundled in `inlayer-www`, served from the app origin (`spec/ROUTES.md`), with
 * [bridge] connected to the page. Navigations that [rules] send to [RouteTarget.Native] go to
 * [onNativeRoute]; [RouteTarget.External] ones open in the system browser. [media] decides the
 * page's camera and microphone requests. In debug builds, [devServerUrl] (for example
 * `http://10.0.2.2:3000`) loads the page from a dev server instead of the bundle, and the dev server's
 * origin becomes the app origin; release builds ignore it.
 */
@Composable
public expect fun InlayerView(
    state: InlayerState,
    bridge: Bridge,
    modifier: Modifier = Modifier,
    rules: List<RouteRule> = emptyList(),
    onNativeRoute: (path: String) -> Unit = {},
    media: MediaPolicy = MediaPolicy.Prompt,
    devServerUrl: String? = null,
)

/** The origin the view loads: the dev server's in a debug build with [devServerUrl], else [bundled]. */
internal fun pageOrigin(
    devServerUrl: String?,
    debug: Boolean,
    bundled: String,
): String =
    devServerUrl
        ?.takeIf { debug }
        ?.let { Regex("""^[A-Za-z][A-Za-z0-9+.-]*://[^/?#]+""").find(it)?.value }
        ?: bundled

/**
 * What the page may do with the camera and microphone. [Deny] refuses every request, [Prompt] lets
 * the system ask for a permission the app doesn't hold yet and grants what the user allows, and
 * [Grant] grants what the app already holds, with no prompt.
 */
public enum class MediaPolicy { Deny, Prompt, Grant }
