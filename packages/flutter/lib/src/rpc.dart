import 'dart:async';
import 'dart:convert';

/// The bridge protocol version (`spec/RPC.md`).
const protocolVersion = 2;

/// A native function the page can call. [args] are the JSON values the page passed; the result must
/// be a JSON value too.
typedef InlayerHandler = FutureOr<Object?> Function(List<Object?> args);

/// What a call to the page fails with, or what the page got from a failed call. [code] is one of
/// `UNKNOWN_METHOD`, `FORBIDDEN`, `HANDLER_FAILED`, `VERSION`, `TIMEOUT`, `UNAVAILABLE`, or the
/// handler's own code. Throw one from a handler (`InlayerBridgeError('OUT_OF_STOCK', 'Sold out')`)
/// to send an uppercase code that isn't one of those to the page; any other code becomes
/// `HANDLER_FAILED`.
class InlayerBridgeError implements Exception {
  const InlayerBridgeError(this.code, this.message);

  final String code;
  final String message;

  @override
  String toString() => 'InlayerBridgeError($code): $message';
}

const _reserved = {
  'UNKNOWN_METHOD',
  'FORBIDDEN',
  'HANDLER_FAILED',
  'VERSION',
  'TIMEOUT',
  'UNAVAILABLE',
};

/// A handler's own error code passes through when it's uppercase and not reserved (`spec/RPC.md`).
bool _isAppCode(String code) =>
    RegExp(r'^[A-Z][A-Z0-9_]*$').hasMatch(code) && !_reserved.contains(code);

/// What the view prints in debug builds when a page loaded and never called `inlayer()`.
const noReadyMessage =
    'inlayer: the page loaded 10 seconds ago and never called inlayer(), so calls to it wait. '
    'Call inlayer() in code that every page loads, such as the root layout.';

/// One call from the page, reported after it ran, for logs and metrics.
class InlayerBridgeCall {
  const InlayerBridgeCall(this.method, this.time, [this.error]);

  final String method;
  final Duration time;

  /// The error code, when the call failed.
  final String? error;
}

/// An uncaught error or rejection in the page.
class InlayerWebError {
  const InlayerWebError(this.message, [this.stack]);

  final String message;
  final String? stack;
}

/// The host side of the bridge protocol: ids, signals, the ready queue, timeouts and the checks
/// on every message from the page. It moves text only; the platform view carries it.
class InlayerRpc {
  InlayerRpc({
    required this.origin,
    required this.send,
    this.handlers = const {},
    this.onCall,
    this.onWebError,
    this.timeout = const Duration(seconds: 30),
    this.timeouts = const {},
    this.onNoReady,
  });

  /// The app origin. Messages from anywhere else are refused.
  final String origin;

  /// Sends a message text to the page.
  final void Function(String text) send;

  Map<String, InlayerHandler> handlers;
  void Function(InlayerBridgeCall call)? onCall;
  void Function(InlayerWebError error)? onWebError;
  final Duration timeout;

  /// Per-method timeouts that override [timeout]. [Duration.zero] means no timeout.
  final Map<String, Duration> timeouts;

  /// Called when a document sent no `ready` within 10 seconds of [pageStarted]. The view prints
  /// [noReadyMessage] with it in debug builds.
  final void Function()? onNoReady;

  Timer? _noReady;
  bool _ready = false;
  bool _reported = false;
  final _queue = <(String?, String)>[];
  final _pending = <String, Completer<Object?>>{};
  var _nextId = 0;

  /// A new document started in the main frame (the native core's `onLoad`, which always comes
  /// before that document's messages): hold messages until it's ready. Calls already sent to the
  /// old document fail at once with `TIMEOUT`; queued ones go to the new document. Never call it
  /// from a page-started callback, which Android also fires for history changes, after the page
  /// is ready.
  void pageStarted() {
    _close('The page reloaded');
    if (onNoReady case final hint?) {
      _noReady = Timer(const Duration(seconds: 10), hint);
    }
  }

  /// The view went away (`spec/RPC.md`, "Handshake and queue"): calls already sent fail at once with
  /// `TIMEOUT`; queued calls and signals wait for the next page.
  void detach() => _close('The view was closed');

  /// The view and this RPC are gone for good: every open call fails with `TIMEOUT`, and nothing
  /// queued is sent.
  void close() {
    _close('The view was closed', all: true);
    _queue.clear();
  }

  void _close(String reason, {bool all = false}) {
    _ready = false;
    _reported = false;
    _noReady?.cancel();
    final queued = {for (final (id, _) in _queue) id};
    final failed = _pending.keys
        .where((id) => all || !queued.contains(id))
        .toList();
    for (final id in failed) {
      _pending.remove(id)!.completeError(InlayerBridgeError('TIMEOUT', reason));
    }
  }

