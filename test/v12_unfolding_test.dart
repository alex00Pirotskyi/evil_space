import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:evil_space/app_shell.dart';
import 'package:evil_space/app_route.dart';
import 'package:evil_space/brand_surface.dart';
import 'package:evil_space/localization.dart';

void main() {
  test('booking deep link is enabled only in the V12 build', () {
    final expected = evilFrameless ? AppRoute.book : AppRoute.home;
    expect(AppRoute.fromUri(Uri.parse('/book')), expected);
    expect(AppRoute.fromUri(Uri.parse('/book/')), expected);
    expect(AppRoute.fromUri(Uri.parse('/book?source=home')), expected);
    expect(AppRoute.book.path, '/book');
  });
  if (!evilFrameless) return;
  testWidgets('old book link opens only the quick reservation', (tester) async {
    final localization = LocalizationController();
    addTearDown(localization.dispose);
    AppRoute route = AppRoute.book;
    await tester.pumpWidget(MaterialApp(home: StatefulBuilder(builder: (context, setState) =>
      DailyScreen(currentRoute: route, localization: localization, isActive: false,
        onNavigate: (next) => setState(() => route = next)))));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('quick-reservation')), findsOneWidget);
    expect(find.text('Workspace rates'), findsNothing);
    expect(find.byType(Dialog), findsNothing);
    await tester.tap(find.byKey(const ValueKey('reservation-close')));
    await tester.pumpAndSettle();
    expect(route, AppRoute.home);
    expect(find.byKey(const ValueKey('quick-reservation')), findsNothing);
  });
  for (final width in [320.0,390.0,768.0,1024.0,1440.0]) {
    testWidgets('V12 responsive navigation at $width', (tester) async {
      tester.view.devicePixelRatio=1;
      tester.view.physicalSize=Size(width,1000);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final localization=LocalizationController();
      AppRoute route=AppRoute.home;
      await tester.pumpWidget(MaterialApp(home:StatefulBuilder(builder:(context,setState)=>
        DailyScreen(currentRoute:route,localization:localization,isActive:false,
          onNavigate:(next)=>setState(()=>route=next)))));
      await tester.pump();
      expect(tester.takeException(),isNull);
      final header=find.byKey(const ValueKey('v12-fixed-header'));
      final original= tester.getRect(header);
      final homeBook=find.byKey(const ValueKey('v12-book'));
      final homeCoffee=find.byKey(const ValueKey('v12-coffee'));
      expect(find.text('Your best work.'),findsOneWidget);
      expect(find.text('Workspace rates'),findsNothing);
      expect(PublicPalette.paper,const Color(0xFF000000));
      expect(PublicPalette.ink,const Color(0xFFF2F2F2));
      expect(tester.getSize(homeBook),tester.getSize(homeCoffee));
      await tester.tap(homeBook);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 230));
      expect(tester.getRect(header),original);
      await tester.pumpAndSettle();
      expect(route, AppRoute.home);
      expect(find.byKey(const ValueKey('quick-reservation')), findsOneWidget);
      expect(find.byKey(const ValueKey('v12-date-0')), findsOneWidget);
      expect(find.byKey(const ValueKey('v12-date-1')), findsOneWidget);
      expect(find.text('Workspace rates'), findsNothing);
      expect(find.byKey(const ValueKey('v12-reserve')), findsNothing);
      expect(find.text('Your best work.'), findsNothing);
      expect(find.byType(Dialog), findsNothing);
      expect(tester.takeException(), isNull);
      await tester.tap(find.byKey(const ValueKey('reservation-close')));
      await tester.pumpAndSettle();
      expect(route, AppRoute.home);
      expect(find.byKey(const ValueKey('quick-reservation')), findsNothing);
      await tester.tap(homeCoffee);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 220));
      expect(tester.getRect(header),original);
      expect(find.byKey(const ValueKey('v12-shared-flight')),findsOneWidget);
      await tester.pumpAndSettle();
      expect(route,AppRoute.menu);
      expect(find.text('Coffee.'),findsNothing);
      expect(find.text('Delivered to your desk'),findsNothing);
      expect(find.text('Loading the live menu…'),findsOneWidget);
      expect(header,findsNothing);
      expect(find.byKey(const ValueKey('v12-mobile-order-bar')),width<768?findsOneWidget:findsNothing);
      expect(find.byKey(const ValueKey('v12-cart-sidebar')),width>=768?findsOneWidget:findsNothing);
      await tester.tap(find.byKey(const ValueKey('v12-menu-home')));
      await tester.pumpAndSettle();
      for(final language in [AppLanguage.ru,AppLanguage.vi]){
        localization.setLanguage(language);await tester.pump();
        expect(tester.takeException(),isNull);
        await tester.ensureVisible(homeBook);await tester.tap(homeBook);
        await tester.pumpAndSettle();
        expect(route,AppRoute.home);
        expect(find.byKey(const ValueKey('quick-reservation')), findsOneWidget);
        expect(tester.takeException(),isNull);
        final back=find.byKey(const ValueKey('reservation-close'));
        await tester.ensureVisible(back);await tester.tap(back);
        await tester.pumpAndSettle();
      }
      await tester.pumpWidget(const SizedBox.shrink());
      localization.dispose();
      expect(tester.takeException(),isNull);
    });
  }
}
