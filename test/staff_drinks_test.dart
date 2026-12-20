import 'package:evil_space/localization.dart';
import 'package:evil_space/menu_api.dart';
import 'package:evil_space/menu_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qr_flutter/qr_flutter.dart';

import 'menu_live_checkout_test.dart' show CheckoutApi, tapVisible;

class _StaffApi extends CheckoutApi {
  final recorded = <List<MenuCartRequestLine>>[];
  final confirmations = <(int, bool)>[];
  final tokens = <String>[];

  @override
  Future<bool> canConfirmCheckout() async => true;

  @override
  Future<void> recordFreeDrinks(
    String token,
    List<MenuCartRequestLine> cart,
  ) async {
    tokens.add(token);
    recorded.add(cart);
  }

  @override
  Future<void> confirmCheckout(
    MenuOrderPayment order, {
    required bool cash,
  }) async {
    confirmations.add((order.amountVnd, cash));
    status = 'paid';
  }
}

Future<void> openMenu(
  WidgetTester tester,
  CheckoutApi api, {
  double width = 1024,
}) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 844);
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(
    MaterialApp(
      home: MenuScreen(
        api: api,
        localization: LocalizationController(),
        onBack: () {},
        embeddedV12: true,
      ),
    ),
  );
  await tester.pumpAndSettle();
  await tapVisible(tester, find.byKey(const ValueKey('menu-item-cola')));
}

void main() {
  final free = find.byKey(const ValueKey('free-cola:{}'));
  final undo = find.byKey(const ValueKey('undo-free-cola:{}'));
  final save = find.byKey(const ValueKey('staff-confirm-free'));
  final cart = find.byKey(const ValueKey('menu-pay'));
  final code = find.byType(QrImageView);
  final qr = find.byKey(const ValueKey('staff-confirm-qr'));
  final cash = find.byKey(const ValueKey('staff-confirm-cash'));

  testWidgets('guest cannot mark a drink free or confirm a payment', (
    tester,
  ) async {
    await openMenu(tester, CheckoutApi());
    expect(free, findsNothing);
    await tapVisible(tester, cart);
    expect(free, findsNothing);
    expect(cash, findsNothing);
    expect(qr, findsNothing);
    expect(find.byType(QrImageView), findsOneWidget);
  });

  testWidgets(
    'Go to cart opens staff controls, all-free has no QR or payment',
    (tester) async {
      final api = _StaffApi();
      await openMenu(tester, api, width: 768);
      expect(find.text('Go to cart'), findsOneWidget);
      expect(free, findsNothing);
      expect(qr, findsNothing);
      expect(cash, findsNothing);
      expect(code, findsNothing);
      await tapVisible(tester, cart);
      expect(find.text('Show QR'), findsNothing);
      expect(code, findsOneWidget);
      expect(qr, findsOneWidget);
      expect(cash, findsOneWidget);
      expect(api.creates, hasLength(1));
      expect(api.confirmations, isEmpty);
      await tapVisible(tester, free);
      expect(save, findsOneWidget);
      expect(cash, findsNothing);
      expect(qr, findsNothing);
      expect(code, findsNothing);
      expect(api.cancellations, [api.creates.single]);
      await tapVisible(tester, undo);
      expect(code, findsOneWidget);
      expect(api.creates, hasLength(2));
      expect(api.creates.last, isNot(api.creates.first));
      expect(qr, findsOneWidget);
      expect(cash, findsOneWidget);
      expect(save, findsNothing);
      await tapVisible(tester, free);
      await tapVisible(tester, save);
      expect(api.cancellations, api.creates);
      expect(api.recorded.single.single.freeQuantity, 1);
      expect(api.confirmations, isEmpty);
      expect(find.byType(QrImageView), findsNothing);
      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();
      expect(free, findsNothing);
      expect(save, findsNothing);
    },
  );

  for (final useCash in [true, false]) {
    testWidgets(
      'one free of two and direct ${useCash ? 'cash' : 'QR'} confirmation',
      (tester) async {
        final api = _StaffApi();
        await openMenu(tester, api);
        await tapVisible(tester, find.byKey(const ValueKey('menu-item-cola')));
        expect(find.text('Go to cart'), findsOneWidget);
        expect(free, findsNothing);
        expect(qr, findsNothing);
        expect(cash, findsNothing);
        await tapVisible(tester, cart);
        expect(code, findsOneWidget);
        expect(api.current!.amountVnd, 60000);
        expect(api.confirmations, isEmpty);
        await tapVisible(tester, free);
        expect(undo, findsOneWidget);
        expect(free, findsOneWidget);
        expect(find.text('60,000 VND'), findsNothing);
        await tapVisible(tester, useCash ? cash : qr);
        expect(api.confirmations, [(30000, useCash)]);
        expect(api.recorded, isEmpty);
        await tester.pump(const Duration(seconds: 2));
        await tester.pumpAndSettle();
        expect(free, findsNothing);
      },
    );
  }

  testWidgets('returning to the menu keeps an all-free cart accessible', (
    tester,
  ) async {
    final api = _StaffApi();
    await openMenu(tester, api);
    await tapVisible(tester, cart);
    await tapVisible(tester, free);
    await tapVisible(tester, find.byKey(const ValueKey('checkout-menu')));
    expect(find.text('Go to cart'), findsOneWidget);
    expect(undo, findsNothing);
    expect(save, findsNothing);
    await tapVisible(tester, cart);
    expect(undo, findsOneWidget);
    expect(save, findsOneWidget);
    expect(api.cancellations, [api.creates.single]);
    expect(code, findsNothing);
    expect(api.recorded, isEmpty);
    expect(api.confirmations, isEmpty);
  });

  testWidgets('staff QR automatically updates to the exact balance', (
    tester,
  ) async {
    final api = _StaffApi();
    await openMenu(tester, api);
    await tapVisible(tester, find.byKey(const ValueKey('menu-item-coffee')));
    await tapVisible(tester, cart);
    expect(code, findsOneWidget);
    expect(api.current!.amountVnd, 75000);
    await tapVisible(tester, free);
    expect(api.updateTokens, [api.creates.single]);
    expect(find.byType(QrImageView), findsOneWidget);
    expect(api.current!.amountVnd, 45000);
    expect(api.confirmations, isEmpty);
    await tapVisible(tester, qr);
    expect(api.confirmations, [(45000, false)]);
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
  });

  testWidgets('phone cancels an existing QR before recording the drink', (
    tester,
  ) async {
    final api = _StaffApi();
    await openMenu(tester, api, width: 390);
    expect(find.text('Go to cart'), findsOneWidget);
    expect(free, findsNothing);
    expect(cash, findsNothing);
    expect(qr, findsNothing);
    await tapVisible(tester, cart);
    expect(api.creates, hasLength(1));
    expect(find.text('Show QR'), findsNothing);
    expect(find.byType(QrImageView), findsOneWidget);
    expect(qr, findsOneWidget);
    expect(cash, findsOneWidget);
    expect(find.text('PAY CASH'), findsNothing);
    await tapVisible(tester, free);
    expect(api.cancellations, [api.creates.single]);
    expect(find.byType(QrImageView), findsNothing);
    expect(api.recorded, isEmpty);
    await tapVisible(tester, save);
    expect(api.tokens.single, isNot(api.creates.single));
    expect(api.recorded.single.single.toJson()['freeQuantity'], 1);
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
  });
}