  /// Calls [method] on the page and completes with its result.
  Future<Object?> call(String method, [List<Object?> args = const []]) {
    assert(
      !method.startsWith(r'$'),
      'Use signal() to send $method without waiting',
    );
    final id = '${++_nextId}';
    final completer = _pending[id] = Completer<Object?>();
    final limit = timeouts[method] ?? timeout;
    final timer = limit == Duration.zero
        ? null
        : Timer(limit, () {
            _queue.removeWhere((entry) => entry.$1 == id);
            _pending
                .remove(id)
                ?.completeError(
                  InlayerBridgeError(
                    'TIMEOUT',
                    'The page didn\'t answer $method in time',
                  ),
                );
          });
    _post(id, {'v': protocolVersion, 'id': id, 'method': method, 'args': args});
    return completer.future.whenComplete(() => timer?.cancel());
  }

  /// Sends [method] to the page as a signal: no id, no answer, nothing to wait for.
  void signal(String method, [List<Object?> args = const []]) =>
      _post(null, {'v': protocolVersion, 'method': method, 'args': args});

  void _post(String? id, Map<String, Object?> message) {
    final text = jsonEncode(message);
    if (_ready) {
      send(text);
    } else {
      _queue.add((id, text));
    }
  }

  /// Handles one message text from the page. [from] is the sender's origin and [mainFrame] whether
  /// it came from the main frame.
  Future<void> receive(
    String text, {
    required String from,
    required bool mainFrame,
  }) async {
    final Object? message;
    try {
      message = jsonDecode(text);
    } on FormatException {
      return;
    }
    if (message is! Map<String, Object?> || message['v'] is! num) return;
    final allowed = from == origin && mainFrame;
    if (allowed && message['v'] != protocolVersion && !_reported) {
      _reported = true;
      onWebError?.call(
        InlayerWebError(
          'Protocol mismatch: the page speaks ${message['v']} and the app speaks '
          '$protocolVersion. Use the same inlayer version for @inlayer/web and the '
          'app\'s inlayer package.',
        ),
      );
    }

    // Ready and replies are read whatever their version, so a call to an older or newer page
    // comes back as VERSION instead of timing out.
    if (message['ready'] == true) {
      if (!allowed) return;
      _ready = true;
      _noReady?.cancel();
      for (final (_, text) in _queue) {
        send(text);
      }
      _queue.clear();
      return;
    }

    final id = message['id'];
    final method = message['method'];
    if (method == null && id is String && message['ok'] is bool) {
      if (allowed) _settle(id, message);
      return;
    }
    final args = message['args'] ?? const <Object?>[];
    if (method is! String || args is! List<Object?>) return;
    // A message without an id is a signal, and never gets an answer.
    final isCall = id is String;

    final started = DateTime.now();
    void reply(Map<String, Object?> result) {
      final error = (result['error'] as Map?)?['code'] as String?;
      onCall?.call(
        InlayerBridgeCall(method, DateTime.now().difference(started), error),
      );
      if (isCall) send(jsonEncode({'v': protocolVersion, 'id': id, ...result}));
    }

    void fail(String code, String text) => reply({
      'ok': false,
      'error': {'code': code, 'message': text},
    });

    if (message['v'] != protocolVersion) {
      return fail(
        'VERSION',
        'Protocol ${message['v']} isn\'t supported (expected $protocolVersion)',
      );
    }
    if (!allowed) return fail('FORBIDDEN', '$from may not call native methods');
    if (method == 'inlayer:error') {
      final error = args.firstOrNull;
      if (error is Map && error['message'] is String) {
        onWebError?.call(
          InlayerWebError(
            error['message'] as String,
            error['stack'] as String?,
          ),
        );
      }
      return;
    }
    final handler = handlers[method];
    if (handler == null) {
      return fail('UNKNOWN_METHOD', 'No native method named $method');
    }
    try {
      final value = await handler(args);
      reply({'ok': true, 'value': ?value});
    } catch (error) {
      if (error is InlayerBridgeError) {
        fail(
          _isAppCode(error.code) ? error.code : 'HANDLER_FAILED',
          error.message,
        );
      } else {
        fail('HANDLER_FAILED', '$error');
      }
    }
  }

  void _settle(String id, Map<String, Object?> result) {
    final completer = _pending.remove(id);
    if (completer == null) return;
    if (result['ok'] == true) return completer.complete(result['value']);
    final error = result['error'] as Map?;
    completer.completeError(
      InlayerBridgeError(
        error?['code'] as String? ?? 'HANDLER_FAILED',
        error?['message'] as String? ?? '',
      ),
    );
  }
}
