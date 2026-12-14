import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:evil_space/admin_api.dart';
import 'package:evil_space/admin_screen.dart';
import 'package:evil_space/admin_api_models.dart';

class BookingAdminApi extends AdminApi {
  bool cancelled = false;
  final cancelledIds = <int>[];
  @override
  Future<OperationsSnapshot> operations() async => OperationsSnapshot.fromJson({
    'booking_requests': [if (!cancelled) {
      'id': 42, 'name': 'Accepted guest', 'contact_type': 'phone',
      'contact_value': '+84901234567', 'status': 'accepted',
      'service_day': DateTime.now().millisecondsSinceEpoch ~/ 1000,
      'amount_vnd': 200000, 'handled_by_email': 'automatic',
    }],
  });
  @override
  Future<OperationsSnapshot> cancelBooking(int id) async {
    cancelledIds.add(id);
    cancelled = true;
    return operations();
  }
}

void main() {
  testWidgets('accepted bookings can be cancelled from the admin dashboard', (tester) async {
    final api = BookingAdminApi();
    await tester.pumpWidget(MaterialApp(home: AdminScreen(api: api,
      onExit: () {}, onManageAdmins: () {})));
    await tester.pumpAndSettle();
    expect(find.text('Accepted guest'), findsOneWidget);
    final cancel = find.text('ОТМЕНИТЬ');
    await tester.ensureVisible(cancel);
    await tester.tap(cancel);
    await tester.pumpAndSettle();
    expect(api.cancelledIds, [42]);
    expect(find.text('Accepted guest'), findsNothing);
    expect(find.text('БРОНЬ ОТМЕНЕНА'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('income shows itemized menu sales and payment details', (tester) async {
    final api = SalesAdminApi();
    await tester.pumpWidget(MaterialApp(home: AdminScreen(
      api: api, onExit: () {}, onManageAdmins: () {})));
    await tester.pumpAndSettle();

    await tester.tap(find.text('EN'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('INCOME'));
    await tester.pumpAndSettle();

    expect(find.text('MENU SALES'), findsOneWidget);
    await tester.ensureVisible(find.text('2 × Cola'));
    expect(find.text('ORDER ABC234'), findsOneWidget);
    expect(find.text('2 × Cola'), findsOneWidget);
    expect(find.textContaining('EVIL ABC234'), findsOneWidget);
    expect(find.textContaining('staff@evils.space'), findsOneWidget);
    expect(find.textContaining('Test customer'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('add customer remains available while dashboard data is unavailable', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: AdminScreen(
          api: AdminApi(),
          onExit: () {},
          onManageAdmins: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    final addCustomer = find.text('ДОБАВИТЬ КЛИЕНТА');
    expect(addCustomer, findsOneWidget);

    await tester.tap(addCustomer);
    await tester.pumpAndSettle();

    expect(find.text('ДНЕВНОЙ ПРОПУСК'), findsOneWidget);
    expect(find.text('МЕСЯЧНЫЙ ПРОПУСК'), findsOneWidget);
  });
}


class SalesAdminApi extends AdminApi {
  @override
  Future<OperationsSnapshot> operations() async => OperationsSnapshot.fromJson({
    'income': {'today': 60000, 'seven_days': 60000, 'thirty_days': 60000, 'all': 60000},
    'menu_sales': [
      {
        'id': 7,
        'order_code': 'ABC234',
        'item_name': '2 × Cola',
        'amount_vnd': 60000,
        'original_amount_vnd': 60000,
        'promo_discount_vnd': 0,
        'payment_message': 'EVIL ABC234',
        'created_at': DateTime.now().millisecondsSinceEpoch ~/ 1000,
        'paid_at': DateTime.now().millisecondsSinceEpoch ~/ 1000,
        'paid_by_email': 'staff@evils.space',
        'customer_name': 'Test customer',
        'items': [
          {
            'item_name': 'Cola',
            'quantity': 2,
            'unit_price_vnd': 30000,
            'line_total_vnd': 60000,
            'selection_summary': null,
          },
        ],
      },
    ],
  });
}
