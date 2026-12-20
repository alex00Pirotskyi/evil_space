import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'dart:ui' show PointerDeviceKind;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import 'brand_surface.dart';
import 'gold_inlay.dart';
import 'v12_transition.dart';
import 'v7_haptic.dart';
import 'localization.dart';
import 'menu_api.dart';
import 'menu_header.dart';
import 'prepared_view_layers.dart';
import 'qr_transition.dart';

part 'menu_live_checkout.dart';
part 'menu_tablet.dart';
part 'menu_staff.dart';

const _menuInkOverlay = WidgetStateProperty<Color>.fromMap({
  WidgetState.disabled: Colors.transparent,
  WidgetState.pressed: evilFrameless ? Color(0x16FFFFFF) : Color(0x2E1C1C1A),
  WidgetState.hovered: evilFrameless ? Color(0x0FFFFFFF) : Color(0x1F1C1C1A),
  WidgetState.focused: evilFrameless ? Color(0x16FFFFFF) : Color(0x2E1C1C1A),
  WidgetState.any: Colors.transparent,
});

const _menuPaperOverlay = WidgetStateProperty<Color>.fromMap({
  WidgetState.disabled: Colors.transparent,
  WidgetState.pressed: Color(0x38F8F6EF),
  WidgetState.hovered: Color(0x29F8F6EF),
  WidgetState.focused: Color(0x38F8F6EF),
  WidgetState.any: Colors.transparent,
});

Future<T?> _showMenuSheet<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  bool dismissible = true,
}) => showGeneralDialog<T>(
  context: context,
  barrierDismissible: dismissible,
  barrierLabel: MaterialLocalizations.of(context).modalBarrierDismissLabel,
  barrierColor: Colors.black38,
  transitionDuration: const Duration(milliseconds: 240),
  pageBuilder: (context, animation, secondaryAnimation) => SafeArea(
    child: ClipRect(child: Align(alignment: Alignment.centerRight,
      child: builder(context))),
  ),
  transitionBuilder: (context, animation, secondaryAnimation, child) =>
    SlideTransition(position: Tween<Offset>(begin: const Offset(1, 0),
      end: Offset.zero).animate(CurvedAnimation(parent: animation,
        curve: Curves.easeOutCubic, reverseCurve: Curves.easeInCubic)),
      child: child),
);

class _MenuSheetBody extends StatefulWidget {
  const _MenuSheetBody({required this.child, this.onDismiss,
    this.dismissible = true});
  final Widget child;
  final VoidCallback? onDismiss;
  final bool dismissible;
  @override
  State<_MenuSheetBody> createState() => _MenuSheetBodyState();
}

class _MenuSheetBodyState extends State<_MenuSheetBody> {
  double _distance = 0;
  bool _expanded = false;
  bool _handlingDismiss = false;

  void _dragEnd(DragEndDetails details) {
    if (_handlingDismiss) return;
    if (_distance > 65 || (details.primaryVelocity ?? 0) > 350) {
      if (widget.dismissible) {
        _handlingDismiss = true;
        final dismiss = widget.onDismiss;
        if (dismiss != null) { dismiss(); } else { Navigator.of(context).pop(); }
        return;
      }
    } else if (_distance < -35 || (details.primaryVelocity ?? 0) < -250) {
      _expanded = true;
    }
    setState(() => _distance = 0);
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final width = _expanded ? min(screenWidth, 760.0) : min(screenWidth * 0.88, 560.0);
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onHorizontalDragStart: (_) { if (!_handlingDismiss) _distance = 0; },
      onHorizontalDragUpdate: (details) {
        if (_handlingDismiss) return;
        setState(() => _distance += details.primaryDelta ?? 0);
      },
      onHorizontalDragEnd: _dragEnd,
      onHorizontalDragCancel: () { if (!_handlingDismiss) setState(() => _distance = 0); },
      child: Transform.translate(
        offset: Offset(widget.dismissible ? max(0.0, _distance) : 0, 0),
        child: Material(
          key: const ValueKey('menu-curtain-surface'),
          color: PublicPalette.paper,
          elevation: 12,
          clipBehavior: Clip.hardEdge,
          child: AnimatedContainer(
          key: const ValueKey('menu-curtain'),
          width: width,
          duration: const Duration(milliseconds: 180),
          decoration: const BoxDecoration(
            border: Border(left: BorderSide(color: PublicPalette.rule))),
          child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SizedBox(key: const ValueKey('menu-curtain-handle'), width: 24,
              child: Center(child: Container(width: 4, height: 42,
                decoration: BoxDecoration(color: PublicPalette.inkMuted,
                  borderRadius: BorderRadius.circular(2))))),
            Expanded(child: ScrollConfiguration(
              behavior: ScrollConfiguration.of(context).copyWith(dragDevices: {
                ...ScrollConfiguration.of(context).dragDevices, PointerDeviceKind.mouse,
              }),
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(0, 22, 20, 22),
                child: widget.child))),
          ]),
          ),
        ),
      ),
    );
  }
}

class _MenuRemoveAction extends StatelessWidget {
  const _MenuRemoveAction({super.key, required this.label, this.onPressed});

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => TextButton(
    onPressed: onPressed,
    style: TextButton.styleFrom(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
      minimumSize: const Size(44, 64),
      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
      backgroundColor: PublicPalette.ink,
      disabledBackgroundColor: PublicPalette.paperDeep,
      foregroundColor: PublicPalette.paperLift,
      disabledForegroundColor: PublicPalette.inkFaint,
      shape: const RoundedRectangleBorder(),
    ).copyWith(overlayColor: _menuPaperOverlay),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(Icons.delete_outline, size: 24),
        const SizedBox(height: 5),
        Text(label, style: _mono(8.5,
          color: onPressed == null ? PublicPalette.inkFaint : PublicPalette.paperLift)),
      ],
    ),
  );
}

class MenuScreen extends StatefulWidget {
  const MenuScreen({
    super.key,
    required this.localization,
    required this.onBack,
    this.api,
    this.initialMenu,
    this.isActive = true,
    this.requestedItemId,
    this.requestedSize,
    this.requestSerial = 0,
    this.embeddedV12 = false,
    this.v12ActionKey,
  });

  final LocalizationController localization;
  final VoidCallback onBack;
  final MenuApi? api;
  final MenuCatalog? initialMenu;
  final String? requestedItemId;
  final String? requestedSize;
  final int requestSerial;
  final bool isActive;
  final bool embeddedV12;
  final GlobalKey? v12ActionKey;

  @override
  State<MenuScreen> createState() => _MenuScreenState();
}

