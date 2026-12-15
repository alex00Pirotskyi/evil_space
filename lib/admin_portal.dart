import 'dart:math' show Random;

import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:evil_space/admin_api.dart';
import 'package:evil_space/admin_screen.dart';
import 'package:evil_space/brand_logo.dart';
import 'package:evil_space/brand_surface.dart';

class AdminPortal extends StatefulWidget {
  const AdminPortal({
    super.key,
    required this.onExit,
    required this.initialLanguageCode,
    this.api,
    this.previewEnabled,
  });

  final VoidCallback onExit;
  final String initialLanguageCode;
  final AdminApi? api;
  final bool? previewEnabled;

  @override
  State<AdminPortal> createState() => _AdminPortalState();
}

class _AdminPortalState extends State<AdminPortal> {
  late final AdminApi _api = widget.api ?? AdminApi();
  final _identifierController = TextEditingController();
  final _passwordController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  AdminSession? _session;
  bool _requestAccess = false;
  bool _busy = false;
  bool _passwordVisible = false;
  bool _newPasswordVisible = false;
  bool _confirmPasswordVisible = false;
  late bool _russian;
  late String _telegramLanguageCode;
  String? _message;
  List<AdminAccount> _adminsForDialog = const [];
  bool _adminManagementBusy = false;

  String t(String ru, String en) => _russian ? ru : en;

  @override
  void initState() {
    super.initState();
    _telegramLanguageCode = _normalizeLanguage(widget.initialLanguageCode);
    _russian = _telegramLanguageCode == 'ru';
    _loadSession();
  }

