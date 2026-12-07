import 'dart:ui' show PointerDeviceKind;

import 'package:evil_space/app_route.dart';
import 'package:evil_space/app_router.dart';
import 'package:evil_space/brand_surface.dart';
import 'package:evil_space/localization.dart';
import 'package:evil_space/menu_api.dart';
import 'package:evil_space/menu_screen.dart';
import 'package:evil_space/qr_transition.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qr_flutter/qr_flutter.dart';

import 'menu_live_checkout_test.dart' show CheckoutApi;
import 'menu_options_flow_test.dart' show OptionsApi;

class _CategorizedApi extends CheckoutApi {
  int menuRequests=0;
  @override
  Future<MenuCatalog> menu() async {
    menuRequests++;
    return MenuCatalog.fromJson({'groups':[
      {'id':'classic','name':'Classic coffee','items':[
        {'id':'coffee','name':'Coffee','priceVnd':45000},
        {'id':'espresso','name':'Espresso','priceVnd':45000},
        {'id':'latte','name':'Latte','priceVnd':45000},
      ]},
      {'id':'drinks','name':'Cold drinks','items':[
        {'id':'cola','name':'Cola','priceVnd':30000},
      ]},
    ]});
  }
}

class _LongMenuApi extends CheckoutApi {
  @override
  Future<MenuCatalog> menu() async => MenuCatalog.fromJson({'groups':[
    {'id':'classic','name':'Classic coffee','items':[
      for(var i=0;i<30;i++) {'id':'drink-$i','name':'Drink $i','priceVnd':45000},
    ]},
    {'id':'cold','name':'Cold drinks','items':[
      {'id':'cola','name':'Cola','priceVnd':30000},
    ]},
  ]});
}