class _MenuScreenState extends State<MenuScreen>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  late final MenuApi _api;
  MenuOrderPayment? _pendingOrder;
  String? _paymentToken;
  String? _pendingCartFingerprint;
  double _cartSwipeDistance = 0;
  final _menuScroll = ScrollController();
  final Map<String, GlobalKey> _groupAnchors = {};
  String? _selectedCategoryId;
  final _checkoutKey = GlobalKey<_LiveCheckoutSheetState>();
  late final AnimationController _paymentTransition;
  final _qrSlotKey = GlobalKey();
  PaymentQrData? _readyQr;
  String? _preparationError;
  bool _paymentRevealed = false;
  Completer<_LiveCheckoutResult?>? _checkoutCompleter;
  List<_CartLine>? _checkoutLines;
  MenuOrderPayment? _checkoutOrder;
  String? _checkoutRemoveKey;
  String? _checkoutToken;
  _StaffAction? _staffAction;
  bool _staff = false;
  int _sessionCheck = 0;

  Future<void> _checkMenuStaff() async {
    final check = ++_sessionCheck;
    var allowed = false;
    try { allowed = await _api.canConfirmCheckout(); } catch (_) {}
    if (!mounted || _sessionCheck != check || allowed == _staff) return;
    setState(() {
      _staff = allowed;
      if (!allowed) {
        for (var i = 0; i < _cart.length; i++) {
          _cart[i] = _cart[i].copyWith(freeQuantity: 0);
        }
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && widget.isActive) {
      unawaited(_checkMenuStaff());
    }
  }

  bool _isDrink(MenuItem item) => _menu?.groups.any((group) =>
      group.isDrink && group.items.any((i) => i.id == item.id)) ?? false;

  Widget _cartFreeButtons(int index, bool enabled) {
    final line = _cart[index];
    return _freeButtons(line, _copy, !enabled ? null : (count) {
      setState(() => _cart[index] = line.copyWith(freeQuantity: count));
      // Invalidate an already displayed QR immediately on a staff edit.
      if (_pendingOrder != null) unawaited(_checkout());
    });
  }

  Widget _cartStaffActions(bool enabled) {
    final allFree = _cart.every((line) => line.freeQuantity == line.quantity);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (!allFree)
        TextButton.icon(
          key: const ValueKey('menu-pay'),
          onPressed: enabled ? () => _checkout() : null,
          icon: const Icon(Icons.qr_code_2, size: 18),
          label: Text(_copy('show_qr')),
          style: TextButton.styleFrom(foregroundColor: PublicPalette.ink),
        ),
      _staffButtons(_copy, allFree, !enabled ? null :
          (action) => unawaited(_checkout(staffAction: action))),
    ]);
  }

  final List<_CartLine> _cart = [];
  MenuCatalog? _menu;
  String? _error;
  bool _loading = true;
  bool _checkingOut = false;
  bool _editingItem = false;
  int _consumedRequest = 0;

  void _consumeHomeSelection() {
    if (!evilFrameless || !widget.isActive || widget.requestSerial <= _consumedRequest || _menu == null) return;
    final id = widget.requestedItemId;
    final size = widget.requestedSize;
    _consumedRequest = widget.requestSerial;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !widget.isActive) return;
      for (final group in _menu!.groups) {
        for (final item in group.items) {
          if (item.id == id && item.enabled) { unawaited(_addItem(item, initialSize: size)); return; }
        }
      }
    });
  }

  @override
  void initState() {
    super.initState();
    _api = widget.api ?? MenuApi();
    WidgetsBinding.instance.addObserver(this);
    if (widget.isActive) unawaited(_checkMenuStaff());
    _paymentTransition = AnimationController(
      vsync: this, duration: const Duration(milliseconds: 560));
    widget.localization.addListener(_languageChanged);
    _menu = widget.initialMenu;
    _loading = _menu == null;
    if (_loading) unawaited(_load());
    _consumeHomeSelection();
  }

  @override
  void didUpdateWidget(covariant MenuScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isActive && !oldWidget.isActive) unawaited(_checkMenuStaff());
    _consumeHomeSelection();
    if (oldWidget.localization != widget.localization) {
      oldWidget.localization.removeListener(_languageChanged);
      widget.localization.addListener(_languageChanged);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    widget.localization.removeListener(_languageChanged);
    if (_checkoutCompleter?.isCompleted == false) _checkoutCompleter!.complete(null);
    _paymentTransition.dispose();
    _menuScroll.dispose();
    super.dispose();
  }

  void _languageChanged() {
    if (mounted) setState(() {});
  }

  // Keep State's protected notification API inside its owner, not a layout extension.
  void _updateTabletState(VoidCallback update) {
    if (mounted) setState(update);
  }

  String _copy(String key) {
    final language = widget.localization.language.code;
    return _menuCopy[language]?[key] ?? _menuCopy['en']![key]!;
  }

  Future<void> _load() async {
    if (mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final menu = await _api.menu();
      if (!mounted) return;
      final available = {
        for (final group in menu.groups)
          for (final item in group.items.where((item) => item.enabled && !item.inquiryOnly)) item.id,
      };
      _cart.removeWhere((line) => !available.contains(line.item.id));
      setState(() {
        _menu = menu;
        _loading = false;
      });
      _consumeHomeSelection();
    } catch (_) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = _copy('load_error');
        });
      }
    }
  }

  Future<void> _addItem(MenuItem item, {String? initialSize,
      MenuOptionValue? directChoice}) async {
    if (_checkingOut || _editingItem || !item.enabled) return;
    if (item.inquiryOnly) {
      await launchUrl(Uri.parse('https://t.me/your_evil_space'), mode: LaunchMode.externalApplication);
      return;
    }
    if (evilFrameless) v7Haptic();
    if (widget.embeddedV12) {
      await _addV12Item(item,directChoice:directChoice);
      return;
    }
    if (!item.hasOptions) {
      final existing = _cart.indexWhere(
        (line) => line.item.id == item.id && line.options.isEmpty,
      );
      setState(() {
        if (existing >= 0) {
          final line = _cart[existing];
          if (line.quantity < 20) {
            _cart[existing] = line.copyWith(quantity: line.quantity + 1);
          }
        } else {
          _cart.add(
            _CartLine(
              item: item,
              drink: _isDrink(item),
              quantity: 1,
              unitPriceVnd: item.priceVnd,
              options: const {},
            ),
          );
        }
      });
      return;
    }

    setState(() => _editingItem = true);
    final configured=await _showMenuSheet<_ConfiguredItem>(context,
      builder:(_)=>_ItemOptionsSheet(
        item:item,initialSize:initialSize,
        languageCode:widget.localization.language.code,
        addLabel:_copy('add_to_cart'),cancelLabel:_copy('cancel')));
    if (!mounted) return;
    setState(()=>_editingItem=false);
    if (configured!=null) _commitSelection(item,configured);
  }

  // The customer chooses only a size. For packaged drinks, each flavor or
  // brand is a distinct product tile; its original catalog ID is retained.
  Future<void> _addV12Item(MenuItem source,{MenuOptionValue? directChoice}) async {
    final item=_v12SimpleItem(source);
    final option=item.options.firstOrNull;
    if(option==null) {
      _commitSelection(item,_ConfiguredItem(options:const {},unitPriceVnd:item.priceVnd));
      return;
    }
    _ConfiguredItem configuredFor(MenuOptionValue value)=>_ConfiguredItem(
      options:{option.id:value.id},unitPriceVnd:item.priceVnd+value.priceDeltaVnd);
    final choice=directChoice==null?null:
      option.values.where((v)=>v.id==directChoice.id).firstOrNull;
    if(choice!=null||option.values.length==1) {
      _commitSelection(item,configuredFor(choice??option.values.first));
      return;
    }
    setState(()=>_editingItem=true);
    Widget picker(BuildContext context)=>_V12ChoicePicker(
      item:item,option:option,language:widget.localization.language.code,
      title:option.id=='size'?_v12Copy('Choose size','Выберите размер','Chọn kích cỡ'):
        option.name.resolve(widget.localization.language.code),
      instruction:_v12Copy('Tap to add to your order','Нажмите, чтобы добавить в заказ','Chạm để thêm vào đơn'),
      cancelLabel:_copy('cancel'),
      onChoose:(value){
        if(evilFrameless) v7Haptic();
        Navigator.of(context).pop(configuredFor(value));
      });
    final _ConfiguredItem? configured;
    if(MediaQuery.sizeOf(context).width<820) {
      configured=await showModalBottomSheet<_ConfiguredItem>(
        context:context,isScrollControlled:true,useSafeArea:true,
        backgroundColor:PublicPalette.paper,
        shape:const RoundedRectangleBorder(borderRadius:BorderRadius.vertical(top:Radius.circular(20))),
        builder:picker);
    } else {
      configured=await showDialog<_ConfiguredItem>(context:context,
        builder:(dialogContext)=>Dialog(
          backgroundColor:PublicPalette.paper,
          shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(20)),
          child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:440),
            child:picker(dialogContext))));
    }
    if(!mounted) return;
    setState(()=>_editingItem=false);
    if(configured!=null) _commitSelection(item,configured);
  }

  void _commitSelection(MenuItem item,_ConfiguredItem selection) {
    final key=_selectionKey(item.id,selection.options);
    final existing=_cart.indexWhere((line)=>line.key==key);
    setState((){
      if(existing>=0) {
        final line=_cart[existing];
        if(line.quantity<20) _cart[existing]=line.copyWith(quantity:line.quantity+1);
      } else {
        _cart.add(_CartLine(item:item,drink:_isDrink(item),quantity:1,unitPriceVnd:selection.unitPriceVnd,
          options:selection.options));
      }
    });
  }

  List<_CartLine> get _cartLines => List.unmodifiable(_cart);

  int get _cartTotal => _cart.fold(0, (sum, line) => sum + line.total);
  String get _cartFingerprint => jsonEncode([
    for (final line in _cart) [line.key, line.quantity, line.unitPriceVnd, line.freeQuantity],
  ]);
  int get _payTotal => _pendingOrder != null &&
          _pendingCartFingerprint == _cartFingerprint
      ? _pendingOrder!.amountVnd
      : _cartTotal;

  Future<void> _checkout({String? removeKey, _StaffAction? staffAction}) async {
    if (_checkingOut || _cart.isEmpty) return;
    _paymentToken ??= _newPaymentToken();
    final completion = Completer<_LiveCheckoutResult?>();
    setState(() {
      _checkingOut = true;
      _error = null;
      _checkoutCompleter = completion;
      _checkoutLines = _cartLines;
      _checkoutOrder = _pendingOrder;
      _checkoutRemoveKey = removeKey;
      _staffAction = staffAction;
      _checkoutToken = _paymentToken;
      _readyQr = null;
      _preparationError = null;
      _paymentRevealed = false;
    });
    if (widget.embeddedV12) _paymentTransition.value = 1;
    try {
      final result = await completion.future;
      if (!mounted || result == null) return;
      setState(() {
        _cart
          ..clear()
          ..addAll(result.paid ? const [] : result.lines);
        _pendingOrder = result.paid ? null : result.order;
        _pendingCartFingerprint = result.synced && !result.paid
            ? _cartFingerprint
            : null;
        _paymentToken = result.paid || result.lines.isEmpty
            ? null
            : result.paymentToken;
      });
    } finally {
      if (mounted) {
        try {
          if (widget.embeddedV12 || MediaQuery.disableAnimationsOf(context)) {
            _paymentTransition.value = 0;
          } else {
            await _paymentTransition.reverse().orCancel;
          }
        }
        on TickerCanceled { /* The screen was disposed during its transition. */ }
        if (mounted) setState(() {
          _checkingOut = false;
          _checkoutLines = null;
          _checkoutCompleter = null;
          _readyQr = null;
          _preparationError = null;
          _paymentRevealed = false;
        });
      }
    }
  }

  void _paymentPresentation(PaymentQrData? qr, String? error, bool reveal) {
    if (!mounted || !_checkingOut) return;
    setState(() {
      _readyQr = qr;
      _preparationError = _paymentRevealed ? null : error;
      if (reveal) _paymentRevealed = true;
    });
    if (reveal) {
      if (MediaQuery.disableAnimationsOf(context)) {
        _paymentTransition.value = 1;
      } else {
        unawaited(_paymentTransition.forward());
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final menu = _menu;
    final payment = _checkoutLines == null ? null : _LiveCheckoutSheet(
      key: _checkoutKey,
      api: _api,
      lines: _checkoutLines!,
      languageCode: widget.localization.language.code,
      initialOrder: _checkoutOrder,
      initialRemoveKey: _checkoutRemoveKey,
      initialAction: _staffAction,
      expectedAmount: _payTotal,
      paymentToken: _checkoutToken!,
      isActive: widget.isActive,
      qrSlotKey: _qrSlotKey,
      directQr: widget.embeddedV12,
      reveal: _paymentTransition,
      onPresentation: _paymentPresentation,
      onClose: (result) {
        final pending = _checkoutCompleter;
        if (pending != null && !pending.isCompleted) pending.complete(result);
      },
    );
    return Scaffold(
      backgroundColor: evilFrameless ? Colors.transparent : PublicPalette.paper,
      body: PublicPaper(
        child: SafeArea(
          child: Column(children: [
            if (!widget.embeddedV12) _header(),
            Expanded(child: Stack(fit: StackFit.expand, children: [
              PreparedViewLayers(controller: _paymentTransition, travelPixels: 0,
                first: _menuView(menu), second: payment),
              if (!widget.embeddedV12) Positioned.fill(child: IgnorePointer(child: ExcludeSemantics(
                child: QrTransition(fingerprint: _cartFingerprint,
                  paymentQr: _readyQr, reveal: _paymentTransition,
                  slotKey: _qrSlotKey, slotMotionPixels: preparedViewTravel)))),
            ])),
          ]),
        ),
      ),
    );
  }

  Widget _menuView(MenuCatalog? menu) => widget.embeddedV12 ? _v12MenuView(menu) : LayoutBuilder(builder: (_, constraints) =>
    constraints.maxWidth >= 700
      ? _tabletMenu(menu, constraints.maxWidth)
      : _mobileMenu(menu));

  String _v12Copy(String en, String ru, String vi) => switch(widget.localization.language) {
    AppLanguage.en => en, AppLanguage.ru => ru, AppLanguage.vi => vi,
  };

  Widget _v12MenuView(MenuCatalog? menu) => LayoutBuilder(builder: (context, limits) {
    final wide = v12WideOrder(limits.maxWidth);
    final language = widget.localization.language.code;
    final enabledGroups = menu?.groups.where((g) => g.items.any((i) => i.enabled)).toList()
      ?? const <MenuGroup>[];
    final groups = [...enabledGroups.where((g)=>g.id=='coworking'),
      ...enabledGroups.where((g)=>g.id!='coworking')];
    final menuWidth = wide ? limits.maxWidth-v12OrderSidebarWidth(limits.maxWidth)-49 : limits.maxWidth;
    // Size the grid from its own available space, excluding the fixed cart.
    // Retain the proven V12.4 column breakpoints.
    final columns = menuWidth >= 600 ? 3 : menuWidth >= 320 ? 2 : 1;
    const gap = 10.0;
    final cart = wide ? _v12CartHeading() : _v12CartBar();
    final cartAction = widget.v12ActionKey == null ? cart :
      V12ActionSlot(actionKey:widget.v12ActionKey!,child:cart);

    // Each heading and each product row is a lazy list entry. There are no
    // nested horizontal scrollers or pull-to-refresh gesture on V12.
    final rows = <(MenuGroup, List<_V12MenuEntry>?)>[];
    for (final group in groups) {
      rows.add((group, null));
      final entries=<_V12MenuEntry>[];
      for(final source in group.items.where((item)=>item.enabled)) {
        final item=_v12SimpleItem(source);
        final option=item.options.firstOrNull;
        if(option!=null&&option.id!='size') {
          for(final value in option.values) {
            entries.add(_V12MenuEntry(item:item,variant:value));
          }
        } else {
          entries.add(_V12MenuEntry(item:item));
        }
      }
      for (var i=0;i<entries.length;i+=columns) {
        rows.add((group,entries.sublist(i,min(i+columns,entries.length))));
      }
    }

    return V12OrderLayout(
      back:Row(mainAxisSize:MainAxisSize.min,children:[
        IconButton(key:const ValueKey('v12-menu-home'),onPressed:_back,
          tooltip:_v12Copy('Home','Главная','Trang chủ'),icon:const Icon(Icons.arrow_back,size:21),
          style:IconButton.styleFrom(minimumSize:const Size(44,44),
            shape:const RoundedRectangleBorder(),foregroundColor:PublicPalette.ink)),
        if(wide) Text(_v12Copy('Menu','Меню','Thực đơn'),style:_serif(22)
          .copyWith(fontWeight:FontWeight.w600,letterSpacing:-.6)),
      ]),
      order:cartAction,
      details:wide?_v12CartDetails():const SizedBox.shrink(),
      content:ScrollConfiguration(
        behavior:ScrollConfiguration.of(context).copyWith(dragDevices:{
          ...ScrollConfiguration.of(context).dragDevices,
          PointerDeviceKind.touch, PointerDeviceKind.mouse, PointerDeviceKind.stylus,
        }),
        child:ListView.builder(
          key:const ValueKey('menu-list'),controller:_menuScroll,
          primary:false, padding:const EdgeInsets.only(bottom:24),
          itemCount:rows.isEmpty?1:rows.length,
          itemBuilder:(context,index) {
            if(rows.isEmpty) return Padding(padding:const EdgeInsets.symmetric(vertical:20),
              child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
                Text(_error??(_loading?_v12Copy('Loading the live menu…','Загружаем меню…','Đang tải thực đơn…'):_copy('empty')),
                  style:_serif(15,color:PublicPalette.inkMuted)),
                if(!_loading)TextButton(onPressed:_load,child:Text(_copy('retry'))),
              ]));
            final (group, items)=rows[index];
            if(items==null) {
              return Padding(padding:EdgeInsets.only(top:index==0?12:24,bottom:4),
                child:Text(group.name.resolve(language),style:_serif(19)
                  .copyWith(fontWeight:FontWeight.w600,letterSpacing:-.4)));
            }
            return Padding(
              padding:const EdgeInsets.only(bottom:gap),
              child:IntrinsicHeight(child:Row(
                crossAxisAlignment:CrossAxisAlignment.stretch,children:[
                  for(var i=0;i<columns;i++) ...[
                    if(i>0) const SizedBox(width:gap),
                    Expanded(child:i<items.length
                      ? _v12Product(items[i]) : const SizedBox.shrink()),
                  ],
                ])));

          }),
      ));
  });

  Widget _v12Product(_V12MenuEntry entry) {
    final item=entry.item,variant=entry.variant;
    final lang=widget.localization.language.code;
    final option=item.options.firstOrNull;
    final quantity=_cart.where((line)=>line.item.id==item.id&&
      (variant==null||line.options[option?.id]==variant.id))
      .fold<int>(0,(sum,line)=>sum+line.quantity);
    final enabled=!_checkingOut&&!_editingItem;
    final id=variant==null?item.id:'${item.id}-${variant.id}';
    final price=item.inquiryOnly ? _v12Copy('Inquire ↗','Уточнить ↗','Liên hệ ↗') : variant!=null
      ? _v12Price(item.priceVnd+variant.priceDeltaVnd)+' VND'
      : option!=null&&option.id=='size'
        ? option.values.map((v)=>'${v.name.resolve(lang)} ${_v12Price(item.priceVnd+v.priceDeltaVnd)}').join(' · ')+' VND'
        : _v12Price(item.priceVnd)+' VND';
    return _V12ProductButton(
      key:ValueKey('v12-product-card-$id'),
      buttonKey:ValueKey('menu-item-$id'),
      name:variant?.name.resolve(lang)??item.nameFor(lang),
      price:quantity>0?'$price · ×$quantity':price,
      description:variant==null?item.descriptionFor(lang):null,
      selected:quantity>0,
      onPressed:enabled?()=>_addItem(item,directChoice:variant):null,
    );
  }

  Widget _v12CartHeading() {
    final count=_cart.fold<int>(0,(sum,line)=>sum+line.quantity);
    return Container(height:62,padding:const EdgeInsets.symmetric(horizontal:12),
      decoration:BoxDecoration(border:Border.all(color:PublicPalette.ink)),
      child:Row(children:[
        Expanded(child:Text(_v12Copy('Your order','Ваш заказ','Đơn hàng'),
          style:_serif(19).copyWith(fontWeight:FontWeight.w600,letterSpacing:-.4))),
        Text('$count',style:_serif(14).copyWith(fontWeight:FontWeight.w600)),
      ]));
  }

  Widget _v12CartDetails() {
    final language=widget.localization.language.code;
    final enabled=!_checkingOut&&!_editingItem;
    final active=_cart.isNotEmpty;
    final color=active?PublicPalette.paper:PublicPalette.inkMuted;
    return Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
      Expanded(child:_cart.isEmpty
        ? Center(child:Text(_v12Copy('Choose a drink','Выберите напиток','Chọn đồ uống'),
          textAlign:TextAlign.center,style:_serif(14,color:PublicPalette.inkMuted)))
        : ListView.separated(key:const ValueKey('v12-sidebar-cart-lines'),
          padding:const EdgeInsets.symmetric(vertical:6),
          itemCount:_cart.length,
          separatorBuilder:(_,_)=>const Divider(height:22,color:PublicPalette.rule),
          itemBuilder:(context,index){
            final line=_cart[index];
            return Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
              Text(line.item.nameFor(language),style:_serif(16).copyWith(fontWeight:FontWeight.w600)),
              if(line.options.isNotEmpty)...[
                const SizedBox(height:4),
                Text(line.label(language).substring(line.item.nameFor(language).length).replaceFirst(RegExp(r'^ · '),''),
                  style:_serif(12,color:PublicPalette.inkMuted,height:1.4)),
              ],
              const SizedBox(height:8),
              Row(children:[
                IconButton(key:ValueKey('v12-cart-minus-${line.key}'),tooltip:_copy('remove'),
                  onPressed:enabled?()=>unawaited(_tabletRemoveLine(line.key)):null,
                  style:IconButton.styleFrom(minimumSize:const Size(44,44),
                    side:const BorderSide(color:PublicPalette.rule),shape:const RoundedRectangleBorder()),
                  icon:const Icon(Icons.remove,size:17)),
                SizedBox(width:24,child:Text('${line.quantity}',textAlign:TextAlign.center,style:_serif(13))),
                IconButton(key:ValueKey('v12-cart-plus-${line.key}'),tooltip:_copy('add'),
                  onPressed:enabled&&line.quantity<20?()=>_tabletIncreaseLine(line.key):null,
                  style:IconButton.styleFrom(minimumSize:const Size(44,44),
                    side:const BorderSide(color:PublicPalette.rule),shape:const RoundedRectangleBorder()),
                  icon:const Icon(Icons.add,size:17)),
                const SizedBox(width:6),
                Expanded(child:Text(_money(line.total),maxLines:1,overflow:TextOverflow.ellipsis,
                  textAlign:TextAlign.right,style:_serif(12).copyWith(fontWeight:FontWeight.w500))),
              ]),
              if (_staff && line.drink) _cartFreeButtons(index, enabled),
            ]);
          })),
      const Divider(height:1,color:PublicPalette.rule),
      const SizedBox(height:16),
      Row(children:[
        Expanded(child:Text(_copy('total'),style:_serif(14,color:PublicPalette.inkMuted))),
        Text(_money(_payTotal),style:_serif(18).copyWith(fontWeight:FontWeight.w600)),
      ]),
      const SizedBox(height:12),
      if (_staff && active) _cartStaffActions(enabled) else
      SizedBox(height:56,child:TextButton(key:const ValueKey('menu-pay'),
        onPressed:active&&enabled?()=>_checkout():null,
        style:TextButton.styleFrom(backgroundColor:active?PublicPalette.ink:PublicPalette.paper,
          disabledBackgroundColor:PublicPalette.paper,foregroundColor:color,
          side:BorderSide(color:active?PublicPalette.ink:PublicPalette.rule),
          shape:const RoundedRectangleBorder(),padding:const EdgeInsets.symmetric(horizontal:16)),
        child:Row(children:[
          Expanded(child:Text(_v12Copy('Pay','Оплатить','Thanh toán'),style:_serif(16,color:color)
            .copyWith(fontWeight:FontWeight.w600))),
          Icon(Icons.arrow_forward,size:18,color:color),
        ]))),
    ]);
  }

  Widget _v12CartBar() {
    final count=_cart.fold<int>(0,(sum,line)=>sum+line.quantity);
    final active=_cart.isNotEmpty;
    final color=active?PublicPalette.paper:PublicPalette.ink;
    return SizedBox(height:62,width:double.infinity,child:TextButton(
      key:const ValueKey('menu-pay'),onPressed:active&&!_checkingOut&&!_editingItem?()=>_checkout():null,
      style:TextButton.styleFrom(
        foregroundColor:color,disabledForegroundColor:PublicPalette.ink,
        backgroundColor:active?PublicPalette.ink:PublicPalette.paper,
        disabledBackgroundColor:PublicPalette.paper,
        side:const BorderSide(color:PublicPalette.ink),
        padding:const EdgeInsets.symmetric(horizontal:10),shape:const RoundedRectangleBorder()),
      child:Row(children:[
        Expanded(child:Column(mainAxisAlignment:MainAxisAlignment.center,
          crossAxisAlignment:CrossAxisAlignment.start,children:[
            Text(_v12Copy('Your order','Ваш заказ','Đơn hàng'),maxLines:1,overflow:TextOverflow.ellipsis,
              style:_serif(15,color:color).copyWith(fontWeight:FontWeight.w600)),
            if(count>0)Text('$count '+_v12Copy('items','поз.','món'),
              maxLines:1,overflow:TextOverflow.ellipsis,style:_serif(11,color:color)),
          ])),
        const SizedBox(width:8),
        Text(_money(_payTotal),style:_serif(14,color:color).copyWith(fontWeight:FontWeight.w600)),
        const SizedBox(width:6),Icon(Icons.arrow_forward,color:color,size:16),
      ])));
  }

  Widget _mobileMenu(MenuCatalog? menu) => Column(children: [
    _cartBar(),
    Expanded(child: PreparedViewMotion(
      visibility: ReverseAnimation(_paymentTransition.drive(
        CurveTween(curve: preparedViewCurve))),
      travelPixels: 26,
      child: RefreshIndicator(
      color: PublicPalette.ink,
      onRefresh: _checkingOut ? () async {} : _load,
      child: ListView(
        key: const ValueKey('menu-list'),
        controller: _menuScroll,
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(evilFrameless ? 16 : 18, 24, evilFrameless ? 16 : 18, 56),
        children: [
          Text(_copy('title'), style: evilFrameless ? GoldInlay.engraved(context, _serif(30)) : _serif(44)),
          const SizedBox(height: 6),
          Text(_copy('subtitle'), style: _serif(16,
            color: PublicPalette.inkMuted, height: 1.35)),
          const SizedBox(height: 22),
          if (_error != null) _errorBox(_error!),
          if (_preparationError != null) ...[
            _errorBox(_preparationError!),
            TextButton(key: const ValueKey('prepare-payment-retry'),
              onPressed: () => _checkoutKey.currentState?._syncPayment(),
              child: Text(_copy('retry'))),
          ],
          if (_loading && menu == null)
            const Padding(padding: EdgeInsets.symmetric(vertical: 48),
              child: Center(child: CircularProgressIndicator(color: PublicPalette.ink)))
          else if (menu == null || menu.groups.isEmpty) _empty()
          else for (final group in menu.groups) ...[
            _group(group), const SizedBox(height: 24),
          ],
        ],
      ),
    ))),
  ]);

  Widget _header() => MenuHeader(localization: widget.localization,
    onBack: _back, payment: _checkingOut);

  void _back() {
    if (_checkingOut) { _checkoutKey.currentState?._close(); }
    else { widget.onBack(); }
  }

  Widget _group(MenuGroup group) {
    final items = group.items
        .where((item) => item.enabled)
        .toList(growable: false);
    if (items.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.only(bottom: 8),
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: evilFrameless ? PublicPalette.rule : PublicPalette.ink)),
          ),
          child: Text(
            group.name.resolve(widget.localization.language.code).toUpperCase(),
            style: _mono(evilFrameless ? 11 : 12, color: evilFrameless ? GoldInlay.small : PublicPalette.ink),
          ),
        ),
        for (final item in items) _item(item),
      ],
    );
  }

  Future<void> _removeItem(MenuItem item) async {
    if (_checkingOut || _editingItem) return;
    final variants = _cart.where((line) => line.item.id == item.id).toList();
    if (variants.isEmpty) return;
    String? key = variants.length == 1 ? variants.first.key : null;
    if (variants.length > 1) {
      setState(() => _editingItem = true);
      var closing = false;
      void finish(BuildContext sheetContext, [String? selection]) {
        if (closing) return;
        closing = true;
        Navigator.of(sheetContext).pop(selection);
      }
      key = await _showMenuSheet<String>(context, builder: (context) => _MenuSheetBody(
        onDismiss: () => finish(context),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(_copy('choose_remove'), style: _serif(28)),
          const SizedBox(height: 16),
          for (final line in variants) TextButton(
            key: ValueKey('menu-remove-variant-${line.key}'),
            style: TextButton.styleFrom(foregroundColor: PublicPalette.ink,
              padding: const EdgeInsets.symmetric(vertical: 18)).copyWith(overlayColor: _menuInkOverlay),
            onPressed: () => finish(context, line.key),
            child: Text('${line.label(widget.localization.language.code)} × ${line.quantity}',
              style: _serif(19))),
          TextButton(onPressed: () => finish(context),
            child: Text(_copy('cancel'), style: _mono(11))),
        ])));
      if (!mounted) return;
      setState(() => _editingItem = false);
    }
    if (key == null || !mounted) return;
    if (_pendingOrder != null || _paymentToken != null) {
      await _checkout(removeKey: key);
      return;
    }
    final index = _cart.indexWhere((line) => line.key == key);
    if (index < 0) return;
    setState(() {
      final line = _cart[index];
      if (line.quantity == 1) { _cart.removeAt(index); }
      else { _cart[index] = line.copyWith(quantity: line.quantity - 1); }
    });
  }

  Widget _item(MenuItem item) {
    final language = widget.localization.language.code;
    final quantity = _cart.where((line) => line.item.id == item.id)
      .fold(0, (sum, line) => sum + line.quantity);
    final enabled = !_checkingOut && !_editingItem;
    final add = Semantics(button: true, selected: quantity > 0, enabled: enabled,
      hint: item.hasOptions ? _copy('customize') : _copy('add'),
      child: InkWell(key: ValueKey('menu-item-${item.id}'),
        onTap: enabled ? () => _addItem(item) : null,
        overlayColor: _menuInkOverlay,
        mouseCursor: WidgetStateMouseCursor.clickable,
        hoverDuration: const Duration(milliseconds: 150),
        child: Container(constraints: const BoxConstraints(minHeight: 72),
          width: double.infinity,
          padding: EdgeInsets.fromLTRB(quantity > 0 ? 12 : 0, 18, 8, 18),
          child: evilFrameless ? Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${item.nameFor(language)}${quantity > 0 ? ' × $quantity' : ''}', style: _serif(19, height: 1.2)),
              if (item.descriptionFor(language) case final description?) ...[
                const SizedBox(height: 5),
                Text(description, style: _serif(13, color: PublicPalette.inkMuted, height: 1.35)),
              ],
            ])),
            const SizedBox(width: 10),
            SizedBox(width: 88, child: Text(item.inquiryOnly ? _v12Copy('Inquire','Уточнить','Liên hệ') : item.hasVariablePrice
              ? '${_copy('from')} ${_money(item.priceVnd)}' : _money(item.priceVnd),
              textAlign: TextAlign.right, style: _serif(13, color: GoldInlay.small))),
          ]) : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${item.nameFor(language)}${quantity > 0 ? ' × $quantity' : ''}', style: _serif(25)),
            if (item.descriptionFor(language) case final description?) ...[
              const SizedBox(height: 5),
              Text(description, style: _serif(15, color: PublicPalette.inkMuted, height: 1.3)),
            ],
            const SizedBox(height: 8),
            Text(item.inquiryOnly ? _v12Copy('Inquire','Уточнить','Liên hệ') : item.hasVariablePrice
              ? '${_copy('from').toUpperCase()} ${_money(item.priceVnd)}'
              : _money(item.priceVnd), style: _mono(12)),
          ]))));
    final surface = Material(
      key: ValueKey('menu-item-surface-${item.id}'),
      color: quantity > 0 ? (evilFrameless ? const Color(0x09FFFFFF) : const Color(0x0F1C1C1A)) : Colors.transparent,
      animationDuration: const Duration(milliseconds: 150),
      borderRadius: BorderRadius.zero,
      clipBehavior: Clip.antiAlias,
      child: add,
    );
    return Container(
      decoration: evilFrameless ? const BoxDecoration(border: Border(bottom: BorderSide(color: PublicPalette.rule))) : null,
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(flex: 7, child: surface),
            if (quantity > 0)
              Expanded(flex: 3, child: _MenuRemoveAction(
                key: ValueKey('menu-remove-${item.id}'),
                label: _copy('remove'),
                onPressed: enabled ? () => _removeItem(item) : null,
              )),
          ],
        ),
      ),
    );
  }

  Widget _cartBar() => SizedBox(height: 56, width: double.infinity,
    child: TweenAnimationBuilder<Color?>(
      duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero
        : const Duration(milliseconds: 350),
      tween: ColorTween(end: _cart.isNotEmpty ? PublicPalette.ink : widget.embeddedV12 ? PublicPalette.paper : PublicPalette.paperDeep),
      builder: (context, color, child) => Material(color: color, shape: widget.embeddedV12 ? const RoundedRectangleBorder(side:BorderSide(color:PublicPalette.ink)) : null, child: child),
      child: GestureDetector(key: const ValueKey('menu-pay-bar'),
        behavior: HitTestBehavior.opaque,
        onHorizontalDragStart: (_) => _cartSwipeDistance = 0,
        onHorizontalDragUpdate: (details) => _cartSwipeDistance += details.primaryDelta ?? 0,
        onHorizontalDragEnd: (details) {
          if (_cartSwipeDistance < -35 || (details.primaryVelocity ?? 0) < -250) {
            unawaited(_checkout());
          }
        },
        child: TextButton(key: const ValueKey('menu-pay'),
          onPressed: _checkingOut || _editingItem || _cart.isEmpty
            ? null : () => _checkout(),
          style: TextButton.styleFrom(
            foregroundColor: PublicPalette.paperLift,
            disabledForegroundColor: _cart.isNotEmpty ? PublicPalette.paperLift : PublicPalette.inkMuted,
            padding: EdgeInsets.zero, shape: const RoundedRectangleBorder())
            .copyWith(overlayColor: _menuPaperOverlay),
          child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            AnimatedSwitcher(duration: MediaQuery.disableAnimationsOf(context)
                ? Duration.zero : const Duration(milliseconds: 350),
              child: Text('${_copy('pay')}: ${_money(_payTotal)}', key: ValueKey(_payTotal),
                style: _mono(14, color: _cart.isNotEmpty
                  ? PublicPalette.paperLift : PublicPalette.inkMuted))),
            if (_checkingOut && !_paymentRevealed && _preparationError == null) ...[
              const SizedBox(width: 8),
              Text('…', style: _mono(14, color: PublicPalette.paperLift)),
            ],
          ])))));

  Widget _empty() => Container(
    padding: const EdgeInsets.all(24),
    decoration: BoxDecoration(border: Border.all(color: PublicPalette.ink)),
    child: Text(_copy('empty'), style: _serif(20)),
  );

  Widget _errorBox(String message) => Container(
    margin: const EdgeInsets.only(bottom: 18),
    padding: const EdgeInsets.all(13),
    decoration: BoxDecoration(border: Border.all(color: PublicPalette.ink)),
    child: Text(message, style: _mono(10.5, height: 1.35)),
  );
}