  @override
  void dispose() {
    _identifierController.dispose();
    _passwordController.dispose();
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _loadSession() async {
    try {
      final session = await _api.session();
      if (!mounted) return;
      setState(() => _session = session);
    } catch (_) {
      if (!mounted) return;
      setState(() => _session = const AdminSession.signedOut());
    }
  }

  Future<void> _submit() async {
    if (_busy) return;
    final identifier = _identifierController.text.trim();
    final password = _passwordController.text;

    if (_requestAccess && !identifier.contains('@')) {
      setState(
        () => _message = t(
          'Введите правильный email.',
          'Enter a valid email.',
        ),
      );
      return;
    }
    if (!_requestAccess && identifier.isEmpty) {
      setState(
        () => _message = t(
          'Введите email или логин.',
          'Enter an email or login.',
        ),
      );
      return;
    }
    if (password.isEmpty) {
      setState(
        () => _message = t(
          'Введите пароль.',
          'Enter a password.',
        ),
      );
      return;
    }

    setState(() {
      _busy = true;
      _message = null;
    });

    try {
      if (_requestAccess) {
        await _api.register(email: identifier, password: password);
        if (!mounted) return;
        setState(() {
          _busy = false;
          _message = t(
            'Запрос отправлен владельцу. После подтверждения можно войти.',
            'Request sent to the owner. Sign in after approval.',
          );
          _passwordController.clear();
        });
      } else {
        final session = await _api.login(identifier: identifier, password: password);
        if (!mounted) return;
        setState(() {
          _busy = false;
          _session = session;
          _message = null;
        });
      }
    } on AdminApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _message = error.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _message = t('Нет связи с сервером.', 'Could not reach the server.');
      });
    }
  }

  Future<void> _changeFirstPassword() async {
    if (_busy) return;
    final password = _newPasswordController.text;
    final confirmation = _confirmPasswordController.text;
    if (password.isEmpty) {
      setState(() => _message = t('Пароль не может быть пустым.', 'Password cannot be empty.'));
      return;
    }
    if (password.length > 200) {
      setState(() => _message = t('Максимум 200 символов.', 'Maximum 200 characters.'));
      return;
    }
    if (password != confirmation) {
      setState(() => _message = t('Пароли не совпадают.', 'Passwords do not match.'));
      return;
    }

    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      final session = await _api.changePassword(password: password);
      if (!mounted) return;
      setState(() {
        _session = session;
        _busy = false;
        _newPasswordController.clear();
        _confirmPasswordController.clear();
        _message = null;
      });
    } on AdminApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _message = error.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _message = t('Не удалось сохранить пароль.', 'Could not save the password.');
      });
    }
  }

  Future<void> _logoutAndExit() async {
    try {
      await _api.logout();
    } catch (_) {}
    if (!mounted) return;
    widget.onExit();
  }

  Future<void> _showTelegram() async {
    await showDialog<void>(
      context: context,
      builder: (_) => _TelegramAdminDialog(
        api: _api,
        russian: _russian,
        languageCode: _telegramLanguageCode,
      ),
    );
  }

  Future<String?> _askSuperPassword(AdminAccount admin) {
    return showDialog<String>(
      context: context,
      builder: (_) => _SuperPasswordDialog(
        identifier: admin.email,
        title: t('УДАЛИТЬ АДМИНИСТРАТОРА?', 'DELETE ADMIN?'),
        description: t(
          'Доступ этого администратора будет удалён. Для подтверждения введите суперпароль.',
          'This administrator will lose access. Enter the super password to confirm.',
        ),
        passwordLabel: t('СУПЕРПАРОЛЬ', 'SUPER PASSWORD'),
        cancelLabel: t('ОТМЕНА', 'CANCEL'),
        deleteLabel: t('УДАЛИТЬ', 'DELETE'),
      ),
    );
  }

  Future<void> _createPresetAdmin(
    StateSetter setDialogState,
    BuildContext dialogContext,
  ) async {
    final request = await showDialog<_PresetAdminCreateRequest>(
      context: context,
      builder: (_) => _PresetAdminCreateDialog(
        title: t('НОВЫЙ АДМИНИСТРАТОР', 'CREATE PRESET ACCOUNT'),
        identifierLabel: t('EMAIL / ЛОГИН', 'EMAIL OR LOGIN'),
        temporaryPasswordLabel: t('ВРЕМЕННЫЙ ПАРОЛЬ', 'TEMPORARY PASSWORD'),
        generatePasswordLabel: t('СГЕНЕРИРОВАТЬ', 'GENERATE'),
        automaticPasswordHint: t(
          'Оставьте пустым для автоматической генерации',
          'Leave blank to generate automatically',
        ),
        superPasswordLabel: t('СУПЕРПАРОЛЬ', 'SUPER PASSWORD'),
        cancelLabel: t('ОТМЕНА', 'CANCEL'),
        createLabel: t('СОЗДАТЬ', 'CREATE'),
        description: t(
          'Будет создан отдельный аккаунт. Временный пароль покажется один раз и потребуется сменить при первом входе.',
          'Creates an individual account. The temporary password is shown once and must be changed on first sign-in.',
        ),
      ),
    );
    if (request == null || !dialogContext.mounted) return;

    setDialogState(() => _adminManagementBusy = true);
    try {
      final credentials = await _api.createPresetAdmin(
        identifier: request.identifier,
        superPassword: request.superPassword,
        temporaryPassword: request.temporaryPassword,
      );
      final refreshed = await _api.admins();
      if (!mounted || !dialogContext.mounted) return;
      setDialogState(() {
        _adminsForDialog = refreshed;
        _adminManagementBusy = false;
      });
      await showDialog<void>(
        context: this.context,
        builder: (_) => _PresetAdminCredentialsDialog(
          credentials: credentials,
          title: t('АККАУНТ СОЗДАН', 'ACCOUNT CREATED'),
          description: t(
            'Отправьте эти данные администратору. Временный пароль больше не будет показан.',
            'Send these credentials to the administrator. The temporary password will not be shown again.',
          ),
          copyLabel: t('КОПИРОВАТЬ ДАННЫЕ', 'COPY CREDENTIALS'),
          closeLabel: t('ГОТОВО', 'DONE'),
          onCopy: () async {
            await Clipboard.setData(ClipboardData(
              text: 'Evil Space Admin\nLogin: ${credentials.email}\nTemporary password: ${credentials.temporaryPassword}\nSign in: https://evils.space/admin',
            ));
            if (mounted) {
              ScaffoldMessenger.of(this.context).showSnackBar(
                SnackBar(content: Text(t('Данные скопированы.', 'Credentials copied.'))),
              );
            }
          },
        ),
      );
    } on AdminApiException catch (error) {
      if (dialogContext.mounted) setDialogState(() => _adminManagementBusy = false);
      if (mounted) {
        ScaffoldMessenger.of(this.context).showSnackBar(
          SnackBar(content: Text(error.message)),
        );
      }
    } catch (_) {
      if (dialogContext.mounted) setDialogState(() => _adminManagementBusy = false);
      if (mounted) {
        ScaffoldMessenger.of(this.context).showSnackBar(
          SnackBar(content: Text(t('Не удалось создать аккаунт.', 'Could not create admin account.'))),
        );
      }
    }
  }

  Future<void> _showAdmins() async {
    try {
      _adminsForDialog = await _api.admins();
      if (!mounted) return;
      var deleting = false;
      _adminManagementBusy = false;

      Future<void> deleteAdmin(
        AdminAccount admin,
        StateSetter setDialogState,
        BuildContext dialogContext,
      ) async {
        final superPassword = await _askSuperPassword(admin);
        if (superPassword == null || !dialogContext.mounted) return;

        setDialogState(() => deleting = true);
        try {
          final result = await _api.deleteAdmin(
            identifier: admin.email,
            superPassword: superPassword,
          );
          if (!mounted || !dialogContext.mounted) return;
          if (result.deletedSelf) {
            Navigator.of(dialogContext).pop();
            await _logoutAndExit();
            return;
          }
          setDialogState(() {
            _adminsForDialog = _adminsForDialog
                .where((entry) => entry.email.toLowerCase() != admin.email.toLowerCase())
                .toList(growable: false);
            deleting = false;
          });
          ScaffoldMessenger.of(this.context).showSnackBar(
            SnackBar(content: Text(t('Администратор удалён.', 'Administrator deleted.'))),
          );
        } on AdminApiException catch (error) {
          if (dialogContext.mounted) setDialogState(() => deleting = false);
          if (mounted) {
            ScaffoldMessenger.of(this.context).showSnackBar(
              SnackBar(content: Text(error.message)),
            );
          }
        } catch (_) {
          if (dialogContext.mounted) setDialogState(() => deleting = false);
          if (mounted) {
            ScaffoldMessenger.of(this.context).showSnackBar(
              SnackBar(content: Text(t('Не удалось удалить администратора.', 'Could not delete administrator.'))),
            );
          }
        }
      }

      await showDialog<void>(
        context: context,
        builder: (dialogContext) => StatefulBuilder(
          builder: (context, setDialogState) => AlertDialog(
            backgroundColor: BrandPalette.paper,
            shape: const RoundedRectangleBorder(),
            title: Text(
              t('Администраторы', 'Administrators'),
              style: _serif(28),
            ),
            content: SizedBox(
              width: 500,
              height: MediaQuery.of(context).size.height * 0.58,
              child: _adminsForDialog.isEmpty
                  ? Center(
                      child: Text(
                        t('Список пуст.', 'No administrators.'),
                        style: _serif(17),
                      ),
                    )
                  : ListView.separated(
                      itemCount: _adminsForDialog.length,
                      separatorBuilder: (_, _) => const Divider(
                        height: 1,
                        color: BrandPalette.rule,
                      ),
                      itemBuilder: (context, index) {
                        final admin = _adminsForDialog[index];
                        return Padding(
                          padding: const EdgeInsets.symmetric(vertical: 7),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(admin.email, style: _mono(9.5)),
                                    const SizedBox(height: 4),
                                    Text(
                                      admin.mustChangePassword
                                          ? t('ТРЕБУЕТСЯ СМЕНА ПАРОЛЯ', 'MUST CHANGE PASSWORD')
                                          : admin.status == 'approved'
                                              ? t('АКТИВЕН', 'ACTIVE')
                                              : admin.status.toUpperCase(),
                                      style: _mono(8.5, color: BrandPalette.inkMuted),
                                    ),
                                  ],
                                ),
                              ),
                              IconButton(
                                tooltip: t('УДАЛИТЬ АДМИНИСТРАТОРА', 'DELETE ADMIN'),
                                onPressed: deleting || _adminManagementBusy
                                    ? null
                                    : () => deleteAdmin(admin, setDialogState, dialogContext),
                                icon: const Icon(Icons.delete_outline, color: Color(0xFF9B3434)),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
            ),
            actions: [
              TextButton(
                onPressed: deleting || _adminManagementBusy
                    ? null
                    : () => _createPresetAdmin(setDialogState, dialogContext),
                child: Text(t('СОЗДАТЬ АККАУНТ', 'CREATE PRESET ACCOUNT'), style: _mono(9)),
              ),
              TextButton(
                onPressed: deleting || _adminManagementBusy ? null : () => Navigator.of(dialogContext).pop(),
                child: Text(t('ЗАКРЫТЬ', 'CLOSE'), style: _mono(10)),
              ),
            ],
          ),
        ),
      );
    } on AdminApiException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(error.message)),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = _session;
    if (session == null) {
      return const Scaffold(
        backgroundColor: BrandPalette.paper,
        body: BrandPaper(
          child: Center(
            child: CircularProgressIndicator(color: BrandPalette.ink),
          ),
        ),
      );
    }

    if (session.authenticated && session.mustChangePassword) {
      return _forcePasswordChange();
    }

    if (session.authenticated) {
      if (!(widget.previewEnabled ?? AdminBuildConfig.previewEnabled)) {
        return _disabled();
      }
      return Stack(
        children: [
          Positioned.fill(
            child: AdminScreen(
              api: _api,
              onExit: _logoutAndExit,
              onManageAdmins: _showAdmins,
            ),
          ),
          Positioned(
            right: 14,
            bottom: 14,
            child: SafeArea(
              child: Tooltip(
                message: t('Telegram администратора', 'Admin Telegram'),
                child: FloatingActionButton.small(
                  heroTag: 'admin-telegram',
                  onPressed: _showTelegram,
                  backgroundColor: BrandPalette.ink,
                  foregroundColor: BrandPalette.paperLift,
                  shape: const RoundedRectangleBorder(),
                  child: const Text('TG'),
                ),
              ),
            ),
          ),
        ],
      );
    }

    return _login();
  }

  Widget _forcePasswordChange() {
    return Scaffold(
      backgroundColor: BrandPalette.paper,
      body: BrandPaper(
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const EvilCoworkingLogo(width: 210),
                    const SizedBox(height: 30),
                    const Divider(color: BrandPalette.ink),
                    const SizedBox(height: 18),
                    Text(
                      t('СОЗДАЙТЕ СВОЙ ПАРОЛЬ', 'SET YOUR PASSWORD'),
                      style: _serif(34),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      t(
                        'Это первый вход в аккаунт. Придумайте свой пароль, чтобы продолжить.',
                        'This is your first sign-in. Set your own password to continue.',
                      ),
                      style: _serif(17, color: BrandPalette.inkMuted, height: 1.35),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      t(
                        'Любой непустой пароль до 200 символов. Требований к сложности нет.',
                        'Any non-empty password up to 200 characters. No complexity rules.',
                      ),
                      style: _mono(8.5, color: BrandPalette.inkMuted),
                    ),
                    const SizedBox(height: 24),
                    TextField(
                      controller: _newPasswordController,
                      obscureText: !_newPasswordVisible,
                      enableSuggestions: false,
                      autocorrect: false,
                      enabled: !_busy,
                      decoration: _input(t('НОВЫЙ ПАРОЛЬ', 'NEW PASSWORD')).copyWith(
                        suffixIcon: IconButton(
                          onPressed: _busy ? null : () => setState(() => _newPasswordVisible = !_newPasswordVisible),
                          icon: Icon(_newPasswordVisible ? Icons.visibility_off_outlined : Icons.visibility_outlined),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _confirmPasswordController,
                      obscureText: !_confirmPasswordVisible,
                      enableSuggestions: false,
                      autocorrect: false,
                      enabled: !_busy,
                      onSubmitted: (_) => _changeFirstPassword(),
                      decoration: _input(t('ПОВТОРИТЕ ПАРОЛЬ', 'CONFIRM PASSWORD')).copyWith(
                        suffixIcon: IconButton(
                          onPressed: _busy ? null : () => setState(() => _confirmPasswordVisible = !_confirmPasswordVisible),
                          icon: Icon(_confirmPasswordVisible ? Icons.visibility_off_outlined : Icons.visibility_outlined),
                        ),
                      ),
                    ),
                    if (_message != null) ...[
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(13),
                        decoration: BoxDecoration(border: Border.all(color: BrandPalette.ink)),
                        child: Text(_message!, style: _mono(10.5, height: 1.35)),
                      ),
                    ],
                    const SizedBox(height: 18),
                    FilledButton(
                      onPressed: _busy ? null : _changeFirstPassword,
                      style: FilledButton.styleFrom(
                        backgroundColor: BrandPalette.ink,
                        foregroundColor: BrandPalette.paperLift,
                        minimumSize: const Size.fromHeight(56),
                        shape: const RoundedRectangleBorder(),
                      ),
                      child: Text(
                        _busy ? '…' : t('СОХРАНИТЬ И ПРОДОЛЖИТЬ', 'SAVE AND CONTINUE'),
                        style: _mono(10, color: BrandPalette.paperLift),
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: _busy ? null : _logoutAndExit,
                      child: Text(t('ВЫЙТИ', 'SIGN OUT'), style: _mono(9)),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _disabled() {
    return Scaffold(
      backgroundColor: BrandPalette.paper,
      body: BrandPaper(
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const EvilCoworkingLogo(width: 210),
                    const SizedBox(height: 28),
                    Text(
                      t(
                        'Админ-панель выключена в этой сборке.',
                        'Admin is disabled in this build.',
                      ),
                      style: _serif(28),
                    ),
                    const SizedBox(height: 18),
                    OutlinedButton(
                      onPressed: _logoutAndExit,
                      style: _outlineButton(),
                      child: Text(t('ВЫЙТИ', 'EXIT'), style: _mono(10)),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _login() {
    return Scaffold(
      backgroundColor: BrandPalette.paper,
      body: BrandPaper(
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: AutofillGroup(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          const EvilCoworkingLogo(width: 210),
                          const Spacer(),
                          _languageButton(
                            'RU',
                            _russian,
                            () => setState(() {
                              _russian = true;
                              _telegramLanguageCode = 'ru';
                            }),
                          ),
                          _languageButton(
                            'EN',
                            !_russian,
                            () => setState(() {
                              _russian = false;
                              _telegramLanguageCode = 'en';
                            }),
                          ),
                        ],
                      ),
                      const SizedBox(height: 30),
                      const Divider(color: BrandPalette.ink),
                      const SizedBox(height: 18),
                      Text(
                        _requestAccess
                            ? t('Новый администратор', 'New administrator')
                            : t('Вход', 'Sign in'),
                        style: _serif(36),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        _requestAccess
                            ? t(
                                'Создайте пароль. Владелец получит письмо для подтверждения.',
                                'Create a password. The owner will receive an approval email.',
                              )
                            : t(
                                'Только для подтверждённых администраторов.',
                                'Approved administrators only.',
                              ),
                        style: _serif(
                          17,
                          color: BrandPalette.inkMuted,
                          height: 1.35,
                        ),
                      ),
                      const SizedBox(height: 26),
                      TextField(
                        controller: _identifierController,
                        autofillHints: _requestAccess
                            ? const [AutofillHints.email]
                            : const [AutofillHints.username],
                        keyboardType: _requestAccess
                            ? TextInputType.emailAddress
                            : TextInputType.text,
                        autocorrect: false,
                        textInputAction: TextInputAction.next,
                        enabled: !_busy,
                        decoration: _input(
                          _requestAccess
                              ? 'EMAIL'
                              : t('EMAIL / ЛОГИН', 'EMAIL OR LOGIN'),
                        ),
                      ),
                      const SizedBox(height: 12),
                      TextField(
                        controller: _passwordController,
                        autofillHints: _requestAccess
                            ? const [AutofillHints.newPassword]
                            : const [AutofillHints.password],
                        obscureText: !_passwordVisible,
                        enableSuggestions: false,
                        autocorrect: false,
                        textInputAction: TextInputAction.done,
                        enabled: !_busy,
                        onSubmitted: (_) => _submit(),
                        decoration: _input(
                          t('ПАРОЛЬ', 'PASSWORD'),
                        ).copyWith(
                          suffixIcon: IconButton(
                            onPressed: _busy
                                ? null
                                : () => setState(
                                    () => _passwordVisible = !_passwordVisible,
                                  ),
                            icon: Icon(
                              _passwordVisible
                                  ? Icons.visibility_off_outlined
                                  : Icons.visibility_outlined,
                              color: BrandPalette.ink,
                            ),
                          ),
                        ),
                      ),
                      if (_message != null) ...[
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(13),
                          decoration: BoxDecoration(
                            border: Border.all(color: BrandPalette.ink),
                          ),
                          child: Text(
                            _message!,
                            style: _mono(10.5, height: 1.35),
                          ),
                        ),
                      ],
                      const SizedBox(height: 18),
                      FilledButton(
                        onPressed: _busy ? null : _submit,
                        style: FilledButton.styleFrom(
                          backgroundColor: BrandPalette.ink,
                          foregroundColor: BrandPalette.paperLift,
                          minimumSize: const Size.fromHeight(56),
                          shape: const RoundedRectangleBorder(),
                        ),
                        child: Text(
                          _busy
                              ? '…'
                              : _requestAccess
                              ? t(
                                  'ОТПРАВИТЬ ЗАПРОС',
                                  'REQUEST ACCESS',
                                )
                              : t('ВОЙТИ', 'SIGN IN'),
                          style: _mono(11, color: BrandPalette.paperLift),
                        ),
                      ),
                      const SizedBox(height: 8),
                      TextButton(
                        onPressed: _busy
                            ? null
                            : () => setState(() {
                                _requestAccess = !_requestAccess;
                                _message = null;
                                _passwordController.clear();
                              }),
                        child: Text(
                          _requestAccess
                              ? t(
                                  'УЖЕ ЕСТЬ ДОСТУП? ВОЙТИ',
                                  'ALREADY APPROVED? SIGN IN',
                                )
                              : t(
                                  'НОВЫЙ АДМИН? ЗАПРОСИТЬ ДОСТУП',
                                  'NEW ADMIN? REQUEST ACCESS',
                                ),
                          style: _mono(9.5),
                        ),
                      ),
                      const SizedBox(height: 6),
                      OutlinedButton(
                        onPressed: widget.onExit,
                        style: _outlineButton(),
                        child: Text(
                          t('НА САЙТ', 'BACK TO SITE'),
                          style: _mono(10),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _languageButton(
    String label,
    bool selected,
    VoidCallback onPressed,
  ) {
    return TextButton(
      onPressed: onPressed,
      style: TextButton.styleFrom(
        foregroundColor: selected
            ? BrandPalette.paperLift
            : BrandPalette.ink,
        backgroundColor: selected ? BrandPalette.ink : Colors.transparent,
        minimumSize: const Size(42, 40),
        padding: EdgeInsets.zero,
        shape: const RoundedRectangleBorder(),
      ),
      child: Text(
        label,
        style: _mono(
          9.5,
          color: selected ? BrandPalette.paperLift : BrandPalette.ink,
        ),
      ),
    );
  }
}

class _TelegramAdminDialog extends StatefulWidget {
  const _TelegramAdminDialog({
    required this.api,
    required this.russian,
    required this.languageCode,
  });

  final AdminApi api;
  final bool russian;
  final String languageCode;

  @override
  State<_TelegramAdminDialog> createState() => _TelegramAdminDialogState();
}

class _TelegramAdminDialogState extends State<_TelegramAdminDialog> {
  AdminTelegramStatus? _status;
  AdminTelegramLink? _link;
  bool _busy = true;
  String? _error;

  String t(String ru, String en) => widget.russian ? ru : en;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  Future<void> _refresh() async {
    if (mounted) {
      setState(() {
        _busy = true;
        _error = null;
        _link = null;
      });
    }
    try {
      final status = await widget.api.telegramStatus();
      AdminTelegramLink? link;
      if (!status.linked) {
        link = await widget.api.createTelegramLink(widget.languageCode);
        if (!link.valid) {
          throw const AdminApiException('Could not create Telegram link.');
        }
      }
      if (!mounted) return;
      setState(() {
        _status = status;
        _link = link;
        _busy = false;
      });
    } on AdminApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = error.message;
      });
    }
  }

  Future<void> _connect() async {
    final link = _link;
    if (link == null || !link.valid) {
      setState(
        () => _error = t(
          'Ссылка Telegram не готова. Нажмите ОБНОВИТЬ.',
          'Telegram link is not ready. Press REFRESH.',
        ),
      );
      return;
    }

    final now = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    if (link.expiresAt <= now) {
      setState(
        () => _error = t(
          'Ссылка Telegram истекла. Нажмите ОБНОВИТЬ.',
          'Telegram link expired. Press REFRESH.',
        ),
      );
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      final opened = await launchUrl(
        Uri.parse(link.url),
        mode: LaunchMode.platformDefault,
        webOnlyWindowName:
            defaultTargetPlatform == TargetPlatform.iOS ? '_self' : '_blank',
      );
      if (!opened) {
        throw const AdminApiException('Could not open Telegram.');
      }
      if (!mounted) return;
      setState(() => _busy = false);
    } on AdminApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = error.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = t(
          'Не удалось открыть Telegram.',
          'Could not open Telegram.',
        );
      });
    }
  }

  Future<void> _disconnect() async {
    setState(() => _busy = true);
    try {
      await widget.api.disconnectTelegram();
      await _refresh();
    } on AdminApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = error.message;
      });
    }
  }

  Future<void> _toggle({bool? bookings, bool? purchases}) async {
    final status = _status;
    if (status == null || !status.linked) return;
    setState(() => _busy = true);
    try {
      final next = await widget.api.updateTelegramPreferences(
        bookingNotifications: bookings ?? status.bookingNotifications,
        purchaseNotifications: purchases ?? status.purchaseNotifications,
      );
      if (!mounted) return;
      setState(() {
        _status = next;
        _busy = false;
      });
    } on AdminApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = error.message;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = _status;
    return AlertDialog(
      backgroundColor: BrandPalette.paper,
      shape: const RoundedRectangleBorder(),
      title: Text('TELEGRAM ADMIN', style: _serif(28)),
      content: SizedBox(
        width: 480,
        child: _busy && status == null
            ? const Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: CircularProgressIndicator(color: BrandPalette.ink),
                ),
              )
            : Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_error != null) ...[
                    Text(_error!, style: _mono(10.5)),
                    const SizedBox(height: 16),
                  ],
                  if (status?.linked == true) ...[
                    Text(
                      status!.username.isEmpty
                          ? t('ПОДКЛЮЧЕНО', 'CONNECTED')
                          : '${t('ПОДКЛЮЧЕНО', 'CONNECTED')} · ${status.username}',
                      style: _mono(11),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      t(
                        'Бот может принимать/отклонять брони и выполнять ежедневные операции. Язык можно изменить прямо в боте.',
                        'The bot can accept/decline bookings and run daily operations. Language can be changed inside the bot.',
                      ),
                      style: _serif(
                        16,
                        color: BrandPalette.inkMuted,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 18),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(t('БРОНИ', 'BOOKINGS'), style: _mono(10)),
                      value: status.bookingNotifications,
                      onChanged: _busy
                          ? null
                          : (value) => _toggle(bookings: value),
                    ),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        t('ПОКУПКИ', 'PURCHASES'),
                        style: _mono(10),
                      ),
                      value: status.purchaseNotifications,
                      onChanged: _busy
                          ? null
                          : (value) => _toggle(purchases: value),
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton(
                      onPressed: _busy ? null : _disconnect,
                      style: _outlineButton(),
                      child: Text(
                        t(
                          'ОТКЛЮЧИТЬ TELEGRAM',
                          'DISCONNECT TELEGRAM',
                        ),
                        style: _mono(9.5),
                      ),
                    ),
                  ] else ...[
                    Text(
                      t(
                        'Подключите свой Telegram один раз. Бот сразу возьмёт язык, выбранный на сайте, а потом язык можно переключить внутри Telegram.',
                        'Connect your Telegram once. The bot starts in the language selected on the website, and you can switch it later inside Telegram.',
                      ),
                      style: _serif(
                        17,
                        color: BrandPalette.inkMuted,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 20),
                    FilledButton(
                      onPressed: _busy || _link == null ? null : _connect,
                      style: FilledButton.styleFrom(
                        backgroundColor: BrandPalette.ink,
                        foregroundColor: BrandPalette.paperLift,
                        minimumSize: const Size.fromHeight(52),
                        shape: const RoundedRectangleBorder(),
                      ),
                      child: Text(
                        t('ПОДКЛЮЧИТЬ TELEGRAM', 'CONNECT TELEGRAM'),
                        style: _mono(10, color: BrandPalette.paperLift),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      t(
                        'После START вернитесь сюда и нажмите ОБНОВИТЬ.',
                        'After pressing START, return here and press REFRESH.',
                      ),
                      style: _mono(9, color: BrandPalette.inkMuted),
                    ),
                  ],
                ],
              ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : _refresh,
          child: Text(t('ОБНОВИТЬ', 'REFRESH'), style: _mono(9.5)),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(t('ЗАКРЫТЬ', 'CLOSE'), style: _mono(9.5)),
        ),
      ],
    );
  }
}


