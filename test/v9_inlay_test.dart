import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:evil_space/app_route.dart';
import 'package:evil_space/app_shell.dart';
import 'package:evil_space/brand_surface.dart';
import 'package:evil_space/brand_logo.dart';
import 'package:evil_space/gold_inlay.dart';
import 'package:evil_space/localization.dart';

void main() {
  if (!evilFrameless) return;
  testWidgets('Inlay follows light direction without moving or resizing text', (tester) async {
    int step = 0;
    late StateSetter change;
    await tester.pumpWidget(MaterialApp(home: StatefulBuilder(builder: (context, setState) {
      change = setState;
      return GoldInlayLight(step: step, child: Builder(builder: (context) =>
        Center(child: Text('150k', style: GoldInlay.engraved(context,
          const TextStyle(fontSize: 42))))));
    })));
    final label = find.text('150k');
    final original = tester.getRect(label);
    expect(tester.widget<Text>(label).style?.color, GoldInlay.gold);
    change(() => step = 3);
    await tester.pump();
    expect(tester.widget<Text>(label).style?.color, isNot(GoldInlay.gold));
    expect(tester.getRect(label), original);
    expect(tester.takeException(), isNull);
    expect(GoldInlayLight.stepFor(const Offset(0, 0), const Size(390, 844)), 3);
    expect(GoldInlayLight.stepFor(const Offset(390, 844), const Size(390, 844)), -3);
  });
  for (final width in [320.0,375.0,390.0,430.0,768.0,819.0,820.0,1024.0,1440.0,1920.0]) {
    testWidgets('V9 inlaid homepage at ${width.toInt()}px', (tester) async {
      tester.view.devicePixelRatio=1;
      tester.view.physicalSize=Size(width,844);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final localization=LocalizationController();
      AppRoute? destination;
      await tester.pumpWidget(MaterialApp(home:DailyScreen(
        currentRoute:AppRoute.home,localization:localization,
        isActive:false,onNavigate:(route)=>destination=route)));
      await tester.pump();
      expect(tester.takeException(),isNull);
      expect(find.byKey(const ValueKey('v9-inlay-home')),findsOneWidget);
      expect(find.byKey(const ValueKey('v7-review-artwork')),findsNothing);
      expect(find.byType(Image),findsNothing);
      expect(find.text('Desk passes'),findsOneWidget);
      expect(find.text('Book a desk'),findsOneWidget);
      final heading = tester.widget<Text>(find.text('Book a desk'));
      expect(heading.style?.color, GoldInlay.gold);
      expect(heading.style?.shadows?.length, 2);
      final caption = tester.widget<Text>(find.text('Today or tomorrow'));
      expect(caption.style?.color, PublicPalette.inkMuted);
      expect(caption.style?.shadows, isNull);
      final logo = tester.widget<EvilCoworkingLogo>(find.byType(EvilCoworkingLogo));
      expect(logo.engraved, isTrue);
      expect(find.byType(GoldInlayRule), findsWidgets);
      expect(find.text('Order coffee'),findsOneWidget);
      expect(find.text('Coffee & drinks'),width<820?findsNothing:findsOneWidget);
      Rect action(String id)=>tester.getRect(find.byKey(ValueKey('v9-action-$id')));
      void symmetry() {
        final book=action('book'),coffee=action('coffee');
        expect(book.width,closeTo(coffee.width,.1));
        expect(book.height,closeTo(coffee.height,.1));
        expect(book.top,closeTo(coffee.top,.1));
        expect(book.center.dx+coffee.center.dx,closeTo(width,.1));
        final wifi=action('wifi'),review=action('review');
        expect(wifi.width,closeTo(review.width,.1));
        expect(wifi.height,closeTo(review.height,.1));
        expect(wifi.top,closeTo(review.top,.1));
        final rates=tester.getRect(find.byKey(const ValueKey('v9-rates')));
        for(final prices in [('100k','150k'),('113k','136k')]){
          final left=tester.getCenter(find.text(prices.$1,findRichText:true));
          final right=tester.getCenter(find.text(prices.$2,findRichText:true));
          expect(left.dy,closeTo(right.dy,.1));
          expect(left.dx+right.dx,closeTo(rates.left+rates.right,.1));
        }
      }
      symmetry();
      for(final language in [AppLanguage.ru,AppLanguage.vi]){
        localization.setLanguage(language);await tester.pump();
        expect(tester.takeException(),isNull);symmetry();
      }
      localization.setLanguage(AppLanguage.en);await tester.pump();
      await tester.ensureVisible(find.byKey(const ValueKey('v9-action-coffee')));
      await tester.tap(find.byKey(const ValueKey('v9-action-coffee')));
      await tester.pump();expect(destination,AppRoute.menu);
      await tester.pumpWidget(const SizedBox.shrink());
      localization.dispose();expect(tester.takeException(),isNull);
    });
  }
}
