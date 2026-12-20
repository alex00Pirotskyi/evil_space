part of 'menu_screen.dart';

enum _StaffAction { qr, cash, free }

Widget _freeButtons(
  _CartLine line,
  String Function(String) copy,
  ValueChanged<int>? change,
) {
  final free = line.freeQuantity;
  final style = TextButton.styleFrom(
    minimumSize: const Size(44, 44),
    foregroundColor: PublicPalette.ink,
    padding: const EdgeInsets.symmetric(horizontal: 8),
    shape: const RoundedRectangleBorder(),
  );
  return Wrap(
    crossAxisAlignment: WrapCrossAlignment.center,
    spacing: 4,
    children: [
      if (free > 0) Text('$free × ${copy('free')}', style: _mono(11)),
      if (free < line.quantity)
        TextButton.icon(
          key: ValueKey('free-${line.key}'),
          style: style,
          onPressed: change == null ? null : () => change(free + 1),
          icon: const Icon(Icons.card_giftcard, size: 17),
          label: Text(copy('free')),
        ),
      if (free > 0)
        TextButton(
          key: ValueKey('undo-free-${line.key}'),
          style: style,
          onPressed: change == null ? null : () => change(free - 1),
          child: Text(copy('undo_free')),
        ),
    ],
  );
}

Widget _staffButtons(
  String Function(String) copy,
  bool allFree,
  ValueChanged<_StaffAction>? action,
) {
  Widget button(_StaffAction choice, String label) => FilledButton(
    key: ValueKey('staff-confirm-${choice.name}'),
    onPressed: action == null ? null : () => action(choice),
    style: FilledButton.styleFrom(
      backgroundColor: PublicPalette.ink,
      foregroundColor: PublicPalette.paper,
      minimumSize: const Size(0, 52),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
      shape: const RoundedRectangleBorder(),
    ),
    child: Text(copy(label), textAlign: TextAlign.center),
  );
  if (allFree) return button(_StaffAction.free, 'record_free');
  return Row(
    children: [
      Expanded(child: button(_StaffAction.qr, 'staff_confirm_qr')),
      const SizedBox(width: 8),
      Expanded(child: button(_StaffAction.cash, 'staff_confirm_cash')),
    ],
  );
}