class _PresetAdminCreateRequest {
  const _PresetAdminCreateRequest({
    required this.identifier,
    this.temporaryPassword,
    required this.superPassword,
  });

  final String identifier;
  final String? temporaryPassword;
  final String superPassword;
}

class _PresetAdminCreateDialog extends StatefulWidget {
  const _PresetAdminCreateDialog({
    required this.title,
    required this.identifierLabel,
    required this.temporaryPasswordLabel,
    required this.generatePasswordLabel,
    required this.automaticPasswordHint,
    required this.superPasswordLabel,
    required this.cancelLabel,
    required this.createLabel,
    required this.description,
  });

  final String title;
  final String identifierLabel;
  final String temporaryPasswordLabel;
  final String generatePasswordLabel;
  final String automaticPasswordHint;
  final String superPasswordLabel;
  final String cancelLabel;
  final String createLabel;
  final String description;

  @override
  State<_PresetAdminCreateDialog> createState() => _PresetAdminCreateDialogState();
}

class _PresetAdminCreateDialogState extends State<_PresetAdminCreateDialog> {
  final _identifier = TextEditingController();
  final _temporaryPassword = TextEditingController();
  final _superPassword = TextEditingController();
  bool _temporaryPasswordVisible = false;
  bool _superPasswordVisible = false;

