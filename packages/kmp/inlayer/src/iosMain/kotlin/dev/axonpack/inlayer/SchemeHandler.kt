package dev.axonpack.inlayer

import kotlinx.cinterop.BetaInteropApi
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.ObjCSignatureOverride
import kotlinx.cinterop.addressOf
import kotlinx.cinterop.usePinned
import platform.Foundation.NSBundle
import platform.Foundation.NSData
import platform.Foundation.NSFileManager
import platform.Foundation.NSHTTPURLResponse
import platform.Foundation.NSString
import platform.Foundation.NSURLComponents
import platform.Foundation.NSUTF8StringEncoding
import platform.Foundation.allHTTPHeaderFields
import platform.Foundation.create
import platform.Foundation.dataWithContentsOfFile
import platform.Foundation.stringByRemovingPercentEncoding
import platform.UniformTypeIdentifiers.UTType
import platform.WebKit.WKURLSchemeHandlerProtocol
import platform.WebKit.WKURLSchemeTaskProtocol
import platform.WebKit.WKWebView
import platform.darwin.NSObject
import platform.posix.memcpy

internal const val IOS_SCHEME = "inlayer"
internal const val IOS_ORIGIN = "inlayer://localhost"

/** Serves the app bundle's `inlayer-www` folder on `inlayer://localhost` (`spec/ROUTES.md`). */
@OptIn(ExperimentalForeignApi::class, BetaInteropApi::class)
internal class SchemeHandler(
    private val root: String = NSBundle.mainBundle.resourcePath + "/inlayer-www",
) : NSObject(),
    WKURLSchemeHandlerProtocol {
    private val table: RouteTable? by lazy {
        read("/_inlayer/routes.json")?.let { runCatching { decodeRouteTable(it.text()) }.getOrNull() }
    }

    @ObjCSignatureOverride
    override fun webView(
        webView: WKWebView,
        startURLSchemeTask: WKURLSchemeTaskProtocol,
    ) {
        val url = startURLSchemeTask.request.URL
        val table = table
        if (url == null || table == null) {
            startURLSchemeTask.didFailWithError(platform.Foundation.NSError.errorWithDomain("inlayer", 404, null))
            return
        }
        val path = NSURLComponents(url, resolvingAgainstBaseURL = false).percentEncodedPath ?: "/"
        val served =
            respond(
                path.ifEmpty { "/" },
                table,
                ::isFile,
                { read(it)?.toByteArray() },
                byteRanges = true,
                range = startURLSchemeTask.request.allHTTPHeaderFields?.get("Range") as? String,
            ) { UTType.typeWithFilenameExtension(it)?.preferredMIMEType }
        val response = NSHTTPURLResponse(url, served.status.toLong(), "HTTP/1.1", served.headers.toMap<Any?, Any?>())
        startURLSchemeTask.didReceiveResponse(response)
        startURLSchemeTask.didReceiveData(served.body.toNSData())
        startURLSchemeTask.didFinish()
    }

    @ObjCSignatureOverride
    override fun webView(
        webView: WKWebView,
        stopURLSchemeTask: WKURLSchemeTaskProtocol,
    ) = Unit

    private fun decoded(path: String) =
        root + ((NSString.create(string = path).stringByRemovingPercentEncoding) ?: path)

    private fun isFile(path: String) =
        decoded(path).let {
            NSFileManager.defaultManager.fileExistsAtPath(it) &&
                !isDirectory(it)
        }

    private fun isDirectory(path: String) = NSFileManager.defaultManager.contentsOfDirectoryAtPath(path, null) != null

    private fun read(path: String) = if (isFile(path)) NSData.dataWithContentsOfFile(decoded(path)) else null

    private fun NSData.text() = NSString.create(this, NSUTF8StringEncoding)?.toString() ?: ""

    private fun NSData.toByteArray() =
        ByteArray(length.toInt()).apply {
            if (isNotEmpty()) usePinned { memcpy(it.addressOf(0), this@toByteArray.bytes, this@toByteArray.length) }
        }

    private fun ByteArray.toNSData() =
        if (isEmpty()) NSData() else usePinned { NSData.create(bytes = it.addressOf(0), length = size.toULong()) }
}
