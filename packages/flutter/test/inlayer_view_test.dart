import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inlayer/inlayer.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  for (final (platform, origin) in [
    (TargetPlatform.android, 'https://inlayer.localhost'),
    (TargetPlatform.iOS, 'inlayer://localhost'),
  ]) {
    testWidgets(
      'passes the media policy to the ${platform.name} view, and changes to it',
      (tester) async {
        debugDefaultTargetPlatformOverride = platform;
        final calls = <MethodCall>[];
        final messenger = tester.binding.defaultBinaryMessenger;
        // Stands in for the engine, so the view gets created and opens its channel.
        messenger.setMockMethodCallHandler(SystemChannels.platform_views, (
          call,
        ) async {
          if (call.method != 'create') return null;
          final id = (call.arguments as Map)['id'];
          messenger.setMockMethodCallHandler(
            MethodChannel('inlayer/view_$id'),
            (call) async => calls.add(call),
          );
          return id;
        });

        Widget view(InlayerMediaPolicy? media) => Directionality(
          textDirection: TextDirection.ltr,
          child: media == null
              ? const InlayerView()
              : InlayerView(media: media),
        );
        await tester.pumpWidget(view(null));
        await tester.pump();
        final params = platform == TargetPlatform.iOS
            ? tester.widget<UiKitView>(find.byType(UiKitView)).creationParams
            : tester
                  .widget<AndroidView>(find.byType(AndroidView))
                  .creationParams;
        expect(params, {'origin': origin, 'media': 'prompt', 'debug': true});

        await tester.pumpWidget(view(InlayerMediaPolicy.deny));
        expect(
          calls.where((c) => c.method == 'media').map((c) => c.arguments),
          ['deny'],
        );
        debugDefaultTargetPlatformOverride = null;
      },
    );
  }

  testWidgets('reports a renderer crash from the platform view to onWebError', (
    tester,
  ) async {
    final messenger = tester.binding.defaultBinaryMessenger;
    late String channel;
    messenger.setMockMethodCallHandler(SystemChannels.platform_views, (
      call,
    ) async {
      if (call.method != 'create') return null;
      final id = (call.arguments as Map)['id'];
      channel = 'inlayer/view_$id';
      messenger.setMockMethodCallHandler(
        MethodChannel(channel),
        (_) async => null,
      );
      return id;
    });
    final errors = <String>[];
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: InlayerView(onWebError: (e) => errors.add(e.message)),
      ),
    );
    await tester.pump();
    await messenger.handlePlatformMessage(
      channel,
      const StandardMethodCodec().encodeMethodCall(
        const MethodCall('webError', 'renderer stopped'),
      ),
      (_) {},
    );
    expect(errors, ['renderer stopped']);
  });

  testWidgets('navigate sends the path to the page once it is ready', (
    tester,
  ) async {
    final messenger = tester.binding.defaultBinaryMessenger;
    final sent = <Object?>[];
    late String channel;
    messenger.setMockMethodCallHandler(SystemChannels.platform_views, (
      call,
    ) async {
      if (call.method != 'create') return null;
      final id = (call.arguments as Map)['id'];
      channel = 'inlayer/view_$id';
      messenger.setMockMethodCallHandler(MethodChannel(channel), (call) async {
        if (call.method == 'send') {
          sent.add(jsonDecode(call.arguments as String));
        }
        return null;
      });
      return id;
    });
    final controller = InlayerController();
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: InlayerView(controller: controller),
      ),
    );
    await tester.pump();
    controller.navigate('/items/9');
    expect(sent, isEmpty);
    await messenger.handlePlatformMessage(
      channel,
      const StandardMethodCodec().encodeMethodCall(
        const MethodCall('message', {
          'text': '{"v":2,"ready":true}',
          'origin': 'https://inlayer.localhost',
          'mainFrame': true,
        }),
      ),
      (_) {},
    );
    expect(sent, [
      {
        'v': 2,
        'method': 'inlayer:navigate',
        'args': ['/items/9'],
      },
    ]);
  });
}
