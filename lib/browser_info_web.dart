import 'dart:js_interop';

@JS('evilDevice')
external JSObject? _device();

@JS('evilBookingSuffix')
external JSString _bookingSuffix();

Map<String, dynamic>? browserInfo() {
  try {
    final data = _device()?.dartify();
    return data is Map ? Map<String, dynamic>.from(data) : null;
  } catch (_) {
    return null;
  }
}

String bookingSuffix() {
  try {
    return _bookingSuffix().toDart;
  } catch (_) {
    return '';
  }
}