String _v12Price(int amount) => amount<1000000&&amount%1000==0
    ? '${amount~/1000}k' : _money(amount).replaceFirst(' VND','');

MenuItem _v12SimpleItem(MenuItem item) {
  final options=<MenuOptionGroup>[];
  for(final option in item.options) {
    if(!option.isSingle||option.values.isEmpty) continue;
    if(option.id=='size') {
      final values=option.values.take(2).toList(growable:false);
      options.add(MenuOptionGroup(id:option.id,type:option.type,name:option.name,
        required:true,defaultChoice:values.any((v)=>v.id==option.defaultChoice)
          ?option.defaultChoice:values.first.id,values:values));
      break;
    }
    if((item.id=='beverage'&&option.id=='drink')||
       (item.id=='energy-drink'&&option.id=='brand')) {
      options.add(option);
      break;
    }
  }
  return MenuItem(id:item.id,name:item.name,priceVnd:item.priceVnd,
    enabled:item.enabled,description:item.description,options:options);
}

class _V12MenuEntry {
  const _V12MenuEntry({required this.item,this.variant});
  final MenuItem item;
  final MenuOptionValue? variant;
}

class _V12ChoicePicker extends StatefulWidget {
  const _V12ChoicePicker({required this.item,required this.option,
    required this.language,required this.title,required this.instruction,
    required this.cancelLabel,required this.onChoose});
  final MenuItem item;
  final MenuOptionGroup option;
  final String language,title,instruction,cancelLabel;
  final ValueChanged<MenuOptionValue> onChoose;

