import Foundation
import UniformTypeIdentifiers

/// Builds the response for the exported web app (`spec/ROUTES.md`, "Responses"). Apart from the
/// scheme handler, so `spec/fixtures/responses.json` can run without WebKit.
enum InlayerResponse {
  static func make(path: String, table: RouteTable, files: InlayerFiles) -> (status: Int, headers: [String: String], body: Data) {
    let fileURL = { (file: String) in files.url(file.removingPercentEncoding ?? file) }
    let resolution = RouteResolver.resolve(path, table: table) { fileURL($0) != nil }

    var body = fileURL(resolution.file).flatMap { try? Data(contentsOf: $0) } ?? Data()
    let ext = (resolution.file as NSString).pathExtension
    if let value = resolution.value, ext == "html" || ext == "txt", let text = String(data: body, encoding: .utf8) {
      body = Data(text.replacingOccurrences(of: table.placeholder, with: value).utf8)
    }

    var headers = ["Content-Type": contentType(ext), "Cache-Control": "no-cache"]
    if ext == "html" { headers["Content-Security-Policy"] = table.csp }
    return (resolution.status, headers, body)
  }

  private static func contentType(_ ext: String) -> String {
    // Next's router only accepts its payloads with this type.
    if ext == "txt" { return "text/x-component" }
    return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
  }
}
