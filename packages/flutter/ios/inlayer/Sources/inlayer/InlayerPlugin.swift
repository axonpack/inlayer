import Flutter
import UIKit
import WebKit

/// The characters Flutter leaves as they are in asset file names (Dart's `Uri.encodeFull`).
private let assetNameCharacters = CharacterSet(
  charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$&'()*+,-./:;=?@_~")

/// Registers the `inlayer/view` platform view, which serves the app's `inlayer-www` Flutter assets.
public final class InlayerPlugin: NSObject, FlutterPlugin {
  public static func register(with registrar: FlutterPluginRegistrar) {
    let root = Bundle.main.bundleURL.appendingPathComponent(registrar.lookupKey(forAsset: InlayerFiles.webDir))
    let disk = InlayerFiles.directory(root)
    // Flutter stores each asset under its percent-encoded name (`[id].html` as `%5Bid%5D.html`).
    let files = InlayerFiles { disk.url($0.addingPercentEncoding(withAllowedCharacters: assetNameCharacters) ?? $0) }
    registrar.register(ViewFactory(messenger: registrar.messenger(), files: files), withId: "inlayer/view")
  }

  private final class ViewFactory: NSObject, FlutterPlatformViewFactory {
    let messenger: FlutterBinaryMessenger
    let files: InlayerFiles

    init(messenger: FlutterBinaryMessenger, files: InlayerFiles) {
      self.messenger = messenger
      self.files = files
    }

    func createArgsCodec() -> FlutterMessageCodec & NSObjectProtocol { FlutterStandardMessageCodec.sharedInstance() }

    func create(withFrame frame: CGRect, viewIdentifier id: Int64, arguments args: Any?) -> FlutterPlatformView {
      InlayerPlatformView(frame: frame, id: id, args: args as? [String: Any] ?? [:], messenger: messenger, files: files)
    }
  }
}

/// A `WKWebView` that serves the export through the core's scheme handler and carries the bridge
/// transport. The protocol itself runs in Dart.
final class InlayerPlatformView: NSObject, FlutterPlatformView, WKNavigationDelegate, WKUIDelegate {
  private let webView: WKWebView
  private let channel: FlutterMethodChannel
  private var media: InlayerMediaPolicy
  private var bridge: InlayerBridge?
  private var canGoBack: NSKeyValueObservation?

  init(frame: CGRect, id: Int64, args: [String: Any], messenger: FlutterBinaryMessenger, files: InlayerFiles) {
    // WebKit takes scheme handlers only on the configuration the web view is created with.
    let configuration = WKWebViewConfiguration()
    InlayerSchemeHandler(files: files).install(on: configuration)
    // Without it iOS opens a page's video in the full-screen player.
    configuration.allowsInlineMediaPlayback = true
    // Flutter forwards each tap to the web view itself, and WebKit then doesn't always count it as the
    // user gesture a video's `play()` needs, so the page's own video starts without one.
    configuration.mediaTypesRequiringUserActionForPlayback = []
    webView = WKWebView(frame: frame, configuration: configuration)
    webView.allowsBackForwardNavigationGestures = true
    // Safari's Web Inspector can attach in debug builds, as in React Native (InlayerWebViewImpl.m).
    if #available(iOS 16.4, *) { webView.isInspectable = args["debug"] as? Bool ?? false }
    channel = FlutterMethodChannel(name: "inlayer/view_\(id)", binaryMessenger: messenger)
    media = mediaPolicy(args["media"])
    super.init()

    let origin = args["origin"] as? String ?? InlayerSchemeHandler.origin
    bridge = InlayerBridge(webView: webView, origin: origin) { [weak self] text, sender in
      self?.channel.invokeMethod("message", arguments: ["text": text, "origin": sender.origin, "mainFrame": sender.isMainFrame])
    } onLoad: { [weak self] in
      self?.channel.invokeMethod("pageStarted", arguments: nil)
    }
    webView.navigationDelegate = self
    webView.uiDelegate = self
    canGoBack = webView.observe(\.canGoBack) { [weak self] webView, _ in
      self?.channel.invokeMethod("canGoBack", arguments: webView.canGoBack)
    }
    channel.setMethodCallHandler { [weak self] call, result in
      switch call.method {
      case "send": self?.bridge?.send(call.arguments as? String ?? "")
      case "goBack": self?.webView.goBack()
      case "reload": self?.webView.reload()
      case "media": self?.media = mediaPolicy(call.arguments)
      case "load":
        if let url = (call.arguments as? String).flatMap(URL.init(string:)) { self?.webView.load(URLRequest(url: url)) }
      default: return result(FlutterMethodNotImplemented)
      }
      result(nil)
    }
  }

  deinit {
    bridge?.detach()
    channel.setMethodCallHandler(nil)
  }

  func view() -> UIView { webView }

  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    // Frames inside the page load on their own terms; the route rules see top-level loads only.
    guard action.targetFrame?.isMainFrame != false, let url = action.request.url else { return decisionHandler(.allow) }
    channel.invokeMethod("decide", arguments: url.absoluteString) { [weak webView] target in
      switch target as? String {
      case "web" where action.targetFrame == nil:
        // A link that asked for a new window opens in place.
        webView?.load(action.request)
        decisionHandler(.cancel)
      case "web": decisionHandler(.allow)
      case "external":
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
      default: decisionHandler(.cancel)
      }
    }
  }

  /// `window.open` (React Native's `createWebViewWithConfiguration` in `InlayerWebViewImpl.m`): no second
  /// web view opens. The URL goes through the route rules like a navigation, and `web` opens it in place.
  func webView(
    _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction,
    windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    guard let url = action.request.url else { return nil }
    channel.invokeMethod("decide", arguments: url.absoluteString) { [weak webView] target in
      switch target as? String {
      case "web": webView?.load(action.request)
      case "external": UIApplication.shared.open(url)
      default: break
      }
    }
    return nil
  }

  /// Like `webViewWebContentProcessDidTerminate` in React Native's `InlayerWebViewImpl.m`, plus the reload (D11).
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    let url = webView.url?.absoluteString ?? ""
    webView.reload()
    channel.invokeMethod("webError", arguments: "The web view's renderer stopped; reloaded \(url)")
  }

  // alert, confirm and prompt as native alerts, like the panels in React Native's InlayerWebViewImpl.m.
  func webView(
    _ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
    completionHandler: @escaping () -> Void
  ) {
    let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
    alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
    present(alert, from: webView, otherwise: completionHandler)
  }

  func webView(
    _ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
    completionHandler: @escaping (Bool) -> Void
  ) {
    let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
    alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
    alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
    present(alert, from: webView) { completionHandler(false) }
  }

  func webView(
    _ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void
  ) {
    let alert = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
    alert.addTextField { $0.text = defaultText }
    alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
    alert.addAction(UIAlertAction(title: "OK", style: .default) { [weak alert] _ in
      completionHandler(alert?.textFields?.first?.text)
    })
    present(alert, from: webView) { completionHandler(nil) }
  }

  /// Shows `alert` over whatever the app shows; with nothing to show it on, answers with `otherwise`.
  private func present(_ alert: UIAlertController, from webView: WKWebView, otherwise: () -> Void) {
    var top = webView.window?.rootViewController
    while let presented = top?.presentedViewController { top = presented }
    guard let top else { return otherwise() }
    top.present(alert, animated: true)
  }

  func webView(
    _ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
    initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
    decisionHandler: @escaping (WKPermissionDecision) -> Void
  ) {
    decisionHandler(InlayerMedia.decide(policy: media, origin: origin, frame: frame, type: type))
  }
}

/// The `InlayerMediaPolicy` named by Dart's `media` value, `prompt` when it names none.
private func mediaPolicy(_ name: Any?) -> InlayerMediaPolicy {
  switch name as? String {
  case "deny": .deny
  case "grant": .grant
  default: .prompt
  }
}
