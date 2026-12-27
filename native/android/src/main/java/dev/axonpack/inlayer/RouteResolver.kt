package dev.axonpack.inlayer

/** Route table written by `inlayer build` (`_inlayer/routes.json`), parsed by the host. */
internal data class RouteTable(
  val placeholder: String,
  val csp: String,
  val routes: List<Route>,
  val fallback: String? = null,
) {
  data class Route(val regex: Regex, val file: String, val emptyFile: String?, val substitute: Boolean)
}

internal data class Resolution(val file: String, val status: Int, val value: String? = null)

/**
 * Kotlin port of the TypeScript resolver (`spec/ROUTES.md`); every port runs against `spec/fixtures/routes`.
 * Plain Kotlin with no Android or JSON dependency.
 */
internal object RouteResolver {
  private val pageSuffix = Regex("""^(.*?)(\.html|\.txt|/__next\.[^/]*\.txt)$""")
  private val safeValue = Regex("""^[A-Za-z0-9._~%/-]+$""")
  private val lastSegmentHasDot = Regex("""\.[^/]*$""")
  // A path that, percent-decoded once, has a `..` segment, a NUL or a backslash (`spec/ROUTES.md`, step 0).
  private val climbs = Regex("""(^|/|%2f)(\.|%2e){2}(/|%2f|$)|%00|%5c|\\|\u0000""", RegexOption.IGNORE_CASE)

  fun resolve(pathname: String, table: RouteTable, isFile: (String) -> Boolean): Resolution {
    if (climbs.containsMatchIn(pathname)) return Resolution("/404.html", 404)
    var path = if (pathname.length > 1) pathname.trimEnd('/') else "/"
    if (path != "/" && isFile(path)) return Resolution(path, 200)
    if (path == "/") path = "/index"

    val suffixMatch = pageSuffix.find(path)
    val base = suffixMatch?.groupValues?.get(1) ?: path
    val suffixes = suffixMatch?.let { listOf(it.groupValues[2]) } ?: listOf(".html", "/index.html")

    suffixes.firstOrNull { isFile(base + it) }?.let { return Resolution(base + it, 200) }

    val subject = if (base == "/index") "/" else base
    for (route in table.routes) {
      val match = route.regex.find(subject) ?: continue
      val value = match.groups[1]?.value
      val file = (if (value == null) route.emptyFile else route.file) ?: continue
      val suffix = suffixes.firstOrNull { isFile(file + it) } ?: continue
      val swap = route.substitute && value != null && safeValue.matches(value)
      return Resolution(file + suffix, 200, if (swap) value else null)
    }

    if (table.fallback != null && !lastSegmentHasDot.containsMatchIn(path) && isFile(table.fallback)) {
      return Resolution(table.fallback, 200)
    }
    return Resolution("/404.html", 404)
  }
}
