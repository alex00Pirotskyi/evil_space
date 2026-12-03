import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:evil_space/app_route.dart';
import 'package:evil_space/app_shell.dart';
import 'package:evil_space/brand_surface.dart';
import 'package:evil_space/localization.dart';

void main() {
  if (!evilFrameless) return;
  for (final width in [320.0, 390.0, 430.0, 1024.0]) {
    testWidgets('V7 homepage at ${width.toInt()}px', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = Size(width, 844);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final localization = LocalizationController();
      await tester.pumpWidget(MaterialApp(home: DailyScreen(
        currentRoute: AppRoute.home, localization: localization,
        isActive: false, onNavigate: (_) {},
      )));
      await tester.pump();
      expect(tester.takeException(), isNull);
      expect(find.text('Desk passes'), findsOneWidget);
      expect(find.byKey(const ValueKey('v7-review-artwork')), findsOneWidget);
      expect(tester.widget(find.byKey(const ValueKey('v7-review-artwork'))), isA<Image>());
      expect(find.text('100k', findRichText: true), findsOneWidget);
      expect(find.text('150k', findRichText: true), findsOneWidget);
      expect(find.text('113k', findRichText: true), findsOneWidget);
      expect(find.text('136k', findRichText: true), findsOneWidget);
      expect(find.text('Coffee & drinks'), width < 820 ? findsNothing : findsOneWidget);
      void assertSymmetry() {
        if (width >= 820) return;
        void pair(String a, String b) {
          final left = tester.getRect(find.byKey(ValueKey('v7-action-$a')));
          final right = tester.getRect(find.byKey(ValueKey('v7-action-$b')));
          expect(left.width, closeTo(right.width, .01));
          expect(left.height, closeTo(right.height, .01));
          expect(left.top, closeTo(right.top, .01));
          expect(left.center.dx + right.center.dx, closeTo(width, .01));
          expect(right.left - left.right, closeTo(16, .01));
        }
        pair('book', 'coffee');
        pair('wifi', 'review');
        for (final prices in [('100k', '150k'), ('113k', '136k')]) {
          final left = tester.getCenter(find.text(prices.$1, findRichText: true));
          final right = tester.getCenter(find.text(prices.$2, findRichText: true));
          expect(left.dy, closeTo(right.dy, .01));
          expect(left.dx + right.dx, closeTo(width, .01));
        }
      }
      assertSymmetry();
      for (final language in [AppLanguage.ru, AppLanguage.vi]) {
        localization.setLanguage(language);
        await tester.pump();
        expect(tester.takeException(), isNull);
        assertSymmetry();
      }
      await tester.pumpWidget(const SizedBox.shrink());
      localization.dispose();
      expect(tester.takeException(), isNull);
    });
  }
}
