package dev.axonpack.inlayer

/** A response for the exported web app: status, headers (with `Content-Type`) and body. */
internal class Served(val status: Int, val headers: Map<String, String>, val body: ByteArray)

/**
 * Builds the response for a request's percent-encoded [path] (`spec/ROUTES.md`, "Responses").
 * [isFile] and [read] get paths from the resolver, still percent-encoded, and [mime] gives the
 * platform's type for an extension. Plain Kotlin, so KMP's iOS target compiles it too. With
 * [byteRanges] (WebKit's media loader needs them) a single `Range: bytes=…` in [range] answers 206,
 * or 416 past the end, and every 200 carries `Accept-Ranges`; Android's WebView does its own.
 */
internal fun respond(
  path: String,
  table: RouteTable,
  isFile: (String) -> Boolean,
  read: (String) -> ByteArray?,
  byteRanges: Boolean = false,
  range: String? = null,
  mime: (String) -> String?,
): Served {
  val resolution = RouteResolver.resolve(path, table, isFile)
  var body = read(resolution.file) ?: ByteArray(0)
  val ext = resolution.file.substringAfterLast('.', "")
  if (resolution.value != null && (ext == "html" || ext == "txt")) {
    body = body.decodeToString().replace(table.placeholder, resolution.value).encodeToByteArray()
  }
  // Next's router only accepts its payloads with text/x-component.
  val type = if (ext == "txt") "text/x-component" else mime(ext) ?: "application/octet-stream"
  val headers = mutableMapOf("Content-Type" to type, "Cache-Control" to "no-cache")
  if (ext == "html") headers["Content-Security-Policy"] = table.csp
  if (!byteRanges || resolution.status != 200) return Served(resolution.status, headers, body)
  headers["Accept-Ranges"] = "bytes"
  return slice(range, headers, body)
}

internal fun slice(range: String?, headers: MutableMap<String, String>, body: ByteArray): Served {
  val bounds = range?.takeIf { it.startsWith("bytes=") && !it.contains(',') }
    ?.removePrefix("bytes=")?.split('-', limit = 2)?.map { it.toIntOrNull() }
  if (bounds == null || bounds.size != 2 || (bounds[0] == null && bounds[1] == null)) {
    headers["Content-Length"] = body.size.toString()
    return Served(200, headers, body)
  }
  val size = body.size
  val first = bounds[0] ?: maxOf(0, size - bounds[1]!!)
  val last = if (bounds[0] == null) size - 1 else minOf(bounds[1] ?: (size - 1), size - 1)
  if (first >= size || first > last) {
    headers["Content-Range"] = "bytes */$size"
    headers["Content-Length"] = "0"
    return Served(416, headers, ByteArray(0))
  }
  headers["Content-Range"] = "bytes $first-$last/$size"
  headers["Content-Length"] = (last - first + 1).toString()
  return Served(206, headers, body.copyOfRange(first, last + 1))
}
