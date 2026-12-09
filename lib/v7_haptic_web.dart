import 'dart:js_interop';
@JS('evilV7Haptic')
external void _tap();
void v7Haptic() { try { _tap(); } catch (_) { /* Optional browser feedback. */ } }