  @override
  State<_V12ChoicePicker> createState()=>_V12ChoicePickerState();
}

class _V12ChoicePickerState extends State<_V12ChoicePicker> {
  bool _closing=false;
  void _choose(MenuOptionValue value) {
    if(_closing) return;
    setState(()=>_closing=true);
    widget.onChoose(value);
  }
  void _cancel() {
    if(_closing) return;
    setState(()=>_closing=true);
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context)=>SafeArea(top:false,
    child:SingleChildScrollView(
      padding:const EdgeInsets.fromLTRB(20,16,20,24),
      child:Column(mainAxisSize:MainAxisSize.min,crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        Row(children:[
          Expanded(child:Text(widget.item.nameFor(widget.language),
            style:_serif(24,height:1.2).copyWith(fontWeight:FontWeight.w600,letterSpacing:-.6))),
          IconButton(tooltip:widget.cancelLabel,onPressed:_closing?null:_cancel,
            icon:const Icon(Icons.close,size:22)),
        ]),
        const SizedBox(height:4),
        Text(widget.title,style:_serif(15).copyWith(fontWeight:FontWeight.w600)),
        const SizedBox(height:4),
        Text(widget.instruction,style:_serif(13,color:PublicPalette.inkMuted)),
        const SizedBox(height:18),
        if(widget.option.values.length<=2)
          IntrinsicHeight(child:Row(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
            for(var i=0;i<widget.option.values.length;i++)...[
              if(i>0) const SizedBox(width:12),
              Expanded(child:_choice(widget.option.values[i])),
            ],
          ]))
        else
          for(final value in widget.option.values)...[_choice(value),const SizedBox(height:8)],
      ]),
    ));

  Widget _choice(MenuOptionValue value)=>_V12ProductButton(
    key:ValueKey('v12-choice-${widget.option.id}-${value.id}'),
    buttonKey:ValueKey('v12-option-${widget.option.id}-${value.id}'),
    name:value.name.resolve(widget.language),
    price:_money(widget.item.priceVnd+value.priceDeltaVnd),
    description:null,selected:false,onPressed:_closing?null:()=>_choose(value));
}

