package dev.axonpack.inlayer

/** A response for the exported web app: status, headers (with `Content-Type`) and body. */
internal class Served(val status: Int, val headers: Map<String, String>, val body: ByteArray)

/**
 * Builds the response for a request's percent-encoded [path] (`spec/ROUTES.md`, "Responses").
 * [isFile] and [read] get paths from the resolver, still percent-encoded, and [mime] gives the
 * platform's type for an extension. Plain Kotlin, so KMP's iOS target compiles it too.
 */
internal fun respond(
  path: String,
  table: RouteTable,
  isFile: (String) -> Boolean,
  read: (String) -> ByteArray?,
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
  return Served(resolution.status, headers, body)
}
