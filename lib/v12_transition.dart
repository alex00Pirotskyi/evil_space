import 'package:flutter/material.dart';
import 'app_route.dart';
import 'brand_surface.dart';

const v12Duration = Duration(milliseconds: 550);
const _ease = Cubic(.22, .76, .23, 1);

bool v12WideOrder(double width) => width >= 700;
double v12OrderSidebarWidth(double width) => (width * .34).clamp(252.0, 350.0).toDouble();

/// The same geometry for pending and live menu content keeps the shared
/// action destination stable while the catalog and deferred module arrive.
class V12OrderLayout extends StatelessWidget {
  const V12OrderLayout({super.key, required this.back, required this.content,
    required this.order, required this.details});
  final Widget back, content, order, details;
  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, limits) {
    final wide = v12WideOrder(limits.maxWidth);
    if (!wide) return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const SizedBox(height: 12),
      Row(key: const ValueKey('v12-mobile-order-bar'), children: [
        back, const SizedBox(width: 10), Expanded(child: order),
      ]),
      const SizedBox(height: 14),
      const Divider(height: 1, color: PublicPalette.rule),
      const SizedBox(height: 18),
      Expanded(child: content),
    ]);
    return Padding(padding: const EdgeInsets.only(top: 24, bottom: 18),
      child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Align(alignment: Alignment.centerLeft, child: back),
          const SizedBox(height: 18),
          Expanded(child: content),
        ])),
        const SizedBox(width: 24),
        const VerticalDivider(width: 1, color: PublicPalette.rule),
        const SizedBox(width: 24),
        SizedBox(key: const ValueKey('v12-cart-sidebar'),
          width: v12OrderSidebarWidth(limits.maxWidth),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            order, const SizedBox(height: 12), Expanded(child: details),
          ])),
      ]));
  });
}


/// The real action remains in its page and is measured in logical pixels.
/// A single inert overlay travels between the two measured rectangles.
class V12ActionSlot extends StatelessWidget {
  const V12ActionSlot({super.key, required this.actionKey, required this.child});
  final GlobalKey actionKey;
  final Widget child;
  @override
  Widget build(BuildContext context) => SizedBox(key: actionKey,
    child: Opacity(opacity: _V12Hidden.of(context) == actionKey ? 0 : 1, child: child));
}

class _V12Hidden extends InheritedWidget {
  const _V12Hidden({required this.action, required super.child});
  final GlobalKey? action;
  static GlobalKey? of(BuildContext context) =>
    context.dependOnInheritedWidgetOfExactType<_V12Hidden>()?.action;
  @override
  bool updateShouldNotify(_V12Hidden oldWidget) => oldWidget.action != action;
}

class V12Stage extends StatefulWidget {
  const V12Stage({super.key, required this.route, required this.header, required this.homeMaxWidth,
    required this.home, required this.booking, required this.menu, required this.bookOrigin,
    required this.coffeeOrigin, required this.bookTarget, required this.coffeeTarget,
    required this.bookLabel, required this.coffeeLabel,
    required this.reserveLabel, required this.payLabel});
  final AppRoute route;
  final Widget header, home, booking, menu;
  final double homeMaxWidth;
  final GlobalKey bookOrigin, coffeeOrigin, bookTarget, coffeeTarget;
  final String bookLabel, coffeeLabel, reserveLabel, payLabel;
  @override
  State<V12Stage> createState() => _V12StageState();
}

class _V12StageState extends State<V12Stage> with SingleTickerProviderStateMixin {
  final _stage = GlobalKey();
  late final AnimationController _motion;
  AppRoute? _from;
  Rect? _start, _end;
  GlobalKey? _source, _target;
  bool _coffee = false, _returning = false;
  bool _menuVisited = false;
  int _generation = 0;

  AppRoute _page(AppRoute route) => route == AppRoute.book || route == AppRoute.menu
      ? route : AppRoute.home;

  @override
  void initState() {
    super.initState();
    _motion = AnimationController(vsync: this, duration: v12Duration);
    _motion.addStatusListener((status) {
      if (status == AnimationStatus.completed && mounted) {
        setState(_clear);
      }
    });
  }
  void _clear() {
    _from = null; _start = null; _end = null; _source = null; _target = null;
  }

  Rect? _rect(GlobalKey key) {
    final box = key.currentContext?.findRenderObject();
    final parent = _stage.currentContext?.findRenderObject();
    if (box is! RenderBox || parent is! RenderBox || !box.attached ||
        !parent.attached || !box.hasSize || !parent.hasSize) return null;
    final r = box.localToGlobal(Offset.zero, ancestor: parent) & box.size;
    if (r.isEmpty || r.bottom <= 0 || r.top >= parent.size.height) return null;
    return r;
  }