class _ConfiguredItem {
  const _ConfiguredItem({required this.options, required this.unitPriceVnd});

  final Map<String, dynamic> options;
  final int unitPriceVnd;
}

class _ItemOptionsSheet extends StatefulWidget {
  const _ItemOptionsSheet({
    required this.item,
    required this.languageCode,
    required this.addLabel,
    required this.cancelLabel,
    this.initialSize,
  });

  final MenuItem item;
  final String languageCode;
  final String addLabel;
  final String cancelLabel;
  final String? initialSize;

  @override
  State<_ItemOptionsSheet> createState() => _ItemOptionsSheetState();
}

class _ItemOptionsSheetState extends State<_ItemOptionsSheet> {
  late final Map<String, dynamic> _selected;
  bool _closing = false;

  void _finish([_ConfiguredItem? configured]) {
    if (_closing) return;
    setState(() => _closing = true);
    Navigator.of(context).pop(configured);
  }

  @override
  void initState() {
    super.initState();
    _selected = <String, dynamic>{};
    for (final option in widget.item.options) {
      if (option.id == 'size' && option.isSingle && option.values.any((v) => v.id == widget.initialSize)) {
        _selected[option.id] = widget.initialSize;
      } else if (option.isDots) {
        _selected[option.id] = option.defaultDots;
      } else if (option.isSingle && option.defaultChoice != null) {
        _selected[option.id] = option.defaultChoice;
      } else if (option.isMultiple) {
        _selected[option.id] = <String>[];
      }
    }
  }

