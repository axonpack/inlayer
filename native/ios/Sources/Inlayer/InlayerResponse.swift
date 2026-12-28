import Foundation
import UniformTypeIdentifiers

/// Builds the response for the exported web app (`spec/ROUTES.md`, "Responses"). Apart from the
/// scheme handler, so `spec/fixtures/responses.json` can run without WebKit.
enum InlayerResponse {
  static func make(path: String, table: RouteTable, files: InlayerFiles, range: String? = nil) -> (status: Int, headers: [String: String], body: Data) {
    let fileURL = { (file: String) in files.url(file.removingPercentEncoding ?? file) }
    let resolution = RouteResolver.resolve(path, table: table) { fileURL($0) != nil }

    var body = fileURL(resolution.file).flatMap { try? Data(contentsOf: $0) } ?? Data()
    let ext = (resolution.file as NSString).pathExtension
    if let value = resolution.value, ext == "html" || ext == "txt", let text = String(data: body, encoding: .utf8) {
      body = Data(text.replacingOccurrences(of: table.placeholder, with: value).utf8)
    }

    var headers = ["Content-Type": contentType(ext), "Cache-Control": "no-cache"]
    if ext == "html" { headers["Content-Security-Policy"] = table.csp }
    guard resolution.status == 200 else { return (resolution.status, headers, body) }
    headers["Accept-Ranges"] = "bytes"
    // WebKit's media loader reads the body size of each 206 from Content-Length.
    var result = slice(range, headers: headers, body: body)
    result.headers["Content-Length"] = String(result.body.count)
    return result
  }

  /// A single `bytes=a-b`, `bytes=a-` or `bytes=-n` range answers 206; one that starts past the end
  /// answers 416. WebKit's media loader needs this to play and seek. Anything else is a plain 200.
  static func slice(_ range: String?, headers: [String: String], body: Data) -> (status: Int, headers: [String: String], body: Data) {
    guard let spec = range, spec.hasPrefix("bytes="), !spec.contains(",") else { return (200, headers, body) }
    let bounds = spec.dropFirst(6).split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false).map { Int($0) }
    guard bounds.count == 2, bounds[0] != nil || bounds[1] != nil else { return (200, headers, body) }
    let size = body.count
    let first = bounds[0] ?? max(0, size - bounds[1]!)
    let last = bounds[0] == nil ? size - 1 : min(bounds[1] ?? size - 1, size - 1)
    var out = headers
    guard first < size, first <= last else {
      out["Content-Range"] = "bytes */\(size)"
      return (416, out, Data())
    }
    out["Content-Range"] = "bytes \(first)-\(last)/\(size)"
    return (206, out, body.subdata(in: first..<(last + 1)))
  }

  private static func contentType(_ ext: String) -> String {
    // Next's router only accepts its payloads with this type.
    if ext == "txt" { return "text/x-component" }
    return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
  }
}