  @override
  void didUpdateWidget(covariant V12Stage oldWidget) {
    super.didUpdateWidget(oldWidget);
    final oldPage = _page(oldWidget.route), newPage = _page(widget.route);
    if (oldPage == newPage) return;
    final generation = ++_generation;
    _motion.stop(); _clear();
    if (MediaQuery.disableAnimationsOf(context) ||
        (oldPage != AppRoute.home && newPage != AppRoute.home)) return;
    _returning = newPage == AppRoute.home;
    _coffee = oldPage == AppRoute.menu || newPage == AppRoute.menu;
    final origin = _coffee ? widget.coffeeOrigin : widget.bookOrigin;
    final destination = _coffee ? widget.coffeeTarget : widget.bookTarget;
    _source = _returning ? destination : origin;
    _target = _returning ? origin : destination;
    _start = _rect(_source!);
    if (_start == null) { _clear(); return; }
    _from = oldPage;
    _motion.value = 0;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || generation != _generation) return;
      final end = _rect(_target!);
      if (end == null || MediaQuery.disableAnimationsOf(context)) {
        setState(_clear); return;
      }
      setState(() => _end = end);
      _motion.forward();
    });
  }

  @override
  void dispose() { _motion.dispose(); super.dispose(); }

  double _interval(double t, double a, double b) =>
      _ease.transform(((t-a)/(b-a)).clamp(0.0,1.0).toDouble());

  Widget _layer(AppRoute page, Widget child, double t) {
    final active = _page(widget.route) == page;
    final old = _from == page;
    final moving = _from != null;
    final showing = active || old;
    if (page == AppRoute.menu && showing) _menuVisited = true;
    // Do not mount unused screens on a cold visit. Keep the cart only after menu use.
    if (!showing && (page != AppRoute.menu || !_menuVisited)) return const SizedBox.shrink();
    final ready = _end != null;
    final visibility = !moving ? 1.0 : old
      ? 1-_interval(t,.07,.34) : ready ? _interval(t,.21,1) : 0.0;
    final shift = !moving || !ready ? 0.0 : old
      ? (_returning ? 7.0 : -7.0)*(1-visibility)
      : (_returning ? -8.0 : 10.0)*(1-visibility);
    return Positioned.fill(key: ValueKey(page), child: Offstage(offstage: !showing,
      child: TickerMode(enabled: showing, child: IgnorePointer(ignoring: moving || !active,
        child: ExcludeFocus(excluding: moving || !active,
          child: ExcludeSemantics(excluding: moving || !active,
            child: _V12Hidden(action: ready ? old ? _source : active ? _target : null : null,
              child: Opacity(opacity: visibility,
                child: Transform.translate(offset: Offset(0,shift), child: child)))))))));
  }

  Widget _flight(double t) {
    final a = _start!, b = _end!;
    final progress = _interval(t,.13,.88);
    final squeeze = t < .13 ? 1-.015*_interval(t,0,.13)
      : 1-.015*(1-_interval(t,.13,.26));
    final rect = Rect.lerp(a,b,progress)!;
    final outgoing = _returning ? (_coffee ? widget.payLabel : widget.reserveLabel)
        : (_coffee ? widget.coffeeLabel : widget.bookLabel);
    final incoming = _returning ? (_coffee ? widget.coffeeLabel : widget.bookLabel)
        : (_coffee ? widget.payLabel : widget.reserveLabel);
    final background = _coffee ? PublicPalette.paper : PublicPalette.ink;
    final foreground = _coffee ? PublicPalette.ink : PublicPalette.paper;
    return Positioned.fromRect(rect: rect, child: IgnorePointer(child: ExcludeSemantics(
      child: Transform.scale(scale: squeeze, child: DecoratedBox(
        key: const ValueKey('v12-shared-flight'),
        decoration: BoxDecoration(color: background,
          border: _coffee ? Border.all(color: PublicPalette.ink) : null),
        child: ClipRect(child: LayoutBuilder(builder: (context, limits) {
          Widget label(String value, double opacity) => Opacity(opacity: opacity,
            child: Padding(padding: EdgeInsets.symmetric(horizontal: limits.maxWidth < 230 ? 12 : 18),
              child: Row(children: [
                Expanded(child: Text(value, maxLines: 2, overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontFamily: 'Inter', color: foreground,
                    fontSize: limits.maxWidth < 230 ? 14 : 17, fontWeight: FontWeight.w600))),
                const SizedBox(width: 8),
                Icon(Icons.arrow_forward, color: foreground, size: 18),
              ])));
          return Stack(fit: StackFit.expand, children: [
            label(outgoing, 1-_interval(t,.16,.35)),
            label(incoming, _interval(t,.30,.53)),
          ]);
        })))))));
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(animation: _motion,
    builder: (context, _) {
      final t = _motion.value;
      return Stack(key: _stage, fit: StackFit.expand, clipBehavior: Clip.hardEdge,
        children: [
          Positioned.fill(child: Offstage(
            offstage: _page(widget.route)==AppRoute.menu && _from==null,
            child: Center(child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: widget.homeMaxWidth),
              child: SizedBox(width: double.infinity, child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  IgnorePointer(ignoring: _from!=null || _page(widget.route)==AppRoute.menu,
                    child: ExcludeSemantics(excluding: _page(widget.route)==AppRoute.menu,
                      child: Opacity(opacity: _coffee && _from!=null
                        ? (_returning ? _interval(t,.21,1) : 1-_interval(t,.07,.34)) : 1,
                        child: widget.header))),
                  Expanded(child: Stack(fit: StackFit.expand, children: [
                    _layer(AppRoute.home,widget.home,t),
                    _layer(AppRoute.book,widget.booking,t),
                  ])),
                ])))))),
          _layer(AppRoute.menu,widget.menu,t),
          if (_from != null && _start != null && _end != null) _flight(t),
        ]);
    });
}
