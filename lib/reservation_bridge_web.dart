import 'dart:async';
import 'dart:convert';
import 'dart:js_interop';

import 'customer_account.dart';
import 'public_desk.dart';

@JS('evilInstallDeskApi')
external void _install(JSFunction handler);

// The same-origin home renders the form. Booking tokens, saved state, and
// requests stay in the same client used by Flutter and existing deep links.
void installReservationApi() {
  try {
    _install(
      ((JSString action, JSString date, JSString phone) => _request(
        action.toDart,
        date.toDart,
        phone.toDart,
      ).toJS).toJS,
    );
  } catch (_) {
    // Standalone Flutter builds do not include the native homepage.
  }
}

Future<JSString> _request(String action, String date, String phone) async {
  try {
    final result = await _execute(
      action,
      date,
      phone,
    ).timeout(const Duration(seconds: 10));
    return jsonEncode(result).toJS;
  } on PublicDeskException catch (error) {
    return jsonEncode({'error': error.message}).toJS;
  } catch (_) {
    return '{"error":"unavailable"}'.toJS;
  }
}

Future<Map<String, Object?>> _execute(
  String action,
  String date,
  String phone,
) async {
  if (action == 'contact') {
    final account = await CustomerAccountApi().snapshot();
    return {'phone': account.reservationPhone, 'bot': account.reservationBot};
  }
  final desk = PublicDeskApi();
  final saved = desk.savedBookings();
  switch (action) {
    case 'list':
      break;
    case 'refresh':
      await Future.wait(saved.map(desk.bookingStatus));
    case 'book':
      final profile = DeskBookingProfile(
        name: '',
        contactType: 'phone',
        contactValue: phone,
        serviceDate: date,
      );
      if (!profile.valid) throw const PublicDeskException('invalid');
      await desk.book(profile);
    case 'cancel':
      final booking = saved
          .where((item) => item.serviceDate == date)
          .firstOrNull;
      if (booking != null) {
        if (booking.finished) {
          desk.clearSavedBooking(date);
        } else {
          await desk.deleteBooking(booking);
        }
      }
    default:
      throw const PublicDeskException('invalid');
  }
  return {
    'bookings': {
      for (final item in desk.savedBookings()) item.serviceDate: item.status,
    },
  };
}
