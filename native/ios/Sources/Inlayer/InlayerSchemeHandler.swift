import Foundation
import WebKit

/// Serves the exported web app on `inlayer://localhost` (`spec/ROUTES.md`). WebKit only takes a scheme
/// handler before the web view exists, so the host calls `install(on:)` on the configuration it
/// creates the web view with.
@objc(InlayerSchemeHandler)
public final class InlayerSchemeHandler: NSObject, WKURLSchemeHandler {
  @objc public static let scheme = "inlayer"
  @objc public static let origin = "inlayer://localhost"

  private let files: InlayerFiles
  private lazy var table: RouteTable? = files.url("/_inlayer/routes.json")
    .flatMap { try? Data(contentsOf: $0) }
    .flatMap { try? JSONDecoder().decode(RouteTable.self, from: $0) }

  public init(files: InlayerFiles) {
    self.files = files
  }

  /// Serves the app bundle's `inlayer-www` folder.
  @objc public convenience override init() {
    self.init(files: .bundle)
  }

  @objc public func install(on configuration: WKWebViewConfiguration) {
    configuration.setURLSchemeHandler(self, forURLScheme: Self.scheme)
  }

  public func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
    guard let url = task.request.url, let table else {
      task.didFailWithError(URLError(.fileDoesNotExist))
      return
    }
    let path = URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedPath ?? "/"
    let (status, headers, body) = InlayerResponse.make(path: path, table: table, files: files, range: task.request.value(forHTTPHeaderField: "Range"))
    let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!
    task.didReceive(response)
    task.didReceive(body)
    task.didFinish()
  }

  public func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
