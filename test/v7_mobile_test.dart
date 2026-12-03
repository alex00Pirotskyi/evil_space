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
      expect(find.text('100k', findRichText: true), findsOneWidget);
      expect(find.text('150k', findRichText: true), findsOneWidget);
      expect(find.text('113k', findRichText: true), findsOneWidget);
      expect(find.text('136k', findRichText: true), findsOneWidget);
      expect(find.text('Coffee & drinks'), width < 820 ? findsNothing : findsOneWidget);
      for (final language in [AppLanguage.ru, AppLanguage.vi]) {
        localization.setLanguage(language);
        await tester.pump();
        expect(tester.takeException(), isNull);
      }
      await tester.pumpWidget(const SizedBox.shrink());
      localization.dispose();
      expect(tester.takeException(), isNull);
    });
  }
}
