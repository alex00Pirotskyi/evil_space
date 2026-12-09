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

class _SizeOnlyApi extends CheckoutApi {
  @override
  Future<MenuCatalog> menu() async=>MenuCatalog.fromJson({'groups':[
    {'id':'coffee','name':'Classic coffee','items':[
      {'id':'americano','name':'Americano','priceVnd':45000,'options':[
        {'id':'size','type':'single','name':'Size','required':true,'default':'s','values':[
          {'id':'s','name':'S'},{'id':'l','name':'L','priceDeltaVnd':15000}]},
        {'id':'shots','type':'dots','name':'Shots','min':1,'max':3,'default':1,'pricePerStepVnd':15000},
        {'id':'extras','type':'multiple','name':'Extras','values':[
          {'id':'syrup','name':'Syrup','priceDeltaVnd':10000}]},
      ]},
      {'id':'flat-white','name':'Flat White','priceVnd':70000,'options':[
        {'id':'shots','type':'dots','name':'Shots','min':1,'max':3,'default':1,'pricePerStepVnd':15000}]},
    ]},
    {'id':'drinks','name':'Drinks','items':[
      {'id':'energy-drink','name':'Energy Drink','priceVnd':45000,'options':[
        {'id':'brand','type':'single','name':'Choose brand','required':true,'values':[
          {'id':'monster','name':'Monster'},{'id':'red-bull','name':'Red Bull','priceDeltaVnd':5000}]}]},
    ]},
  ]});
  List<MenuCartRequestLine>? submitted;
  @override
  MenuOrderPayment payment(String token,List<MenuCartRequestLine> cart,int? grant) {
    int price(MenuCartRequestLine line)=>switch(line.itemId) {
      'americano'=>line.options['size']=='l'?60000:45000,
      'energy-drink'=>line.options['brand']=='red-bull'?50000:45000,
      'flat-white'=>70000,
      _=>45000,
    };
    final subtotal=cart.fold<int>(0,(sum,line)=>sum+line.quantity*price(line));
    return MenuOrderPayment.fromJson({
      'token':token,'orderCode':'ABC234','paymentMessage':'EVIL ABC234',
      'amountVnd':subtotal,'originalAmountVnd':subtotal,'status':'pending',
      'qrPayload':'qr:$subtotal','expiresAt':2000000000,
      'items':cart.map((line)=>{'itemId':line.itemId,'quantity':line.quantity,
        'unitPriceVnd':price(line)}).toList(),
    });
  }
  @override
  Future<MenuOrderPayment> createCartOrder(List<MenuCartRequestLine> cart,{
    int? promoGrantId,String? paymentToken}) async {
    submitted=cart;
    return super.createCartOrder(cart,promoGrantId:promoGrantId,paymentToken:paymentToken);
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

  for(final width in [390.0,1440.0]) {
    testWidgets('V12 two exact size prices, no extra customizations, direct brand products at $width',(tester) async {
      setViewport(tester,width);
      final locale=LocalizationController();
      final api=_SizeOnlyApi();
      await tester.pumpWidget(MaterialApp(home:MenuScreen(api:api,
        localization:locale,onBack:(){},embeddedV12:true)));
      await tester.pumpAndSettle();
      final americano=find.byKey(const ValueKey('menu-item-americano'));
      expect(find.descendant(of:americano,matching:find.text('S 45k · L 60k VND')),findsOneWidget);
      expect(find.textContaining('From '),findsNothing);
      await tester.tap(americano);
      await tester.pumpAndSettle();
      expect(find.text('Choose size'),findsOneWidget);
      expect(find.text('Shots'),findsNothing);
      expect(find.text('Extras'),findsNothing);
      expect(find.text('Syrup'),findsNothing);
      final small=find.byKey(const ValueKey('v12-option-size-s'));
      final large=find.byKey(const ValueKey('v12-option-size-l'));
      expect(find.descendant(of:small,matching:find.text('45,000 VND')),findsOneWidget);
      expect(find.descendant(of:large,matching:find.text('60,000 VND')),findsOneWidget);
      await tester.tap(large);
      await tester.pumpAndSettle();
      expect(find.text('Choose size'),findsNothing);
      expect(find.text('60,000 VND'),findsWidgets);
      expect(api.submitted,isNull);
      final red=find.byKey(const ValueKey('menu-item-energy-drink-red-bull'));
      await tester.ensureVisible(red);
      await tester.pumpAndSettle();
      expect(find.descendant(of:red,matching:find.text('Red Bull')),findsOneWidget);
      await tester.tap(red);
      await tester.pumpAndSettle();
      expect(find.text('Choose brand'),findsNothing);
      expect(find.text('110,000 VND'),findsWidgets);
      final flat=find.byKey(const ValueKey('menu-item-flat-white'));
      await tester.ensureVisible(flat);
      await tester.pumpAndSettle();
      await tester.tap(flat);
      await tester.pumpAndSettle();
      expect(find.text('Shots'),findsNothing);
      expect(find.text('180,000 VND'),findsWidgets);
      await tester.tap(find.byKey(const ValueKey('menu-pay')));
      await tester.pumpAndSettle();
      final submitted=api.submitted!;
      expect(submitted.first.itemId,'americano');
      expect(submitted.first.options,{'size':'l'});
      expect(submitted[1].itemId,'energy-drink');
      expect(submitted[1].options,{'brand':'red-bull'});
      expect(submitted[2].options,isEmpty);
      expect(api.current!.amountVnd,180000);
      expect(tester.takeException(),isNull);
      await tester.pumpWidget(const SizedBox());
      locale.dispose();
    });
  }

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