  @override
  void dispose() {
    _identifier.dispose();
    _temporaryPassword.dispose();
    _superPassword.dispose();
    super.dispose();
  }

  void _generateTemporaryPassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%_-';
    final random = Random.secure();
    _temporaryPassword.text = List.generate(
      20,
      (_) => alphabet[random.nextInt(alphabet.length)],
    ).join();
  }

  void _submit() {
    final identifier = _identifier.text.trim();
    final temporaryPassword = _temporaryPassword.text;
    final password = _superPassword.text;
    if (identifier.isEmpty || password.isEmpty) return;
    Navigator.of(context).pop(
      _PresetAdminCreateRequest(
        identifier: identifier,
        temporaryPassword: temporaryPassword.isEmpty ? null : temporaryPassword,
        superPassword: password,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: BrandPalette.paper,
      shape: const RoundedRectangleBorder(),
      title: Text(widget.title, style: _serif(24)),
      content: SizedBox(
        width: 430,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(widget.description, style: _serif(15, color: BrandPalette.inkMuted, height: 1.3)),
            const SizedBox(height: 18),
            TextField(
              controller: _identifier,
              autofocus: true,
              keyboardType: TextInputType.text,
              autocorrect: false,
              textInputAction: TextInputAction.next,
              decoration: _input(widget.identifierLabel),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _temporaryPassword,
              obscureText: !_temporaryPasswordVisible,
              inputFormatters: [LengthLimitingTextInputFormatter(200)],
              textInputAction: TextInputAction.next,
              decoration: _input(widget.temporaryPasswordLabel).copyWith(
                hintText: widget.automaticPasswordHint,
                suffixIcon: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      tooltip: widget.generatePasswordLabel,
                      onPressed: _generateTemporaryPassword,
                      icon: const Icon(Icons.auto_awesome_outlined),
                    ),
                    IconButton(
                      tooltip: _temporaryPasswordVisible ? 'HIDE' : 'SHOW',
                      onPressed: () => setState(
                        () => _temporaryPasswordVisible = !_temporaryPasswordVisible,
                      ),
                      icon: Icon(
                        _temporaryPasswordVisible
                            ? Icons.visibility_off_outlined
                            : Icons.visibility_outlined,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _superPassword,
              obscureText: !_superPasswordVisible,
              onSubmitted: (_) => _submit(),
              decoration: _input(widget.superPasswordLabel).copyWith(
                suffixIcon: IconButton(
                  onPressed: () => setState(
                    () => _superPasswordVisible = !_superPasswordVisible,
                  ),
                  icon: Icon(
                    _superPasswordVisible
                        ? Icons.visibility_off_outlined
                        : Icons.visibility_outlined,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(widget.cancelLabel, style: _mono(9.5)),
        ),
        FilledButton(
          onPressed: _submit,
          style: FilledButton.styleFrom(
            backgroundColor: BrandPalette.ink,
            foregroundColor: BrandPalette.paperLift,
            shape: const RoundedRectangleBorder(),
          ),
          child: Text(widget.createLabel, style: _mono(9.5, color: BrandPalette.paperLift)),
        ),
      ],
    );
  }
}

class _PresetAdminCredentialsDialog extends StatelessWidget {
  const _PresetAdminCredentialsDialog({
    required this.credentials,
    required this.title,
    required this.description,
    required this.copyLabel,
    required this.closeLabel,
    required this.onCopy,
  });

  final CreatePresetAdminResult credentials;
  final String title;
  final String description;
  final String copyLabel;
  final String closeLabel;
  final Future<void> Function() onCopy;

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: BrandPalette.paper,
      shape: const RoundedRectangleBorder(),
      title: Text(title, style: _serif(25)),
      content: SizedBox(
        width: 440,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(description, style: _serif(15, color: BrandPalette.inkMuted, height: 1.3)),
            const SizedBox(height: 18),
            Text('LOGIN / EMAIL', style: _mono(8.5, color: BrandPalette.inkMuted)),
            const SizedBox(height: 4),
            SelectableText(credentials.email, style: _mono(12)),
            const SizedBox(height: 16),
            Text('TEMPORARY PASSWORD', style: _mono(8.5, color: BrandPalette.inkMuted)),
            const SizedBox(height: 4),
            SelectableText(credentials.temporaryPassword, style: _mono(17)),
            const SizedBox(height: 14),
            Text('https://evils.space/admin', style: _mono(9, color: BrandPalette.inkMuted)),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(closeLabel, style: _mono(9.5)),
        ),
        FilledButton.icon(
          onPressed: onCopy,
          icon: const Icon(Icons.copy, size: 15),
          label: Text(copyLabel, style: _mono(9.5, color: BrandPalette.paperLift)),
          style: FilledButton.styleFrom(
            backgroundColor: BrandPalette.ink,
            foregroundColor: BrandPalette.paperLift,
            shape: const RoundedRectangleBorder(),
          ),
        ),
      ],
    );
  }
}

class _SuperPasswordDialog extends StatefulWidget {
  const _SuperPasswordDialog({
    required this.identifier,
    required this.title,
    required this.description,
    required this.passwordLabel,
    required this.cancelLabel,
    required this.deleteLabel,
  });

  final String identifier;
  final String title;
  final String description;
  final String passwordLabel;
  final String cancelLabel;
  final String deleteLabel;

  @override
  State<_SuperPasswordDialog> createState() => _SuperPasswordDialogState();
}

class _SuperPasswordDialogState extends State<_SuperPasswordDialog> {
  final _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: BrandPalette.paper,
      shape: const RoundedRectangleBorder(),
      title: Text(widget.title, style: _serif(23)),
      content: SizedBox(
        width: 420,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(widget.identifier, style: _mono(10)),
            const SizedBox(height: 10),
            Text(
              widget.description,
              style: _serif(16, color: BrandPalette.inkMuted, height: 1.3),
            ),
            const SizedBox(height: 18),
            TextField(
              controller: _controller,
              autofocus: true,
              obscureText: true,
              onSubmitted: (value) => Navigator.of(context).pop(value),
              decoration: InputDecoration(
                labelText: widget.passwordLabel,
                labelStyle: _mono(9),
                border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
                enabledBorder: const OutlineInputBorder(
                  borderSide: BorderSide(color: BrandPalette.ink),
                  borderRadius: BorderRadius.zero,
                ),
                focusedBorder: const OutlineInputBorder(
                  borderSide: BorderSide(color: BrandPalette.ink, width: 2),
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(widget.cancelLabel, style: _mono(9.5)),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(_controller.text),
          style: FilledButton.styleFrom(
            backgroundColor: BrandPalette.ink,
            foregroundColor: BrandPalette.paperLift,
            shape: const RoundedRectangleBorder(),
          ),
          child: Text(widget.deleteLabel, style: _mono(9.5, color: BrandPalette.paperLift)),
        ),
      ],
    );
  }
}

String _normalizeLanguage(String value) {
  final code = value.toLowerCase();
  return code == 'ru' || code == 'vi' ? code : 'en';
}

InputDecoration _input(String label) {
  return InputDecoration(
    labelText: label,
    labelStyle: _mono(10),
    filled: true,
    fillColor: BrandPalette.paperLift,
    border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
    enabledBorder: const OutlineInputBorder(
      borderSide: BorderSide(color: BrandPalette.ink),
      borderRadius: BorderRadius.zero,
    ),
    focusedBorder: const OutlineInputBorder(
      borderSide: BorderSide(color: BrandPalette.ink, width: 2),
      borderRadius: BorderRadius.zero,
    ),
  );
}

ButtonStyle _outlineButton() {
  return OutlinedButton.styleFrom(
    foregroundColor: BrandPalette.ink,
    minimumSize: const Size.fromHeight(50),
    side: const BorderSide(color: BrandPalette.ink),
    shape: const RoundedRectangleBorder(),
  );
}

TextStyle _serif(
  double size, {
  Color color = BrandPalette.ink,
  double height = 1.08,
}) {
  return TextStyle(
    color: color,
    fontFamily: 'Georgia',
    fontFamilyFallback: const ['Times New Roman', 'serif'],
    fontSize: size,
    height: height,
  );
}

TextStyle _mono(
  double size, {
  Color color = BrandPalette.ink,
  double spacing = 0.35,
  double height = 1.2,
}) {
  return TextStyle(
    color: color,
    fontFamily: 'Courier New',
    fontFamilyFallback: const ['monospace'],
    fontSize: size,
    fontWeight: FontWeight.w700,
    letterSpacing: spacing,
    height: height,
  );
}
