import 'dart:js_interop';
import 'package:web/web.dart' as web;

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
  web.window.dispatchEvent(web.Event('evil-v12-first-frame'));
}