  bool get _valid {
    for (final option in widget.item.options) {
      if (option.isSingle && option.required) {
        final value = _selected[option.id]?.toString() ?? '';
        if (value.isEmpty) return false;
      }
    }
    return true;
  }

  int get _unitPrice {
    var total = widget.item.priceVnd;
    for (final option in widget.item.options) {
      if (option.isDots) {
        final value = _selected[option.id] is int
            ? _selected[option.id] as int
            : option.defaultDots;
        total += (value - option.min) * option.pricePerStepVnd;
        continue;
      }
      if (option.isSingle) {
        final selected = _selected[option.id]?.toString();
        if (selected == null) continue;
        for (final value in option.values) {
          if (value.id == selected) {
            total += value.priceDeltaVnd;
            break;
          }
        }
        continue;
      }
      final selected = _selected[option.id];
      if (selected is List) {
        for (final raw in selected) {
          for (final value in option.values) {
            if (value.id == raw.toString()) {
              total += value.priceDeltaVnd;
              break;
            }
          }
        }
      }
    }
    return total;
  }

  @override
  Widget build(BuildContext context) {
    return _MenuSheetBody(
      onDismiss: () => _finish(),
      dismissible: !_closing,
      child: AbsorbPointer(absorbing: _closing, child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            widget.item.nameFor(widget.languageCode).toUpperCase(),
            style: _mono(12),
          ),
          const SizedBox(height: 6),
          Text(_money(_unitPrice), style: _serif(25)),
          const SizedBox(height: 18),
          for (final option in widget.item.options) ...[
            _option(option),
            const SizedBox(height: 18),
          ],
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () => _finish(),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: PublicPalette.ink,
                    side: const BorderSide(color: PublicPalette.ink),
                    minimumSize: const Size.fromHeight(48),
                    shape: const RoundedRectangleBorder(),
                  ).copyWith(overlayColor: _menuInkOverlay),
                  child: Text(
                    widget.cancelLabel.toUpperCase(),
                    style: _mono(9),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton(
                  onPressed: !_valid || _closing
                      ? null
                      : () => _finish(
                          _ConfiguredItem(
                            options: _normalizedSelection(),
                            unitPriceVnd: _unitPrice,
                          ),
                        ),
                  style: FilledButton.styleFrom(
                    backgroundColor: PublicPalette.ink,
                    foregroundColor: PublicPalette.paperLift,
                    minimumSize: const Size.fromHeight(48),
                    shape: const RoundedRectangleBorder(),
                  ).copyWith(overlayColor: _menuPaperOverlay),
                  child: Text(
                    widget.addLabel.toUpperCase(),
                    style: _mono(9, color: PublicPalette.paperLift),
                  ),
                ),
              ),
            ],
          ),
        ],
      )),
    );
  }

  Map<String, dynamic> _normalizedSelection() {
    final result = <String, dynamic>{};
    for (final option in widget.item.options) {
      final value = _selected[option.id];
      if (option.isMultiple) {
        final selected = value is List
            ? value.map((entry) => entry.toString()).toList(growable: false)
            : const <String>[];
        result[option.id] = selected;
      } else if (value != null) {
        result[option.id] = value;
      }
    }
    return result;
  }

  Widget _option(MenuOptionGroup option) {
    final title = option.name.resolve(widget.languageCode).toUpperCase();
    if (option.isDots) {
      final selected =
          (_selected[option.id] is int
                  ? _selected[option.id] as int
                  : option.defaultDots)
              .clamp(option.min, option.max);
      final steps = option.max - option.min;

      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(title, style: _mono(10))),
              Text('$selected', style: _mono(11)),
              if (option.pricePerStepVnd > 0) ...[
                const SizedBox(width: 8),
                Text(
                  '· +${_money(option.pricePerStepVnd)} / +1',
                  style: _mono(8.5, color: PublicPalette.inkMuted),
                ),
              ],
            ],
          ),
          const SizedBox(height: 8),
          SliderTheme(
            data: SliderTheme.of(context).copyWith(
              trackHeight: 5,
              activeTrackColor: PublicPalette.ink,
              inactiveTrackColor: PublicPalette.rule,
              thumbColor: PublicPalette.ink,
              overlayColor: PublicPalette.ink.withOpacity(0.08),
              thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 11),
              overlayShape: const RoundSliderOverlayShape(overlayRadius: 24),
              tickMarkShape: const RoundSliderTickMarkShape(
                tickMarkRadius: 2.5,
              ),
              activeTickMarkColor: PublicPalette.paper,
              inactiveTickMarkColor: PublicPalette.ink,
              showValueIndicator: ShowValueIndicator.never,
            ),
            child: Slider(
              value: selected.toDouble(),
              min: option.min.toDouble(),
              max: option.max.toDouble(),
              divisions: steps > 0 ? steps : null,
              onChanged: steps <= 0
                  ? null
                  : (next) =>
                        setState(() => _selected[option.id] = next.round()),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            child: Row(
              children: [
                for (var value = option.min; value <= option.max; value++)
                  Expanded(
                    child: Text(
                      '$value',
                      textAlign: value == option.min
                          ? TextAlign.left
                          : value == option.max
                          ? TextAlign.right
                          : TextAlign.center,
                      style: _mono(9, color: PublicPalette.inkMuted),
                    ),
                  ),
              ],
            ),
          ),
        ],
      );
    }

    if (option.isSingle) {
      final selected = _selected[option.id]?.toString();
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: _mono(10)),
          const SizedBox(height: 5),
          for (final value in option.values)
            RadioListTile<String>(
              value: value.id,
              groupValue: selected,
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: Row(
                children: [
                  Expanded(
                    child: Text(
                      value.name.resolve(widget.languageCode),
                      style: _serif(17),
                    ),
                  ),
                  if (value.priceDeltaVnd > 0)
                    Text('+${_money(value.priceDeltaVnd)}', style: _mono(9)),
                ],
              ),
              onChanged: (next) => setState(() => _selected[option.id] = next),
            ),
        ],
      );
    }

    final selected =
        (_selected[option.id] as List?)?.cast<String>() ?? <String>[];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: _mono(10)),
        const SizedBox(height: 5),
        for (final value in option.values)
          CheckboxListTile(
            value: selected.contains(value.id),
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Row(
              children: [
                Expanded(
                  child: Text(
                    value.name.resolve(widget.languageCode),
                    style: _serif(17),
                  ),
                ),
                if (value.priceDeltaVnd > 0)
                  Text('+${_money(value.priceDeltaVnd)}', style: _mono(9)),
              ],
            ),
            onChanged: (checked) {
              final next = [...selected];
              if (checked == true) {
                if (!next.contains(value.id)) next.add(value.id);
              } else {
                next.remove(value.id);
              }
              setState(() => _selected[option.id] = next);
            },
          ),
      ],
    );
  }
}

