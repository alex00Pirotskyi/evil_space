import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:evil_space/admin_api.dart';
import 'package:evil_space/admin_portal.dart';

void main() {
  testWidgets('admin portal inherits Russian and can switch to English', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: AdminPortal(
          onExit: () {},
          initialLanguageCode: 'ru',
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Вход'), findsOneWidget);
    expect(find.text('ВОЙТИ'), findsOneWidget);
    expect(find.byType(TextField), findsNWidgets(2));

    final requestAccess = find.text('НОВЫЙ АДМИН? ЗАПРОСИТЬ ДОСТУП');
    expect(requestAccess, findsOneWidget);
    await tester.tap(requestAccess);
    await tester.pump();

    expect(find.text('Новый администратор'), findsOneWidget);
    expect(find.text('ОТПРАВИТЬ ЗАПРОС'), findsOneWidget);

    await tester.tap(find.text('EN'));
    await tester.pump();

    expect(find.text('New administrator'), findsOneWidget);
    expect(find.text('REQUEST ACCESS'), findsOneWidget);
  });

  testWidgets('Vietnamese web language is preserved for Telegram pairing', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: AdminPortal(
          onExit: () {},
          initialLanguageCode: 'vi',
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Sign in'), findsOneWidget);
    expect(find.text('SIGN IN'), findsOneWidget);
  });
  testWidgets('administrator deletion prompts for the super password', (
    tester,
  ) async {
    final api = AdminManagementApi();
    await tester.pumpWidget(
      MaterialApp(
        home: AdminPortal(
          api: api,
          previewEnabled: true,
          onExit: () {},
          initialLanguageCode: 'en',
        ),
      ),
    );
    await tester.pumpAndSettle();

    final adminsButton = find.byTooltip('Администраторы');
    expect(adminsButton, findsOneWidget);
    await tester.tap(adminsButton);
    await tester.pumpAndSettle();

    expect(find.text('staff@example.com'), findsOneWidget);
    await tester.tap(find.byTooltip('DELETE ADMIN'));
    await tester.pumpAndSettle();

    expect(find.text('DELETE ADMIN?'), findsOneWidget);
    expect(find.text('SUPER PASSWORD'), findsOneWidget);
    await tester.enterText(find.byType(TextField).last, 'test-super-password');
    await tester.tap(find.text('DELETE').last);
    await tester.pumpAndSettle();

    expect(api.deletedEmail, 'staff@example.com');
    expect(api.usedSuperPassword, 'test-super-password');
    expect(find.text('staff@example.com'), findsNothing);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });
}

class AdminManagementApi extends AdminApi {
  String? deletedEmail;
  String? usedSuperPassword;

  @override
  Future<AdminSession> session() async => const AdminSession(
    authenticated: true,
    email: 'owner@example.com',
  );

  @override
  Future<OperationsSnapshot> operations() async =>
      OperationsSnapshot.fromJson({});

  @override
  Future<List<AdminAccount>> admins() async => const [
    AdminAccount(
      email: 'staff@example.com',
      status: 'approved',
      createdAt: 1,
    ),
  ];

  @override
  Future<DeleteAdminResult> deleteAdmin({
    required String email,
    required String superPassword,
  }) async {
    deletedEmail = email;
    usedSuperPassword = superPassword;
    return DeleteAdminResult(email: email, deletedSelf: false);
  }
}
