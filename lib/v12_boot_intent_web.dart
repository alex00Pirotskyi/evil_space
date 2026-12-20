import 'dart:js_interop';
import 'package:web/web.dart' as web;
import 'reservation_bridge_web.dart';

@JS('evilV12TakeIntent')
external JSString _takeIntent();

void Function() listenV12BootIntent(void Function(String) onIntent) {
  final callback = ((web.Event event) {
    try {
      final value = _takeIntent().toDart;
      if (value.isNotEmpty) onIntent(value);
    } catch (_) { /* The native staging shell is optional. */ }
  }).toJS;
  web.window.addEventListener('evil-v12-boot-intent', callback);
  return () => web.window.removeEventListener('evil-v12-boot-intent', callback);
}

void notifyV12FirstFrame() {
  installReservationApi();
  web.window.dispatchEvent(web.Event('evil-v12-first-frame'));
}

@JS('evilV7SetRoute')
external void _v7SetRoute(JSString path);
@JS('evilV7ModalClosed')
external void _v7ModalClosed();

void notifyV7Route(String path) {
  try { _v7SetRoute(path.toJS); } catch (_) { /* Optional staging layer. */ }
}

void notifyV7ModalClosed() {
  try { _v7ModalClosed(); } catch (_) { /* Optional staging layer. */ }
}
