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

    expect(find.text('TOTAL REVENUE'), findsOneWidget);
    final freebies = find.text('FREE DRINKS  ·  1');
    await tester.scrollUntilVisible(freebies, 250, scrollable: find.byType(Scrollable).last);
    await tester.pumpAndSettle();
    await tester.tap(freebies);
    await tester.pumpAndSettle();
    expect(find.text('1 × Americano · Large'), findsOneWidget);
    expect(find.textContaining('barista@evils.space'), findsOneWidget);
    expect(find.textContaining('7 days  ·  3'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('ORDER ABC234'),
      350,
      scrollable: find.byType(Scrollable).last,
    );
    expect(find.text('ORDER ABC234'), findsOneWidget);
    expect(find.textContaining('2 × Latte'), findsOneWidget);
    expect(find.textContaining('EVIL ABC234'), findsOneWidget);
    expect(find.textContaining('staff@evils.space'), findsOneWidget);
    expect(find.textContaining('Test customer'), findsOneWidget);
    expect(find.text('QR'), findsWidgets);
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
  Future<IncomeReport> incomeReport({required String date, int days = 7}) async =>
      IncomeReport.fromJson({
        'date': date,
        'days': days,
        'total': 60000,
        'transaction_count': 1,
        'cash': 0,
        'qr': 60000,
        'unknown': 0,
        'transactions_truncated': false,
        'free_drink_count': 1,
        'free_drink_value_vnd': 45000,
        'period_free_drink_count': 3,
        'period_free_drink_value_vnd': 135000,
        'free_drinks': [
          {
            'item_name': 'Americano',
            'selection_summary': 'Large',
            'quantity': 1,
            'menu_value_vnd': 45000,
            'recorded_by': 'barista@evils.space',
            'occurred_at': 1797250000,
          },
        ],
        'transactions': [
          {
            'id': 7,
            'transaction_type': 'menu_order',
            'title': '2 × Latte',
            'category': 'menu',
            'amount_vnd': 60000,
            'occurred_at': DateTime.now().millisecondsSinceEpoch ~/ 1000,
            'payment_method': 'qr',
            'employee_email': 'staff@evils.space',
            'payment_reference': 'EVIL ABC234',
            'order_code': 'ABC234',
            'customer_name': 'Test customer',
            'promo_discount_vnd': 0,
            'items': [
              {
                'item_name': 'Latte',
                'quantity': 2,
                'unit_price_vnd': 30000,
                'line_total_vnd': 60000,
                'selection_summary': 'Large',
              },
            ],
          },
        ],
        'trend': [
          for (var index = 0; index < days; index++)
            {
              'date': '2026-12-${(8 + index).toString().padLeft(2, '0')}',
              'revenue': index == days - 1 ? 60000 : 0,
              'transaction_count': index == days - 1 ? 1 : 0,
              'cash': 0,
              'qr': index == days - 1 ? 60000 : 0,
            },
        ],
      });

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
