package dev.axonpack.inlayer

import android.net.Uri
import android.webkit.MimeTypeMap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.net.URLDecoder

/**
 * Serves the exported web app on `https://inlayer.localhost` (`spec/ROUTES.md`). The host calls
 * [intercept] from its web view client's `shouldInterceptRequest` and returns the result when it
 * isn't null. It works with any `WebView`, whoever created it.
 */
internal class InlayerRequestInterceptor(private val files: InlayerFiles) {
  private val table: RouteTable? by lazy {
    runCatching { parseRouteTable(read("/_inlayer/routes.json")!!.decodeToString()) }.getOrNull()
  }

  fun intercept(request: WebResourceRequest): WebResourceResponse? = intercept(request.url)

  fun intercept(url: Uri): WebResourceResponse? {
    if (url.scheme != "https" || url.host != HOST) return null
    val table = table ?: return null
    val served = respond(url.encodedPath ?: "/", table, ::isFile, ::read) {
      MimeTypeMap.getSingleton().getMimeTypeFromExtension(it)
    }
    val reason = if (served.status == 200) "OK" else "Not Found"
    val type = served.headers.getValue("Content-Type")
    return WebResourceResponse(type, "utf-8", served.status, reason, served.headers - "Content-Type", ByteArrayInputStream(served.body))
  }

  private fun isFile(path: String) = files.open(decode(path))?.use { true } ?: false

  private fun read(path: String) = files.open(decode(path))?.use { it.readBytes() }

  private fun decode(path: String) = URLDecoder.decode(path.replace("+", "%2B"), "UTF-8")

  companion object {
    const val HOST = "inlayer.localhost"
    const val ORIGIN = "https://$HOST"
  }
}
