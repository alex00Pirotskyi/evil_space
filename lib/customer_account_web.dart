// ignore_for_file: depend_on_referenced_packages

import 'dart:async';
import 'dart:convert';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'browser_info_web.dart';
import 'customer_account_models.dart';

@JS('evilGoogleSignIn')
external JSPromise<JSString> _evilGoogleSignIn(JSString clientId);

@JS('evilGoogleDisableAutoSelect')
external void _evilGoogleDisableAutoSelect();

class CustomerAccountApi {
  static bool _reported = false;

  Future<WifiDetails> wifi() async =>
      WifiDetails.fromJson(await _request('GET', '/api/public/account/wifi'));

  Future<CustomerAccountSnapshot> snapshot() async {
    final data = await _request('GET', '/api/public/account');
    if (data['authenticated'] == true && !_reported) {
      _reported = true;
      final device = browserInfo();
      if (device != null) {
        unawaited(
          _request(
            'POST',
            '/api/public/account/device',
            body: {'device': device},
          ).then<void>((_) {}, onError: (Object _) {}),
        );
      }
    }
    return CustomerAccountSnapshot.fromJson(data);
  }

  Future<PhoneChallenge> startPhone(String name, String phone) async {
    final data = await _request(
      'POST',
      '/api/public/account/phone/start',
      body: {'name': name, 'phone': phone, 'device': browserInfo()},
    );
    return PhoneChallenge.fromJson(data);
  }

  Future<CustomerAccountSnapshot> verifyPhone(
    String challenge,
    String code,
  ) async {
    final data = await _request(
      'POST',
      '/api/public/account/phone/verify',
      body: {'challenge': challenge, 'code': code},
    );
    return CustomerAccountSnapshot.fromJson(data);
  }

  Future<TelegramSignup> startTelegram() async {
    final data = await _request(
      'POST',
      '/api/public/account/telegram/start',
      body: {'device': browserInfo()},
    );
    return TelegramSignup.fromJson(data);
  }

  Future<CustomerAccountSnapshot?> telegramStatus(String token) async {
    try {
      final data = await _request(
        'GET',
        '/api/public/account/telegram/status?token=${Uri.encodeQueryComponent(token)}',
      );
      if (data['authenticated'] != true) return null;
      return CustomerAccountSnapshot.fromJson(data);
    } on CustomerAccountException catch (error) {
      if (error.statusCode == 404 || error.statusCode == 410) return null;
      rethrow;
    }
  }

  Future<CustomerAccountSnapshot?> beginGoogleSignIn(String clientId) async {
    if (clientId.trim().isEmpty) {
      throw const CustomerAccountException('Google Sign-In is not configured.');
    }
    try {
      final credential = (await _evilGoogleSignIn(
        clientId.trim().toJS,
      ).toDart).toDart.trim();
      if (credential.isEmpty) return null;
      final account = await signInGoogle(credential);
      web.window.location.reload();
      return account;
    } on CustomerAccountException catch (error) {
      web.window.alert(error.message);
      return null;
    } catch (_) {
      web.window.alert(
        'Google Sign-In could not be completed. Please try again.',
      );
      return null;
    }
  }

  Future<CustomerAccountSnapshot> signInGoogle(String idToken) async {
    final data = await _request(
      'POST',
      '/api/public/account/google',
      body: {'idToken': idToken, 'device': browserInfo()},
    );
    return CustomerAccountSnapshot.fromJson(data);
  }

  Future<void> logout() async {
    await _request('POST', '/api/public/account/logout', body: const {});
    try {
      _evilGoogleDisableAutoSelect();
    } catch (_) {}
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final headers = web.Headers();
    headers.set('Accept', 'application/json');
    if (body != null) headers.set('Content-Type', 'application/json');

    final response = await web.window
        .fetch(
          path.toJS,
          web.RequestInit(
            method: method,
            headers: headers,
            credentials: 'same-origin',
            body: body == null ? null : jsonEncode(body).toJS,
          ),
        )
        .toDart;
    final raw = (await response.text().toDart).toDart;
    final decoded = raw.isEmpty ? <String, dynamic>{} : jsonDecode(raw);
    final data = decoded is Map<String, dynamic>
        ? decoded
        : decoded is Map
        ? Map<String, dynamic>.from(decoded)
        : <String, dynamic>{};
    if (!response.ok) {
      throw CustomerAccountException(
        data['error']?.toString() ?? 'Account request failed.',
        statusCode: response.status,
      );
    }
    return data;
  }
}
