import 'dart:convert';
import 'dart:io';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inlayer/src/rpc.dart';

void main() {
  final fixture = jsonDecode(
    File('../../spec/fixtures/rpc-caller.json').readAsStringSync(),
  ) as Map<String, Object?>;
  final origin = fixture['origin'] as String;

  group('spec/fixtures/rpc-caller.json', () {
    for (final c in (fixture['cases'] as List).cast<Map<String, Object?>>()) {
      test(c['name']! as String, () {
        fakeAsync((async) {
          final sent = <Map<String, Object?>>[];
          final ids = <String>[];
          final settled = <Object?>[];
          var reports = 0;
          final rpc = InlayerRpc(
            origin: origin,
            onWebError: (_) => reports++,
            timeout: Duration(milliseconds: fixture['timeoutMs'] as int),
            timeouts: {
              for (final MapEntry(:key, :value)
                  in (fixture['timeouts'] as Map).entries)
                key as String: Duration(milliseconds: value as int),
            },
            send: (text) {
              final message = jsonDecode(text) as Map<String, Object?>;
              final id = message['id'];
              if (id is String && !ids.contains(id)) ids.add(id);
              sent.add(message);
            },
          );
          void receive(String text) =>
              rpc.receive(text, from: origin, mainFrame: true);

          for (final step
              in (c['steps'] as List).cast<Map<String, Object?>>()) {
            final args = (step['args'] as List?)?.cast<Object?>() ?? const [];
            if (step['call'] case final String method) {
              final index = settled.length;
              settled.add(null);
              rpc
                  .call(method, args)
                  .then(
                    (value) => settled[index] = {'value': value},
                    onError: (Object e) => settled[index] = {
                      'code': (e as InlayerBridgeError).code,
                    },
                  );
            } else if (step['signal'] case final String method) {
              rpc.signal(method, args);
            } else if (step['receive'] case final String text) {
              receive(text);
            } else if (step['reply'] case final int n) {
              receive(jsonEncode({...step['message']! as Map, 'id': ids[n]}));
            } else if (step['advance'] case final int ms) {
              async.elapse(Duration(milliseconds: ms));
            } else if (step['load'] == true) {
              rpc.pageStarted();
            } else if (step['detach'] == true) {
              rpc.detach();
            }
            async.flushMicrotasks();
          }

          expect(
            sent.map(
              (m) => m['id'] is String
                  ? {...m, 'id': '#${ids.indexOf(m['id']! as String)}'}
                  : m,
            ),
            c['sent'],
          );
          expect(settled, c['settled']);
          expect(reports, c['report'] as int? ?? 0);
        });
      });
    }
  });
}
