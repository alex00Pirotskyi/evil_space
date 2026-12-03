import 'package:flutter/material.dart';

/// V9 antique brass inlay. The graphite shader is still the original surface.
/// The engraved lip is subpixel and the gold stays matte, without glow.
class GoldInlay {
  GoldInlay._();
  static const gold = Color(0xFFB89A6A);
  static const small = Color(0xFFC8B18B);
  static const aged = Color(0xFF8E7650);
  static const highlight = Color(0xFFD6BF93);
  static const recess = Color(0xA6000000);
  static const lowerLip = Color(0x30DFC59A);

  static Color colorOf(BuildContext context, {Color base = gold}) {
    final step = GoldInlayLight.of(context);
    // A restrained directional response to the existing moving light.
    // Even at the extremes the fill varies by only a few RGB levels.
    return Color.lerp(base, step < 0 ? aged : highlight,
      step.abs() * (step < 0 ? .022 : .035))!;
  }

  static TextStyle engraved(BuildContext context, TextStyle style,
      {Color base = gold}) => style.copyWith(
    color: colorOf(context, base: base),
    shadows: const [
      Shadow(color: recess, offset: Offset(0, -.55), blurRadius: .35),
      Shadow(color: lowerLip, offset: Offset(0, .65), blurRadius: .25),
    ],
  );
}

/// Shares the pointer-controlled light with the lettering. Discrete levels
/// prevent a text rebuild on every mouse pixel; layout metrics never change.
class GoldInlayLight extends InheritedWidget {
  const GoldInlayLight({super.key, required this.step, required super.child});
  final int step;

  static int of(BuildContext context) =>
    context.dependOnInheritedWidgetOfExactType<GoldInlayLight>()?.step ?? 0;

  static int stepFor(Offset? pointer, Size viewport) {
    if (pointer == null || viewport.isEmpty) return 0;
    final x = (pointer.dx / viewport.width).clamp(0.0, 1.0);
    final y = (pointer.dy / viewport.height).clamp(0.0, 1.0);
    return ((1 - x) * 2 + (1 - y) * 4).round() - 3;
  }

  @override
  bool updateShouldNotify(GoldInlayLight oldWidget) => step != oldWidget.step;
}

/// Two very fine strokes, dark above and muted brass below, suggest a cut
/// into the surface rather than a bright border. No shadows on the container.
class GoldInlayRule extends StatelessWidget {
  const GoldInlayRule({super.key, this.height = 24});
  final double height;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: height, width: double.infinity,
    child: Center(child: SizedBox(width: double.infinity, height: 1.5,
      child: Column(children: [
        const SizedBox(height: .75, width: double.infinity,
          child: ColoredBox(color: GoldInlay.recess)),
        SizedBox(height: .75, width: double.infinity,
          child: ColoredBox(color: GoldInlay.colorOf(context,
            base: GoldInlay.aged).withValues(alpha: .42))),
      ]),
    )),
  );
}