/// A real keyboard-accessible Material button with a restrained press scale.
/// The button's own pressed state is canceled when the user begins scrolling.
class _V12ProductButton extends StatefulWidget {
  const _V12ProductButton({super.key,required this.buttonKey,required this.name,
    required this.price,required this.description,required this.selected,
    required this.onPressed});
  final Key buttonKey;
  final String name,price;
  final String? description;
  final bool selected;
  final VoidCallback? onPressed;

  @override
  State<_V12ProductButton> createState()=>_V12ProductButtonState();
}

class _V12ProductButtonState extends State<_V12ProductButton> {
  final _states=WidgetStatesController();
  bool _pressed=false;

  @override
  void initState() {
    super.initState();
    _states.addListener(_syncPress);
  }

  void _syncPress() {
    void update() {
      if (!mounted) return;
      final pressed=_states.value.contains(WidgetState.pressed);
      if (pressed!=_pressed) setState(()=>_pressed=pressed);
    }
    // A Material button may update its controller while rebuilding (e.g.
    // when a customization sheet disables it). Never mark an ancestor
    // dirty during that build; synchronize its press state after the frame.
    if (SchedulerBinding.instance.schedulerPhase==SchedulerPhase.persistentCallbacks) {
      WidgetsBinding.instance.addPostFrameCallback((_)=>update());
    } else {
      update();
    }
  }

  @override
  void dispose() {
    _states.removeListener(_syncPress);
    _states.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final background=widget.selected?PublicPalette.ink:PublicPalette.paper;
    final foreground=widget.selected?PublicPalette.paper:PublicPalette.ink;
    final muted=widget.selected?const Color(0xFF333333):PublicPalette.inkMuted;
    final reduceMotion=MediaQuery.disableAnimationsOf(context);
    return AnimatedScale(
      scale: !reduceMotion && _pressed ? 0.97 : 1.0,
      duration:reduceMotion?Duration.zero:const Duration(milliseconds:100),
      curve:Curves.easeOutCubic,
      child:TextButton(
        key:widget.buttonKey,
        statesController:_states,
        onPressed:widget.onPressed,
        style:TextButton.styleFrom(
          minimumSize:const Size(0,104),
          padding:const EdgeInsets.symmetric(horizontal:12,vertical:14),
          backgroundColor:background,disabledBackgroundColor:background,
          foregroundColor:foreground,disabledForegroundColor:foreground,
          overlayColor:foreground.withValues(alpha:.10),
          shape:const RoundedRectangleBorder(),
          side:BorderSide(color:widget.selected?PublicPalette.ink:PublicPalette.rule),
          tapTargetSize:MaterialTapTargetSize.shrinkWrap,
          visualDensity:VisualDensity.standard,
          animationDuration:const Duration(milliseconds:100),
        ),
        child:Column(mainAxisSize:MainAxisSize.min,mainAxisAlignment:MainAxisAlignment.center,
          crossAxisAlignment:CrossAxisAlignment.stretch,children:[
            Text(widget.name,textAlign:TextAlign.center,style:_serif(18,height:1.22,color:foreground)
              .copyWith(fontWeight:FontWeight.w600,letterSpacing:-.35)),
            const SizedBox(height:7),
            Text(widget.price,textAlign:TextAlign.center,
              style:_serif(13,height:1.3,color:muted)),
            if(widget.description?.isNotEmpty==true)...[
              const SizedBox(height:5),
              Text(widget.description!,textAlign:TextAlign.center,
                style:_serif(11,height:1.3,color:muted)),
            ],
          ]),
      ),
    );
  }
}

class _CartLine {
  const _CartLine({
    required this.item,
    required this.drink,
    this.freeQuantity = 0,
    required this.quantity,
    required this.unitPriceVnd,
    required this.options,
  });

  final MenuItem item;
  final int quantity;
  final int unitPriceVnd;
  final Map<String, dynamic> options;

  String get key => _selectionKey(item.id, options);
  final bool drink;
  final int freeQuantity;
  int get total => unitPriceVnd * (quantity - freeQuantity);
  MenuCartRequestLine get request => MenuCartRequestLine(
    itemId: item.id,
    quantity: quantity,
    freeQuantity: freeQuantity,
    options: options,
  );

  _CartLine copyWith({int? quantity, int? unitPriceVnd, int? freeQuantity}) => _CartLine(
    item: item,
    drink: drink,
    freeQuantity: min(freeQuantity ?? this.freeQuantity, quantity ?? this.quantity),
    quantity: quantity ?? this.quantity,
    unitPriceVnd: unitPriceVnd ?? this.unitPriceVnd,
    options: options,
  );

  String label(String languageCode) {
    final parts = <String>[];
    for (final option in item.options) {
      final selected = options[option.id];
      if (option.isDots) {
        final value = selected is int ? selected : option.defaultDots;
        parts.add('${option.name.resolve(languageCode)} $value/${option.max}');
      } else if (option.isSingle) {
        final id = selected?.toString();
        if (id == null) continue;
        final value = option.values
            .where((entry) => entry.id == id)
            .firstOrNull;
        if (value != null) parts.add(value.name.resolve(languageCode));
      } else if (option.isMultiple && selected is List) {
        for (final raw in selected) {
          final value = option.values
              .where((entry) => entry.id == raw.toString())
              .firstOrNull;
          if (value != null) parts.add(value.name.resolve(languageCode));
        }
      }
    }
    final base = item.nameFor(languageCode);
    return parts.isEmpty ? base : '$base · ${parts.join(' · ')}';
  }
}

extension _FirstOrNull<T> on Iterable<T> {
  T? get firstOrNull {
    final iterator = this.iterator;
    return iterator.moveNext() ? iterator.current : null;
  }
}

String _selectionKey(String itemId, Map<String, dynamic> options) {
  dynamic canonical(Object? value) {
    if (value is Map) {
      final keys = value.keys.map((key) => key.toString()).toList()..sort();
      return {for (final key in keys) key: canonical(value[key])};
    }
    if (value is List) {
      return value.map(canonical).toList(growable: false);
    }
    return value;
  }

  return '$itemId:${jsonEncode(canonical(options))}';
}

