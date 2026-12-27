import 'dart:convert';
import 'dart:io';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inlayer/src/rpc.dart';

void main() {
  final fixture = jsonDecode(
    File('../../spec/fixtures/rpc.json').readAsStringSync(),
  ) as Map<String, Object?>;

  group('spec/fixtures/rpc.json', () {
    for (final c in (fixture['cases'] as List).cast<Map<String, Object?>>()) {
      test(c['name']! as String, () async {
        final sent = <Object?>[];
        final calls = <Object?>[];
        final reports = <String>[];
        final rpc = InlayerRpc(
          origin: fixture['origin'] as String,
          onWebError: (e) {
            if (e.message.startsWith('Protocol mismatch')) {
              reports.add(e.message);
            }
          },
          send: (text) => sent.add(jsonDecode(text)),
          handlers: {
            'echo': (args) {
              calls.add(['echo', args]);
              return args.firstOrNull;
            },
            'fail': (args) {
              calls.add(['fail', args]);
              throw const InlayerBridgeError('HANDLER_FAILED', 'boom');
            },
            'failWith': (args) {
              calls.add(['failWith', args]);
              throw InlayerBridgeError(args.first! as String, 'boom');
            },
            'log': (args) => calls.add(['log', args]),
          },
        );
        final from = c['from'] as Map<String, Object?>;
        await rpc.receive(
          c['message'] as String,
          from: from['origin'] as String,
          mainFrame: from['mainFrame'] as bool,
        );

        expect(calls, c['calls']);
        expect(reports, hasLength(c['report'] as int? ?? 0));
        final expected = c['reply'] as Map<String, Object?>?;
        if (expected == null) return expect(sent, isEmpty);
        expect(sent, hasLength(1));
        final reply = sent.single as Map<String, Object?>;
        final error = expected['error'] as Map<String, Object?>?;
        // Error messages are compared only when the case gives one.
        if (error != null && error['message'] == null) {
          expect((reply['error'] as Map)['code'], error['code']);
          expect({...reply}..remove('error'), {...expected}..remove('error'));
        } else {
          expect(reply, expected);
        }
      });
    }
  });

  group('host calls', () {
    const origin = 'https://inlayer.localhost';
    late List<Map<String, Object?>> sent;
    late InlayerRpc rpc;
    setUp(() {
      sent = [];
      rpc = InlayerRpc(
        origin: origin,
        send: (text) => sent.add(jsonDecode(text)),
      );
    });
    Future<void> fromPage(Map<String, Object?> message) =>
        rpc.receive(jsonEncode(message), from: origin, mainFrame: true);

    test('wait for ready, then go out in order', () async {
      rpc.signal('inlayer:navigate', ['/a']);
      final result = rpc.call('cartCount', [1]);
      expect(sent, isEmpty);
      await fromPage({'v': 2, 'ready': true});
      expect(sent.map((m) => m['method']), ['inlayer:navigate', 'cartCount']);
      expect(sent[0].containsKey('id'), isFalse);
      await fromPage({'v': 2, 'id': sent[1]['id'], 'ok': true, 'value': 3});
      expect(await result, 3);
    });

    test('an error result rejects with its code', () async {
      await fromPage({'v': 2, 'ready': true});
      final result = expectLater(
        rpc.call('x'),
        throwsA(
          isA<InlayerBridgeError>().having(
            (e) => e.code,
            'code',
            'UNKNOWN_METHOD',
          ),
        ),
      );
      await fromPage({
        'v': 2,
        'id': sent.single['id'],
        'ok': false,
        'error': {'code': 'UNKNOWN_METHOD', 'message': 'no'},
      });
      await result;
    });

    test(
      'time out, also while queued, and a new document waits for ready again',
      () {
        fakeAsync((async) {
          Object? error;
          rpc.call('x').catchError((Object e) => error = e);
          async.elapse(const Duration(seconds: 31));
          expect((error as InlayerBridgeError?)?.code, 'TIMEOUT');
          fromPage({'v': 2, 'ready': true});
          async.flushMicrotasks();
          expect(sent, isEmpty);

          rpc.pageStarted();
          rpc.signal('y');
          expect(sent, isEmpty);
        });
      },
    );

    test('signal sends the plain name with no id', () async {
      await fromPage({'v': 2, 'ready': true});
      rpc.signal('refresh', [1]);
      expect(sent.single, {
        'v': 2,
        'method': 'refresh',
        'args': [1],
      });
    });

    test(
      'a page on another protocol version is reported once per load',
      () async {
        final reports = <String>[];
        rpc.onWebError = (e) => reports.add(e.message);
        await fromPage({'v': 1, 'ready': true});
        await fromPage({'v': 1, 'ready': true});
        expect(reports, hasLength(1));
        expect(
          reports.single,
          contains('the page speaks 1 and the app speaks 2'),
        );
        rpc.pageStarted();
        await fromPage({'v': 1, 'ready': true});
        expect(reports, hasLength(2));
      },
    );

    test('page errors reach onWebError', () async {
      InlayerWebError? got;
      rpc.onWebError = (e) => got = e;
      await fromPage({
        'v': 2,
        'method': 'inlayer:error',
        'args': [
          {'message': 'boom', 'stack': 'at x'},
        ],
      });
      expect(got?.message, 'boom');
      expect(got?.stack, 'at x');
    });
  });

  test('calls onNoReady when a page sends no ready within 10 seconds', () {
    fakeAsync((async) {
      var hints = 0;
      final rpc = InlayerRpc(
        origin: 'https://inlayer.localhost',
        send: (_) {},
        onNoReady: () => hints++,
      );
      rpc.pageStarted();
      async.elapse(const Duration(milliseconds: 9999));
      expect(hints, 0);
      async.elapse(const Duration(milliseconds: 1));
      expect(hints, 1);
      rpc.pageStarted();
      rpc.receive(
        '{"v":2,"ready":true}',
        from: 'https://inlayer.localhost',
        mainFrame: true,
      );
      async.elapse(const Duration(seconds: 10));
      expect(hints, 1);
    });
  });

  test('close fails every open call and stops the no-ready hint', () {
    fakeAsync((async) {
      var hints = 0;
      final sent = <String>[];
      final rpc = InlayerRpc(
        origin: 'https://inlayer.localhost',
        send: sent.add,
        onNoReady: () => hints++,
      );
      final errors = <String>[];
      rpc.call('a').catchError((Object e) {
        errors.add((e as InlayerBridgeError).message);
        return null;
      });
      rpc.pageStarted();
      rpc.close();
      async.elapse(const Duration(seconds: 10));
      expect(errors, ['The view was closed']);
      expect(hints, 0);
      expect(sent, isEmpty);
    });
  });
}
