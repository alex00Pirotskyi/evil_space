import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:evil_space/admin_api.dart';
import 'package:evil_space/admin_screen.dart';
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

  testWidgets('admin sign-in accepts a username', (tester) async {
    final api = AdminLoginApi();
    await tester.pumpWidget(
      MaterialApp(
        home: AdminPortal(
          api: api,
          previewEnabled: false,
          onExit: () {},
          initialLanguageCode: 'en',
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('EMAIL OR LOGIN'), findsOneWidget);
    final fields = find.byType(TextField);
    await tester.enterText(fields.first, 'barista01');
    await tester.enterText(fields.last, 'temporary-pass');
    await tester.tap(find.text('SIGN IN'));
    await tester.pumpAndSettle();

    expect(api.loginIdentifier, 'barista01');
    expect(api.loginPassword, 'temporary-pass');
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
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
  testWidgets('preset admins must set a new password before entering the dashboard', (
    tester,
  ) async {
    final api = PresetPasswordApi();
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

    expect(find.text('SET YOUR PASSWORD'), findsOneWidget);
    expect(find.text('SIGN IN'), findsNothing);
    final fields = find.byType(TextField);
    expect(fields, findsNWidgets(2));
    await tester.enterText(fields.at(0), '7');
    await tester.enterText(fields.at(1), '7');
    await tester.ensureVisible(find.text('SAVE AND CONTINUE'));
    await tester.tap(find.text('SAVE AND CONTINUE'));
    await tester.pumpAndSettle();

    expect(api.changedPassword, '7');
    expect(find.text('SET YOUR PASSWORD'), findsNothing);
    expect(find.byType(AdminScreen), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('owner can create a preset admin and copy the one-time credentials', (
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

    await tester.tap(find.byTooltip('Администраторы'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('CREATE PRESET ACCOUNT'));
    await tester.pumpAndSettle();

    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'barista01');
    await tester.tap(find.byTooltip('GENERATE'));
    await tester.pump();
    final generatedPassword = tester.widget<TextField>(fields.at(1)).controller!.text;
    expect(generatedPassword.length, 20);
    await tester.enterText(fields.at(1), 'MyTemp!2026');
    await tester.enterText(fields.at(2), 'super-secret');
    await tester.tap(find.text('CREATE'));
    await tester.pumpAndSettle();

    expect(api.createdIdentifier, 'barista01');
    expect(api.createdTemporaryPassword, 'MyTemp!2026');
    expect(api.createdSuperPassword, 'super-secret');
    expect(find.text('MyTemp!2026'), findsOneWidget);
    expect(find.text('barista01'), findsWidgets);
    await tester.tap(find.text('DONE'));
    await tester.pumpAndSettle();
    expect(find.text('barista01'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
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

class AdminLoginApi extends AdminApi {
  String? loginIdentifier;
  String? loginPassword;

  @override
  Future<AdminSession> session() async => const AdminSession.signedOut();

  @override
  Future<AdminSession> login({
    required String identifier,
    required String password,
  }) async {
    loginIdentifier = identifier;
    loginPassword = password;
    return AdminSession(authenticated: true, email: identifier);
  }
}

class AdminManagementApi extends AdminApi {
  String? deletedEmail;
  String? usedSuperPassword;
  String? createdIdentifier;
  String? createdTemporaryPassword;
  String? createdSuperPassword;

  @override
  Future<CreatePresetAdminResult> createPresetAdmin({
    required String identifier,
    required String superPassword,
    String? temporaryPassword,
  }) async {
    createdIdentifier = identifier;
    createdTemporaryPassword = temporaryPassword;
    createdSuperPassword = superPassword;
    return CreatePresetAdminResult(
      email: identifier,
      temporaryPassword: temporaryPassword ?? 'temporary-123456',
    );
  }

  @override
  Future<AdminSession> session() async => const AdminSession(
    authenticated: true,
    email: 'owner@example.com',
  );

  @override
  Future<OperationsSnapshot> operations() async =>
      OperationsSnapshot.fromJson({});

  @override
  Future<List<AdminAccount>> admins() async => [
    const AdminAccount(
      email: 'staff@example.com',
      status: 'approved',
      createdAt: 1,
    ),
    if (createdIdentifier != null)
      AdminAccount(
        email: createdIdentifier!,
        status: 'approved',
        createdAt: 2,
        mustChangePassword: true,
      ),
  ];

  @override
  Future<DeleteAdminResult> deleteAdmin({
    required String identifier,
    required String superPassword,
  }) async {
    deletedEmail = identifier;
    usedSuperPassword = superPassword;
    return DeleteAdminResult(email: identifier, deletedSelf: false);
  }
}


class PresetPasswordApi extends AdminApi {
  String? changedPassword;

  @override
  Future<AdminSession> session() async => const AdminSession(
    authenticated: true,
    email: 'staff@example.com',
    mustChangePassword: true,
  );

  @override
  Future<AdminSession> changePassword({required String password}) async {
    changedPassword = password;
    return const AdminSession(
      authenticated: true,
      email: 'staff@example.com',
      mustChangePassword: false,
    );
  }

  @override
  Future<OperationsSnapshot> operations() async =>
      OperationsSnapshot.fromJson({});
}
