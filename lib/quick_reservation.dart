part of 'app_shell.dart';

extension _QuickReservation on _DailyScreenState {
  Widget _withReservation(Widget page) {
    return PopScope(
      canPop: !_showReservation,
      onPopInvokedWithResult: (popped, _) {
        if (!popped && _showReservation) _closeReservation();
      },
      child: Stack(
        fit: StackFit.expand,
        children: [
          // Keep the native rates in place behind the form and retain menu state.
          ExcludeFocus(
            excluding: _showReservation,
            child: Opacity(opacity: _reservationOpen ? 0 : 1, child: page),
          ),
          if (_showReservation) ...[
            ModalBarrier(
              color: const Color(0xCD000000),
              dismissible: !_bookingBusy,
              onDismiss: _closeReservation,
              semanticsLabel: _v7('Close', 'Закрыть', 'Đóng'),
            ),
            CallbackShortcuts(
              bindings: {
                const SingleActivator(LogicalKeyboardKey.escape):
                    _closeReservation,
              },
              child: FocusScope(
                autofocus: true,
                child: Dialog(
                  key: const ValueKey('quick-reservation'),
                  backgroundColor: PublicPalette.paperLift,
                  insetPadding: const EdgeInsets.all(16),
                  shape: const RoundedRectangleBorder(
                    side: BorderSide(color: PublicPalette.rule),
                  ),
                  constraints: const BoxConstraints(maxWidth: 420),
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
                    child: _reservationForm(),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _reservationForm() {
    final status = _liveStatus;
    final dates = [
      if (status != null && status.todayDate.isNotEmpty)
        status.todayDate
      else
        _serviceDateForOffset(0),
      if (status != null && status.tomorrowDate.isNotEmpty)
        status.tomorrowDate
      else
        _serviceDateForOffset(1),
    ];
    bool selectable(String date) =>
        _bookingFor(date) != null || _isWeekdayDate(date);
    final selected = dates.firstWhere(
      (date) => date == _selectedDate && selectable(date),
      orElse: () => dates.firstWhere(selectable, orElse: () => ''),
    );
    final booking = _bookingFor(selected);
    Widget dateOption(int i) {
      final date = dates[i];
      final enabled = selectable(date);
      final active = selected == date;
      final day = DateTime.tryParse(date);
      final saved = _bookingFor(date);
      final label = saved != null && saved.accepted
          ? _v7('Booked', 'Бронь', 'Đã đặt')
          : !enabled
          ? _v7('Closed', 'Закрыто', 'Đóng cửa')
          : day == null
          ? date
          : '${day.day.toString().padLeft(2, '0')} / ${day.month.toString().padLeft(2, '0')}';
      return Expanded(
        child: Semantics(
          selected: active,
          button: true,
          child: InkWell(
            key: ValueKey('v12-date-$i'),
            onTap: enabled && !_bookingBusy
                ? () {
                    _v7Haptic();
                    _selectReservationDate(date);
                  }
                : null,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
              decoration: BoxDecoration(
                color: active ? PublicPalette.paperDeep : null,
                border: Border.all(
                  color: active ? PublicPalette.ink : PublicPalette.rule,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    i == 0
                        ? _v7('Today', 'Сегодня', 'Hôm nay')
                        : _v7('Tomorrow', 'Завтра', 'Ngày mai'),
                    style: _v12Type(
                      15,
                      weight: FontWeight.w600,
                      color: enabled
                          ? PublicPalette.ink
                          : PublicPalette.inkFaint,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    label,
                    style: _v12Type(13, color: PublicPalette.inkMuted),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                _v7('Book a desk', 'Забронировать место', 'Đặt chỗ'),
                style: _v12Type(24, weight: FontWeight.w600, spacing: -.7),
              ),
            ),
            IconButton(
              key: const ValueKey('reservation-close'),
              onPressed: _bookingBusy ? null : _closeReservation,
              icon: const Icon(Icons.close, size: 21),
              tooltip: _v7('Close', 'Закрыть', 'Đóng'),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Row(
          children: [dateOption(0), const SizedBox(width: 10), dateOption(1)],
        ),
        const SizedBox(height: 20),
        if (booking != null)
          _bookingCard(booking, selected == dates[1])
        else if (selected.isEmpty)
          Text(
            widget.localization.t('booking_weekend_note'),
            style: _v12Type(13, height: 1.5),
          )
        else
          _ReservationContact(
            localization: widget.localization,
            busy: _bookingBusy,
            onTelegram: (bot) => _launchTelegramBooking(selected, bot: bot),
            onPhone: (phone) {
              if (_bookingBusy ||
                  _bookingFor(selected) != null ||
                  !_isWeekdayDate(selected)) {
                return;
              }
              FocusScope.of(context).unfocus();
              _selectReservationDate(selected);
              unawaited(
                _sendDeskRequest(
                  DeskBookingProfile(
                    name: '',
                    contactType: 'phone',
                    contactValue: phone,
                    serviceDate: selected,
                  ),
                ),
              );
            },
          ),
      ],
    );
  }
}

class _ReservationContact extends StatefulWidget {
  const _ReservationContact({
    required this.localization,
    required this.busy,
    required this.onTelegram,
    required this.onPhone,
  });
  final LocalizationController localization;
  final bool busy;
  final ValueChanged<String> onTelegram;
  final ValueChanged<String> onPhone;

  @override
  State<_ReservationContact> createState() => _ReservationContactState();
}

class _ReservationContactState extends State<_ReservationContact> {
  final _phone = TextEditingController();
  String? _bot;
  bool _loading = true, _edited = false, _invalid = false;

  @override
  void initState() {
    super.initState();
    unawaited(_loadAccount());
  }

  // Resolve the bot before the tap so browsers can open Telegram directly.
  Future<void> _loadAccount() async {
    try {
      final account = await CustomerAccountApi().snapshot().timeout(
        const Duration(seconds: 5),
      );
      if (!mounted) return;
      final customer = account.customer;
      if (!_edited &&
          account.authenticated &&
          customer != null &&
          customer.hasProvider('phone')) {
        _phone.text = customer.phone ?? '';
      }
      final bot = account.providers.telegramBotUsername;
      const staging = bool.fromEnvironment(
        'EVIL_SPACE_STAGING',
        defaultValue: true,
      );
      if (account.providers.telegram &&
          RegExp(r'^[a-zA-Z0-9_]+$').hasMatch(bot) &&
          !(staging && bot == 'CoworkingEvilAdminBot')) {
        _bot = bot;
      }
    } catch (_) {
      // Phone reservations remain available during account service outages.
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  void _submit() {
    if (widget.busy) return;
    final phone = _phone.text.replaceAll(RegExp(r'[\s().-]'), '');
    if (!RegExp(r'^\+?[0-9]{7,15}$').hasMatch(phone)) {
      setState(() => _invalid = true);
      return;
    }
    widget.onPhone(phone);
  }

  @override
  Widget build(BuildContext context) {
    String t(String en, String ru, String vi) =>
        _v7Text(widget.localization, en, ru, vi);
    final submit = t(
      'Book by phone',
      'Забронировать по телефону',
      'Đặt bằng số điện thoại',
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_loading || _bot != null) ...[
          FilledButton.icon(
            key: const ValueKey('reservation-telegram'),
            onPressed: _bot == null || widget.busy
                ? null
                : () => widget.onTelegram(_bot!),
            style: FilledButton.styleFrom(
              shape: const RoundedRectangleBorder(),
              minimumSize: const Size.fromHeight(52),
              padding: const EdgeInsets.symmetric(horizontal: 12),
            ),
            icon: const Icon(Icons.telegram, size: 22),
            label: Text(
              t('Book with Telegram', 'Через Telegram', 'Đặt qua Telegram'),
              textAlign: TextAlign.center,
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 15),
            child: Row(
              children: [
                const Expanded(child: Divider(color: PublicPalette.rule)),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Text(
                    t('or', 'или', 'hoặc'),
                    style: _v12Type(13, color: PublicPalette.inkMuted),
                  ),
                ),
                const Expanded(child: Divider(color: PublicPalette.rule)),
              ],
            ),
          ),
        ],
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: TextField(
                key: const ValueKey('reservation-phone'),
                controller: _phone,
                enabled: !widget.busy,
                keyboardType: TextInputType.phone,
                autofillHints: const [AutofillHints.telephoneNumber],
                textInputAction: TextInputAction.done,
                style: _v12Type(16),
                onChanged: (_) {
                  _edited = true;
                  if (_invalid) setState(() => _invalid = false);
                },
                onSubmitted: (_) => _submit(),
                decoration: InputDecoration(
                  labelText: t('Phone number', 'Телефон', 'Số điện thoại'),
                  errorText: _invalid
                      ? t(
                          'Check the number',
                          'Проверьте номер',
                          'Kiểm tra số điện thoại',
                        )
                      : null,
                  errorMaxLines: 2,
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filled(
              key: const ValueKey('reservation-submit'),
              tooltip: submit,
              onPressed: widget.busy ? null : _submit,
              style: IconButton.styleFrom(
                fixedSize: const Size.square(48),
                shape: const RoundedRectangleBorder(),
              ),
              icon: widget.busy
                  ? const SizedBox.square(
                      dimension: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.arrow_forward),
            ),
          ],
        ),
      ],
    );
  }
}