void setViewport(WidgetTester tester,double width) {
  tester.view.devicePixelRatio=1;
  tester.view.physicalSize=Size(width,844);
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

void main() {
  for(final width in [320.0,390.0,768.0,1024.0,1440.0]) {
    testWidgets('V12 full-tile buttons, responsive grid, sticky cart and direct QR at $width',(tester) async {
      setViewport(tester,width);
      final api=_CategorizedApi();
      final locale=LocalizationController();
      await tester.pumpWidget(MaterialApp(home:MenuScreen(
        api:api,localization:locale,onBack:(){},embeddedV12:true)));
      await tester.pumpAndSettle();
      expect(find.byType(QrTransition),findsNothing);
      expect(find.byType(QrImageView),findsNothing);
      expect(api.creates,isEmpty);
      final pay=find.byKey(const ValueKey('menu-pay'));
      final position=tester.getRect(pay);
      expect(find.byKey(const ValueKey('v12-category-drinks')),findsNothing);
      expect(find.byKey(const ValueKey('v12-category-all')),findsNothing);
      expect(find.text('Coffee.'),findsNothing);
      expect(find.text('Delivered to your desk'),findsNothing);
      expect(find.byType(RefreshIndicator),findsNothing);
      expect(find.byKey(const ValueKey('menu-item-coffee')),findsOneWidget);
      expect(find.byKey(const ValueKey('menu-item-cola')),findsOneWidget);
      final firstCard=tester.getRect(find.byKey(const ValueKey('v12-product-card-coffee')));
      final secondCard=tester.getRect(find.byKey(const ValueKey('v12-product-card-espresso')));
      final thirdCard=tester.getRect(find.byKey(const ValueKey('v12-product-card-latte')));
      expect(secondCard.top,firstCard.top);
      expect(secondCard.left,greaterThan(firstCard.right));
      expect(secondCard.height,firstCard.height);
      expect(secondCard.width,closeTo(firstCard.width,0.01));
      if(width>=1024) {
        expect(thirdCard.top,firstCard.top);
        expect(thirdCard.left,greaterThan(secondCard.right));
      } else {
        expect(thirdCard.top,greaterThan(firstCard.bottom));
      }
      if(width>=700) {
        final sidebar=tester.getRect(find.byKey(const ValueKey('v12-cart-sidebar')));
        expect(sidebar.left,greaterThan(firstCard.right));
      }
      final cola=find.byKey(const ValueKey('menu-item-cola'));
      expect(tester.widget<TextButton>(cola).onPressed,isNotNull);
      expect(find.byKey(const ValueKey('v12-add-cola')),findsNothing);
      expect(find.byKey(const ValueKey('menu-remove-cola')),findsNothing);
      expect(tester.getSize(cola).height,greaterThanOrEqualTo(104));
      await tester.ensureVisible(cola);
      await tester.pumpAndSettle();
      // Tap the product name and then the empty lower corner of the same
      // button: both must add exactly one item, not only a small add icon.
      await tester.tap(find.descendant(of:cola,matching:find.text('Cola')));
      await tester.pumpAndSettle();
      expect(find.descendant(of:cola,matching:find.textContaining('×1')),findsOneWidget);
      await tester.tapAt(tester.getRect(cola).bottomRight-const Offset(14,14));
      await tester.pumpAndSettle();
      expect(find.descendant(of:cola,matching:find.textContaining('×2')),findsOneWidget);
      expect(find.text('60,000 VND'),findsWidgets);
      if (width>=700) {
        expect(find.byKey(const ValueKey('v12-cart-sidebar')),findsOneWidget);
        expect(find.byKey(const ValueKey('v12-sidebar-cart-lines')),findsOneWidget);
        expect(find.byKey(const ValueKey('v12-mobile-order-bar')),findsNothing);
      } else {
        expect(find.byKey(const ValueKey('v12-mobile-order-bar')),findsOneWidget);
        expect(find.byKey(const ValueKey('v12-cart-sidebar')),findsNothing);
        expect(position.top,lessThan(100));
      }
      expect(tester.getRect(pay),position);
      if(width>=700) {
        await tester.tap(find.byKey(const ValueKey('v12-cart-minus-cola:{}')));
        await tester.pumpAndSettle();
        expect(find.descendant(of:cola,matching:find.textContaining('×1')),findsOneWidget);
      }
      expect(api.creates,isEmpty);
      await tester.tap(pay);
      await tester.pumpAndSettle();
      expect(api.creates.length,1);
      if(width<700) {
        // The existing mobile cart can still edit quantities after tile-only selection.
        final minus=find.byTooltip('-');
        await tester.ensureVisible(minus);
        await tester.pumpAndSettle();
        await tester.tap(minus);
        await tester.pumpAndSettle();
        expect(api.updates.last.single.quantity,1);
      }
      expect(api.current!.amountVnd,30000);
      expect(find.byType(QrTransition),findsNothing);
      expect(find.byType(QrImageView),findsOneWidget);
      expect(find.text('EVIL ABC234'),findsOneWidget);
      expect(tester.takeException(),isNull);
      await tester.pumpWidget(const SizedBox());
      locale.dispose();
    });
  }

  testWidgets('V12 swipe and mouse drag move the list without moving the order bar',(tester) async {
    setViewport(tester,390);
    final api=_LongMenuApi();
    final locale=LocalizationController();
    await tester.pumpWidget(MaterialApp(home:MenuScreen(
      api:api,localization:locale,onBack:(){},embeddedV12:true)));
    await tester.pumpAndSettle();
    final list=find.byKey(const ValueKey('menu-list'));
    final order=find.byKey(const ValueKey('menu-pay'));
    final position=tester.getRect(order);
    final controller=tester.widget<ListView>(list).controller!;
    expect(tester.getRect(list).top,lessThan(100));
    expect(find.byKey(const ValueKey('menu-item-drink-29')),findsNothing);
    for(final kind in [PointerDeviceKind.touch,PointerDeviceKind.mouse]) {
      controller.jumpTo(0);
      await tester.pumpAndSettle();
      final before=controller.offset;
      final bounds=tester.getRect(list);
      final gesture=await tester.startGesture(
        Offset(bounds.left+60,bounds.top+300),kind:kind);
      await gesture.moveBy(const Offset(0,-120));
      await tester.pump(const Duration(milliseconds:16));
      await gesture.moveBy(const Offset(0,-220));
      await tester.pump(const Duration(milliseconds:180));
      await gesture.up();
      await tester.pumpAndSettle();
      expect(controller.offset,greaterThan(before+100));
      expect(tester.getRect(order),position);
    }
    expect(api.creates,isEmpty);
    expect(tester.widget<TextButton>(order).onPressed,isNull);
    expect(tester.takeException(),isNull);
    await tester.pumpWidget(const SizedBox());
    locale.dispose();
  });

  testWidgets('V12 configuration keeps options and one live price',(tester) async {
    setViewport(tester,390);
    final locale=LocalizationController();
    final api=OptionsApi();
    await tester.pumpWidget(MaterialApp(home:MenuScreen(api:api,
      localization:locale,onBack:(){},embeddedV12:true)));
    await tester.pumpAndSettle();
    final americano=find.byKey(const ValueKey('menu-item-americano'));
    await tester.tap(americano);
    await tester.pumpAndSettle();
    final add=find.byKey(const ValueKey('v12-add-configured'));
    expect(add,findsOneWidget);
    expect(find.descendant(of:add,matching:find.text('40,000 VND')),findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('v12-option-milk-milk')));
    await tester.pump();
    expect(find.descendant(of:add,matching:find.text('45,000 VND')),findsOneWidget);
    await tester.tap(add);
    await tester.pumpAndSettle();
    expect(find.descendant(of:find.byKey(const ValueKey('menu-pay')),
      matching:find.text('45,000 VND')),findsOneWidget);
    expect(api.ordered,isNull);
    expect(tester.takeException(),isNull);
    await tester.pumpWidget(const SizedBox());
    locale.dispose();
  });

  if(evilFrameless) {
    testWidgets('V12 home defers live catalog and loads it only on demand',(tester) async {
      setViewport(tester,390);
      final locale=LocalizationController();
      final api=_CategorizedApi();
      final router=EvilSpaceRouterDelegate(localization:locale,menuApi:api);
      await tester.pumpWidget(MaterialApp.router(routerDelegate:router,
        routeInformationParser:const EvilSpaceRouteParser()));
      await tester.pumpAndSettle();
      expect(api.menuRequests,0);
      expect(find.byType(MenuScreen,skipOffstage:false),findsNothing);
      router.navigate(AppRoute.menu);
      await tester.pumpAndSettle();
      expect(api.menuRequests,1);
      expect(find.byType(MenuScreen),findsOneWidget);
      expect(find.byKey(const ValueKey('v12-fixed-header')),findsNothing);
      expect(find.byType(QrTransition,skipOffstage:false),findsNothing);
      expect(tester.takeException(),isNull);
      await tester.pumpWidget(const SizedBox());
      router.dispose();
      locale.dispose();
    });
  }
}