const _menuCopy = <String, Map<String, String>>{
  'en': {
    'return_menu': 'MENU',
    'pay': 'PAY',
    'your_cart': 'Your cart',
    'remove': 'Remove',
    'choose_remove': 'Remove one drink',
    'pay_now': 'Pay',
    'loading_promos': 'Loading promos…',
    'preparing_payment': 'Preparing your QR…',
    'updating_payment': 'Updating your QR…',
    'retry': 'Retry',
    'refresh_payment': 'New payment QR',
    'promo_unavailable':
        'This promo is no longer eligible. Choose another promo or continue without one.',
    'uses_left': 'uses left',
    'payment_changed':
        'The payment changed. Refresh the cart to see the current amount.',
    'title': 'MENU',
    'subtitle':
        'Add anything you want, choose quantities, then pay for the whole cart with one QR or cash.',
    'back': 'BACK',
    'add': 'ADD',
    'cart': 'CART',
    'checkout': 'CHECKOUT',
    'customize': 'SETTINGS',
    'add_to_cart': 'ADD TO CART',
    'from': 'from',
    'total': 'Total',
    'cancel': 'Cancel',
    'your_promos': 'Your promos',
    'use_promo': 'Use promo',
    'without_promo': 'Pay without promo',
    'empty': 'The menu is being prepared.',
    'load_error': 'Could not load the menu.',
    'payment_error': 'Could not create the payment.',
    'payment_title': 'PAY HERE',
    'payment_confirmed': '✓ PAYMENT CONFIRMED',
    'payment_expired': 'PAYMENT EXPIRED',
    'subtotal': 'Subtotal',
    'promo': 'Promo',
    'transfer_reference': 'Transfer reference',
    'waiting_bank': 'Waiting for staff to confirm the bank payment…',
    'staff_only': 'STAFF ONLY · Verify received payment',
    'staff_confirm_cash': 'Confirm cash',
    'staff_confirm_qr': 'Confirm QR',
    'free': 'Free',
    'undo_free': 'Undo',
    'record_free': 'Record free drinks',
    'free_saved': 'Free drinks recorded',
    'show_qr': 'Show QR',
    'admin_required': 'Sign in as an admin to record free drinks.',
    'pay_cash': 'Pay cash',
    'cash_title': 'Pay cash at counter',
    'cash_instruction':
        'Please pay the total in cash at the counter. Staff will confirm your order here.',
    'waiting_cash': 'Waiting for staff to confirm the cash payment…',
    'pay_qr': 'Pay by QR instead',
    'payment_thanks': 'Thank you. Your whole order is confirmed.',
    'payment_thanks_promo':
        'Thank you. Your whole order is confirmed and your promo was used.',
    'payment_inactive':
        'This payment request is no longer active. Any reserved promo has been returned to your account.',
    'close': 'Close',
    'cancel_view': 'Close',
  },
  'ru': {
    'return_menu': 'МЕНЮ',
    'pay': 'ОПЛАТИТЬ',
    'your_cart': 'Ваша корзина',
    'remove': 'Удалить',
    'choose_remove': 'Убрать один напиток',
    'pay_now': 'Оплатить',
    'loading_promos': 'Загружаем промо…',
    'preparing_payment': 'Создаём QR…',
    'updating_payment': 'Обновляем QR…',
    'retry': 'Повторить',
    'refresh_payment': 'Новый QR для оплаты',
    'promo_unavailable':
        'Это промо больше не подходит. Выберите другое или продолжите без промо.',
    'uses_left': 'осталось использований',
    'payment_changed':
        'Платёж изменился. Обновите корзину, чтобы увидеть актуальную сумму.',
    'title': 'МЕНЮ',
    'subtitle':
        'Добавьте нужные товары, выберите количество и оплатите всю корзину одним QR или наличными.',
    'back': 'НАЗАД',
    'add': 'ДОБАВИТЬ',
    'cart': 'КОРЗИНА',
    'checkout': 'ОФОРМИТЬ',
    'customize': 'НАСТРОИТЬ',
    'add_to_cart': 'В КОРЗИНУ',
    'from': 'от',
    'total': 'Итого',
    'cancel': 'Отмена',
    'your_promos': 'Ваши промо',
    'use_promo': 'Использовать',
    'without_promo': 'Без промо',
    'empty': 'Меню готовится.',
    'load_error': 'Не удалось загрузить меню.',
    'payment_error': 'Не удалось создать платёж.',
    'payment_title': 'ОПЛАТА',
    'payment_confirmed': '✓ ОПЛАТА ПОДТВЕРЖДЕНА',
    'payment_expired': 'ВРЕМЯ ОПЛАТЫ ИСТЕКЛО',
    'subtotal': 'Сумма',
    'promo': 'Промо',
    'transfer_reference': 'Назначение перевода',
    'waiting_bank': 'Ожидаем подтверждение банковского перевода сотрудником…',
    'staff_only': 'ТОЛЬКО ДЛЯ ПЕРСОНАЛА · Проверьте оплату',
    'staff_confirm_cash': 'Наличные приняты',
    'staff_confirm_qr': 'QR оплачен',
    'free': 'Бесплатно',
    'undo_free': 'Отменить',
    'record_free': 'Записать бесплатные напитки',
    'free_saved': 'Бесплатные напитки записаны',
    'show_qr': 'Показать QR',
    'admin_required': 'Войдите как администратор для записи бесплатных напитков.',
    'pay_cash': 'Оплатить наличными',
    'cash_title': 'Оплата наличными',
    'cash_instruction':
        'Оплатите итоговую сумму наличными на стойке. Сотрудник подтвердит заказ здесь.',
    'waiting_cash': 'Ожидаем подтверждение оплаты наличными сотрудником…',
    'pay_qr': 'Оплатить по QR',
    'payment_thanks': 'Спасибо. Ваш заказ подтверждён.',
    'payment_thanks_promo':
        'Спасибо. Ваш заказ подтверждён, промо использовано.',
    'payment_inactive':
        'Этот платёж больше не активен. Зарезервированное промо возвращено в ваш аккаунт.',
    'close': 'Закрыть',
    'cancel_view': 'Закрыть',
  },
  'vi': {
    'return_menu': 'THỰC ĐƠN',
    'pay': 'THANH TOÁN',
    'your_cart': 'Giỏ hàng của bạn',
    'remove': 'Xóa',
    'choose_remove': 'Bớt một đồ uống',
    'pay_now': 'Thanh toán',
    'loading_promos': 'Đang tải khuyến mãi…',
    'preparing_payment': 'Đang tạo mã QR…',
    'updating_payment': 'Đang cập nhật mã QR…',
    'retry': 'Thử lại',
    'refresh_payment': 'Mã QR thanh toán mới',
    'promo_unavailable':
        'Khuyến mãi này không còn áp dụng. Chọn khuyến mãi khác hoặc tiếp tục không dùng khuyến mãi.',
    'uses_left': 'lượt còn lại',
    'payment_changed':
        'Thanh toán đã thay đổi. Làm mới giỏ hàng để xem số tiền hiện tại.',
    'title': 'THỰC ĐƠN',
    'subtitle':
        'Thêm món, chọn số lượng rồi thanh toán toàn bộ giỏ hàng bằng một mã QR hoặc tiền mặt.',
    'back': 'QUAY LẠI',
    'add': 'THÊM',
    'cart': 'GIỎ HÀNG',
    'checkout': 'THANH TOÁN',
    'customize': 'TÙY CHỈNH',
    'add_to_cart': 'THÊM VÀO GIỎ',
    'from': 'từ',
    'total': 'Tổng',
    'cancel': 'Hủy',
    'your_promos': 'Khuyến mãi của bạn',
    'use_promo': 'Dùng khuyến mãi',
    'without_promo': 'Không dùng khuyến mãi',
    'empty': 'Thực đơn đang được chuẩn bị.',
    'load_error': 'Không thể tải thực đơn.',
    'payment_error': 'Không thể tạo thanh toán.',
    'payment_title': 'THANH TOÁN',
    'payment_confirmed': '✓ ĐÃ XÁC NHẬN THANH TOÁN',
    'payment_expired': 'YÊU CẦU THANH TOÁN ĐÃ HẾT HẠN',
    'subtotal': 'Tạm tính',
    'promo': 'Khuyến mãi',
    'transfer_reference': 'Nội dung chuyển khoản',
    'waiting_bank': 'Đang chờ nhân viên xác nhận chuyển khoản…',
    'staff_only': 'CHỈ NHÂN VIÊN · Kiểm tra đã nhận tiền',
    'staff_confirm_cash': 'Xác nhận tiền mặt',
    'staff_confirm_qr': 'Xác nhận QR',
    'free': 'Miễn phí',
    'undo_free': 'Hoàn tác',
    'record_free': 'Ghi nhận đồ uống miễn phí',
    'free_saved': 'Đã ghi nhận đồ uống miễn phí',
    'show_qr': 'Hiện mã QR',
    'admin_required': 'Đăng nhập quản trị để ghi nhận đồ uống miễn phí.',
    'pay_cash': 'Thanh toán tiền mặt',
    'cash_title': 'Trả tiền mặt tại quầy',
    'cash_instruction':
        'Vui lòng thanh toán tổng số tiền bằng tiền mặt tại quầy. Nhân viên sẽ xác nhận đơn hàng tại đây.',
    'waiting_cash': 'Đang chờ nhân viên xác nhận thanh toán tiền mặt…',
    'pay_qr': 'Thanh toán bằng QR',
    'payment_thanks': 'Cảm ơn bạn. Đơn hàng đã được xác nhận.',
    'payment_thanks_promo':
        'Cảm ơn bạn. Đơn hàng đã được xác nhận và khuyến mãi đã được sử dụng.',
    'payment_inactive':
        'Yêu cầu thanh toán này không còn hiệu lực. Khuyến mãi đã giữ chỗ được trả lại vào tài khoản của bạn.',
    'close': 'Đóng',
    'cancel_view': 'Đóng',
  },
};

String _money(int value) {
  final digits = value.abs().toString();
  final buffer = StringBuffer();
  for (var index = 0; index < digits.length; index += 1) {
    if (index > 0 && (digits.length - index) % 3 == 0) buffer.write(',');
    buffer.write(digits[index]);
  }
  return '${value < 0 ? '-' : ''}${buffer.toString()} VND';
}

TextStyle _serif(
  double size, {
  Color color = PublicPalette.ink,
  double? height,
}) => TextStyle(
  fontFamily: evilFrameless ? 'Inter' : 'Georgia',
  fontSize: size,
  color: color,
  height: height,
);

TextStyle _mono(
  double size, {
  Color color = PublicPalette.ink,
  double? height,
}) => TextStyle(
  fontFamily: evilFrameless ? 'Inter' : 'Courier New',
  fontFamilyFallback: const ['monospace'],
  fontSize: size,
  fontWeight: evilFrameless ? FontWeight.w400 : FontWeight.w700,
  letterSpacing: 0.7,
  color: color,
  height: height,
);
