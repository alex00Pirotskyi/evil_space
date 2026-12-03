part of 'app_shell.dart';

String _v7Text(LocalizationController l, String en, String ru, String vi) =>
    switch (l.language) {
      AppLanguage.en => en,
      AppLanguage.ru => ru,
      AppLanguage.vi => vi,
    };

String _v7K(int? amount) => amount == null || amount <= 0
    ? '—' : amount % 1000 == 0 ? '${amount ~/ 1000}k' : '${(amount / 1000).toStringAsFixed(1)}k';
String _v7Monthly(int? amount) => amount == null || amount <= 0
    ? '—' : '${(amount / 1000000).toStringAsFixed(1).replaceFirst(RegExp(r'\.0;

const _v7Accent = Color(0xFFC8B39C);
const _v7Green = Color(0xFFA9B38E);

void _v7Haptic() { v7Haptic(); }

extension _FramelessHome on _DailyScreenState {
  String _v7(String en, String ru, String vi) => _v7Text(widget.localization, en, ru, vi);
  MenuItem? _v7Item(String id) {
    for (final group in widget.v7Catalog?.groups ?? const <MenuGroup>[]) {
      for (final item in group.items) { if (item.id == id && item.enabled) return item; }
    }
    return null;
  }
  void _v7Menu([String? itemId, String? size]) {
    if (itemId != null && widget.onMenuItem != null) {
      widget.onMenuItem!(itemId, size);
    } else {
      widget.onNavigate(AppRoute.menu);
    }
  }
  Future<void> _v7Account() async {
    await showDialog<void>(context: context, builder: (dialogContext) => Dialog(
      backgroundColor: PublicPalette.paperLift,
      shape: const RoundedRectangleBorder(),
      child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 480),
        child: SingleChildScrollView(padding: const EdgeInsets.all(22),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Row(children: [Expanded(child: Text(_v7('Account', 'Личный кабинет', 'Tài khoản'),
              style: _serif(28))), IconButton(onPressed: () => Navigator.of(dialogContext).pop(),
              icon: const Icon(Icons.close), tooltip: _v7('Close', 'Закрыть', 'Đóng'))]),
            const SizedBox(height: 16), PublicAccountBar(localization: widget.localization),
          ])))));
    if (mounted) unawaited(_v7WifiKey.currentState?._refresh() ?? Future<void>.value());
  }
  Future<void> _v7Book() async {
    if (_liveStatus == null) await _loadPublicState();
    if (!mounted) return;
    if (_liveStatus == null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_v7('Could not load availability. Tap Book to retry.', 'Не удалось загрузить наличие мест. Повторите попытку.', 'Không tải được chỗ trống. Hãy thử lại.'))));
      return;
    }
    final status = _liveStatus ?? _content.status;
    final today = status.todayDate.isEmpty ? _serviceDateForOffset(0) : status.todayDate;
    final tomorrow = status.tomorrowDate.isEmpty ? _serviceDateForOffset(1) : status.tomorrowDate;
    final date = await showDialog<String>(context: context, builder: (dialogContext) => AlertDialog(
      backgroundColor: PublicPalette.paperLift,
      shape: const RoundedRectangleBorder(), scrollable: true,
      title: Text(_v7('Book a desk', 'Забронировать место', 'Đặt chỗ'), style: _serif(28)),
      content: SizedBox(width: 400, child: Column(mainAxisSize: MainAxisSize.min, children: [
        for (final entry in [(today, _v7('Today', 'Сегодня', 'Hôm nay'), status.todayPrice),
            (tomorrow, _v7('Tomorrow', 'Завтра', 'Ngày mai'), status.tomorrowPrice)])
          Padding(padding: const EdgeInsets.symmetric(vertical: 5), child: _PaperButton(
            label: entry.$2,
            detail: !_isWeekdayDate(entry.$1) ? widget.localization.t('booking_closed')
                : _bookingFor(entry.$1) != null ? _v7('Booked', 'Забронировано', 'Đã đặt')
                : _liveStatus == null ? '…' : _v7K(entry.$3),
            icon: Icons.arrow_forward, onPressed: !_bookingBusy && _liveStatus != null &&
              _isWeekdayDate(entry.$1) && _bookingFor(entry.$1) == null
              ? () { _v7Haptic(); Navigator.of(dialogContext).pop(entry.$1); } : null,
          )),
        if (!_isWeekdayDate(today) || !_isWeekdayDate(tomorrow))
          Text(widget.localization.t('booking_weekend_note'), style: _serif(13, color: PublicPalette.inkMuted)),
      ])),
    ));
    if (!mounted || date == null) return;
    // Reuse a saved, verified account contact; otherwise open the original booking dialog.
    try {
      final account = await CustomerAccountApi().snapshot().timeout(const Duration(seconds: 5));
      if (!mounted) return;
      final customer = account.customer;
      final phone = customer?.phone;
      if (account.authenticated && customer != null && customer.name.trim().isNotEmpty &&
          customer.hasProvider('phone') && phone != null && phone.trim().isNotEmpty) {
        await _sendDeskRequest(DeskBookingProfile(name: customer.name, contactType: 'phone',
          contactValue: phone, serviceDate: date));
        return;
      }
    } catch (_) { /* Original guest booking remains available. */ }
    if (mounted) await _requestDesk(date);
  }
  Widget _v7Rates({required bool narrow}) {
    final day = _liveStatus?.baseDayPassPrice ?? 150000;
    final month = _liveStatus?.baseMonthPassPrice ?? 2500000;
    final short = _v7Item('coworking-four-hours');
    final drinks = _v7Item('coworking-month-drink');
    final monitor = _v7Item('monitor-rental');
    String perDay(int price) => '${price ~/ 22000}k';
    String monthly(int price) => '${_v7Monthly(price)} ${_v7('/ month', '/ месяц', '/ tháng')}';
    final monitorPrice = '${_v7K(monitor?.priceVnd ?? 50000)} ${_v7('/ day', '/ день', '/ ngày')}';
    return Column(key:const ValueKey('v8-rates'),crossAxisAlignment:CrossAxisAlignment.stretch,children:[
      if(narrow)...[
        Text(_v7('Desk passes','Тарифы','Gói làm việc'),textAlign:TextAlign.center,style:_serif(30)),
        const SizedBox(height:4),
        Text('VND',textAlign:TextAlign.center,style:_editorialKicker(10,color:PublicPalette.inkMuted)),
      ] else _v7Heading(_v7('Desk passes','Тарифы','Gói làm việc')),
      SizedBox(height:narrow?16:20),
      _EditorialRatePair(narrow:narrow,
        left:_EditorialRateData(_v7('4 hours','4 часа','4 giờ'),_v7K(short?.priceVnd??100000),'VND',
          ()=>_v7Menu(short?.id??'coworking-four-hours')),
        right:_EditorialRateData(_v7('Day pass','День','Vé ngày'),_v7K(day),
          _v7('Drink included','Напиток включён','Bao gồm đồ uống'),()=>unawaited(_v7Book()))),
      const SizedBox(height:12),
      _EditorialRatePair(narrow:narrow,
        left:_EditorialRateData(_v7('Monthly','Месяц','Gói tháng'),perDay(month),
          _v7('/ day','/ день','/ ngày'),()=>_v7Menu('coworking-month'),
          badge:_v7('BEST VALUE','ВЫГОДНО','TIẾT KIỆM'),extra:monthly(month)),
        right:_EditorialRateData(_v7('Month + drink','Месяц + напиток','Tháng + đồ uống'),
          perDay(drinks?.priceVnd??3000000),_v7('/ day','/ день','/ ngày'),
          ()=>_v7Menu(drinks?.id??'coworking-month-drink'),
          badge:_v7('A DRINK EVERY DAY','НАПИТОК КАЖДЫЙ ДЕНЬ','ĐỒ UỐNG MỖI NGÀY'),
          extra:monthly(drinks?.priceVnd??3000000))),
      const SizedBox(height:12),
      TextButton(onPressed:(){_v7Haptic();_v7Menu(monitor?.id??'monitor-rental');},
        style:TextButton.styleFrom(shape:const RoundedRectangleBorder(),padding:const EdgeInsets.symmetric(vertical:10)),
        child:Column(mainAxisSize:MainAxisSize.min,children:[
          Text(_v7('Monitor rental','Аренда монитора','Thuê màn hình'),textAlign:TextAlign.center,style:_editorialBody(14)),
          const SizedBox(height:4),
          Text(monitorPrice,textAlign:TextAlign.center,style:_serif(18)),
        ])),
      if(_liveStatus==null||widget.v7Catalog==null)
        TextButton(onPressed:(){unawaited(_loadPublicState());widget.onRefreshMenu?.call();},
          child:Text(_v7('Reference rates · refresh live prices ↻','Базовые тарифы · обновить цены ↻','Giá tham khảo · tải giá hiện tại ↻'),
            textAlign:TextAlign.center,style:_editorialBody(11))),
    ]);
  }
  Widget _v7Heading(String title) => Row(children: [Expanded(child: Text(title, style: _serif(MediaQuery.sizeOf(context).width < 820 ? 30 : 38))),
    Text('VND', style: _editorialKicker(10, color: PublicPalette.inkMuted))]);
  Widget _v7MenuRow(String id, List<String> sizes) {
    final item = _v7Item(id);
    if (item == null) return const SizedBox.shrink();
    final language = widget.localization.language.code;
    final sizeOptions = item.options.where((o) => o.id == 'size' && o.isSingle).toList();
    Widget price(String size, int i) {
      int? value;
      String? choice;
      if (sizeOptions.isEmpty) { if (i == 0) value = item.priceVnd; }
      else {
        for (final opt in sizeOptions.first.values) {
          if (opt.id.toLowerCase() == size.toLowerCase()) {
            value = item.priceVnd + opt.priceDeltaVnd; choice = opt.id; break;
          }
        }
      }
      return SizedBox(width: 66, child: TextButton(
        onPressed: value == null ? null : () { _v7Haptic(); _v7Menu(item.id, choice); },
        child: Text(_v7K(value), style: _serif(16, color: value == null ? PublicPalette.inkMuted : PublicPalette.ink))));
    }
    final desc = item.descriptionFor(language);
    return Container(decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: PublicPalette.rule))),
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(item.nameFor(language), style: _serif(16)),
        if (desc != null) Text(desc, maxLines: 2, overflow: TextOverflow.ellipsis,
          style: _serif(11, color: PublicPalette.inkMuted)),
      ])), for (var i = 0; i < sizes.length; i++) price(sizes[i], i)]));
  }
  Widget _v7MenuHeader(String name, String first) => Padding(padding: const EdgeInsets.only(top: 15, bottom: 5),
    child: Row(children: [Expanded(child: Text(name.toUpperCase(), style: _editorialKicker(10))),
      SizedBox(width: 66, child: Text(first, textAlign: TextAlign.center, style: _editorialKicker(10, color: PublicPalette.inkMuted))),
      SizedBox(width: 66, child: Text('L', textAlign: TextAlign.center, style: _mono(10, color: PublicPalette.inkMuted)))]));
  Widget _v7Drinks() => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    _v7Heading(_v7('Coffee & drinks', 'Кофе и напитки', 'Cà phê và đồ uống')),
    const SizedBox(height: 8), Text(_v7('Tap a price to add a drink to your order.', 'Нажмите на цену, чтобы добавить напиток.', 'Chạm vào giá để thêm đồ uống.'),
      style: _serif(13, color: PublicPalette.inkMuted)),
    if (widget.v7Catalog == null) ...[
      const SizedBox(height: 24), Text(_v7('Menu is loading. Open the menu to retry.', 'Меню загружается. Откройте меню для повтора.', 'Đang tải thực đơn. Mở thực đơn để thử lại.'), style: _serif(14)),
    ] else ...[
      _v7MenuHeader(_v7('Classic', 'Классика', 'Cà phê cổ điển'), 'S'),
      for (final id in ['americano', 'cappuccino', 'latte', 'espresso']) _v7MenuRow(id, ['s', 'l']),
      _v7MenuHeader(_v7('Signature drinks', 'Авторские напитки', 'Đồ uống đặc trưng'), 'M'),
      for (final id in ['banana-iced-latte', 'peanut-raf', 'raspberry-latte', 'pineapple-basil', 'bumble-orange'])
        _v7MenuRow(id, ['m', 'l']),
      const SizedBox(height: 12), Text(_v7('Full drinks menu at the bar · 1st floor', 'Полное меню напитков — на баре, 1 этаж', 'Thực đơn đầy đủ tại quầy bar · tầng 1'),
        textAlign: TextAlign.center, style: _serif(12, color: PublicPalette.inkMuted)),
    ],
  ]);
  Widget _v7Header(bool narrow) => Column(children: [
    Row(children:[
      Expanded(child:Align(alignment:Alignment.centerLeft,
        child:EvilCoworkingLogo(width:narrow?112:194,color:PublicPalette.ink))),
      if(!narrow)...[
        Flexible(child:Text(_v7('NHA TRANG · COWORKING\nMON–FRI · 10:00 — 23:00','НЯЧАНГ · КОВОРКИНГ\n10:00 — 23:00','NHA TRANG · COWORKING\n10:00 — 23:00'),
          textAlign:TextAlign.right,style:_editorialKicker(10,color:PublicPalette.inkMuted))),
        const SizedBox(width:20),
      ],
      for(final language in AppLanguage.values)
        TextButton(onPressed:(){_v7Haptic();widget.localization.setLanguage(language);},
          style:TextButton.styleFrom(minimumSize:const Size(40,44),padding:const EdgeInsets.symmetric(horizontal:4),
            shape:const RoundedRectangleBorder(),tapTargetSize:MaterialTapTargetSize.shrinkWrap),
          child:Text(language==AppLanguage.vi?'VN':language.code.toUpperCase(),
            style:_editorialKicker(10,color:language==widget.localization.language?_editorialAccent:PublicPalette.inkMuted))),
      IconButton(onPressed:(){_v7Haptic();unawaited(_v7Account());},
        tooltip:_v7('Account','Личный кабинет','Tài khoản'),icon:const _EditorialIcon('account')),
    ]),
    if(narrow)Padding(padding:const EdgeInsets.only(top:8),
      child:Text(_v7('NHA TRANG · 10:00 — 23:00','НЯЧАНГ · 10:00 — 23:00','NHA TRANG · 10:00 — 23:00'),
        textAlign:TextAlign.center,style:_editorialKicker(10,color:PublicPalette.inkMuted))),
    const SizedBox(height:16),const Divider(height:1,color:PublicPalette.rule),
  ]);
  Widget _v7Contacts() => Center(child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:480),
    child:Row(children:[
      for(final contact in [('Instagram',_DailyScreenState._instagramUrl,'instagram'),
        ('Telegram',_DailyScreenState._telegramUrl,'telegram'),
        ('Zalo',_DailyScreenState._zaloUrl,'zalo'),('WhatsApp','https://wa.me/84565056748','whatsapp')])
        Expanded(child:TextButton(onPressed:(){_v7Haptic();unawaited(_launch(contact.$2));},
          style:TextButton.styleFrom(padding:const EdgeInsets.symmetric(horizontal:2,vertical:10),
            shape:const RoundedRectangleBorder()),
          child:Column(mainAxisSize:MainAxisSize.min,children:[
            _EditorialIcon(contact.$3,size:22,color:PublicPalette.inkMuted),
            const SizedBox(height:8),
            Text(contact.$1,textAlign:TextAlign.center,style:_editorialBody(10)),
          ]))),
    ])));
  Widget _editorialLocation(bool narrow) => KeyedSubtree(key:_visitKey,
    child:_EditorialUtilityAction(id:'location',icon:'location',narrow:narrow,
      title:_v7('Find us','Как нас найти','Địa chỉ'),
      subtitle:'60 Cao Văn Bé\nVĩnh Phước · Nha Trang\nKhánh Hòa, Vietnam',
      trailing:_v7('Get directions ↗','Построить маршрут ↗','Chỉ đường ↗'),
      onTap:()=>unawaited(_launch(_DailyScreenState._directionsUrl))));
  Widget _buildFrameless(BuildContext context)=>Scaffold(backgroundColor:Colors.transparent,
    body:SafeArea(child:SingleChildScrollView(controller:_scrollController,
      child:LayoutBuilder(builder:(context,constraints){
        final narrow=constraints.maxWidth<820;
        final gutter=narrow?16.0:36.0;
        final gap=narrow?16.0:constraints.maxWidth<1200?48.0:64.0;
        final sectionGap=narrow?24.0:36.0;
        final actions=_EditorialPrimaryPair(narrow:narrow,gap:gap,
          left:_EditorialPrimaryData('book',_v7('01 / WORKSPACE','01 / КОВОРКИНГ','01 / KHÔNG GIAN'),
            _v7('Book a desk','Забронировать место','Đặt chỗ'),
            _v7('Today or tomorrow','Сегодня или завтра','Hôm nay hoặc ngày mai'),()=>unawaited(_v7Book())),
          right:_EditorialPrimaryData('coffee',_v7('02 / CAFÉ','02 / КАФЕ','02 / CÀ PHÊ'),
            _v7('Order coffee','Заказать кофе','Gọi cà phê'),
            _v7('Delivered to your desk','Доставка к вашему столу','Phục vụ tận bàn'),()=>_v7Menu()));
        final wifi=_V7Wifi(key:_v7WifiKey,localization:widget.localization,onAccount:_v7Account,compact:narrow);
        final reviews=_EditorialUtilityAction(id:'review',icon:'review',narrow:narrow,
          title:_v7('Reviews','Отзывы','Đánh giá'),subtitle:'Google Maps',
          onTap:()=>unawaited(_launch(_DailyScreenState._mapsUrl)));
        Widget rule()=>Divider(height:sectionGap,color:PublicPalette.rule);
        return Center(child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:1150),
          child:Padding(padding:EdgeInsets.fromLTRB(gutter,narrow?16:24,gutter,24),
            child:Column(key:const ValueKey('v8-editorial-home'),crossAxisAlignment:CrossAxisAlignment.stretch,children:[
              _v7Header(narrow),SizedBox(height:sectionGap),
              if(narrow)_v7Rates(narrow:true)
              else Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
                Expanded(child:_v7Rates(narrow:false)),SizedBox(width:gap),Expanded(child:_v7Drinks()),
              ]),
              rule(),actions,
              for(final booking in _bookings.where((b)=>b.serviceDate==_serviceDateForOffset(0)||b.serviceDate==_serviceDateForOffset(1)))
                _bookingCard(booking,booking.serviceDate==_serviceDateForOffset(1)),
              rule(),
              IntrinsicHeight(child:Row(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
                Expanded(child:wifi),SizedBox(width:gap),Expanded(child:reviews),
                if(!narrow)...[SizedBox(width:gap),Expanded(child:_editorialLocation(false))],
              ])),
              if(narrow)...[rule(),_editorialLocation(true)],
              rule(),_v7Contacts(),rule(),
              Text('EVIL COWORKING · NHA TRANG',textAlign:TextAlign.center,
                style:_editorialKicker(narrow?10:11,color:PublicPalette.inkMuted)),
            ]))));
      }))));

}

class _V7Wifi extends StatefulWidget {
  const _V7Wifi({super.key, required this.localization, required this.onAccount, this.compact = false});
  final bool compact;
  final LocalizationController localization;
  final Future<void> Function() onAccount;
  @override
  State<_V7Wifi> createState() => _V7WifiState();
}
class _V7WifiState extends State<_V7Wifi> with WidgetsBindingObserver {
  final _api = CustomerAccountApi();
  bool _signedIn = false;
  bool _busy = false;
  String _t(String en, String ru, String vi) => _v7Text(widget.localization, en, ru, vi);
  @override
  void initState() { super.initState(); WidgetsBinding.instance.addObserver(this); unawaited(_refresh()); }
  @override
  void dispose() { WidgetsBinding.instance.removeObserver(this); super.dispose(); }
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) { if (state == AppLifecycleState.resumed) unawaited(_refresh()); }
  Future<void> _refresh() async {
    try { final snapshot = await _api.snapshot(); if (mounted) setState(() => _signedIn = snapshot.authenticated); }
    catch (_) { if (mounted) setState(() => _signedIn = false); }
  }
  Future<void> _open() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      // The endpoint performs a fresh server-side customer session check every time.
      final details = await _api.wifi().timeout(const Duration(seconds: 8));
      if (!mounted) return;
      setState(() => _signedIn = true);
      await showDialog<void>(context: context, builder: (dialogContext) => AlertDialog(
        backgroundColor: PublicPalette.paperLift, shape: const RoundedRectangleBorder(),
        title: Text('Wi-Fi', style: _serif(28)),
        content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
          QrImageView(data: details.qrPayload, size: 180, backgroundColor: Colors.white,
            eyeStyle: const QrEyeStyle(color: Colors.black), dataModuleStyle: const QrDataModuleStyle(color: Colors.black)),
          const SizedBox(height: 16), SelectableText(details.ssid, style: _serif(19)),
          SelectableText(details.password, style: _serif(19)),
          TextButton.icon(onPressed: () async { _v7Haptic(); await Clipboard.setData(ClipboardData(text: details.password)); },
            icon: const Icon(Icons.copy), label: Text(_t('Copy password', 'Копировать пароль', 'Sao chép mật khẩu'))),
        ])), actions: [TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: Text(_t('Close', 'Закрыть', 'Đóng')))],
      ));
    } on CustomerAccountException catch (error) {
      if (!mounted) return;
      if (error.statusCode == 401) { setState(() => _signedIn = false); await widget.onAccount(); await _refresh(); }
      else { ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_t('Wi-Fi is temporarily unavailable.', 'Wi-Fi временно недоступен.', 'Wi-Fi tạm thời không khả dụng.')))); }
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_t('Wi-Fi is temporarily unavailable.', 'Wi-Fi временно недоступен.', 'Wi-Fi tạm thời không khả dụng.'))));
    } finally { if (mounted) setState(() => _busy = false); }
  }
  @override
  Widget build(BuildContext context)=>_EditorialUtilityAction(id:'wifi',icon:'wifi',title:'Wi-Fi',
    subtitle:_busy?'…':_signedIn?_t('Connect','Подключиться','Kết nối')
      :_t('Sign in to connect','Войдите для доступа','Đăng nhập để kết nối'),
    narrow:widget.compact,onTap:()=>unawaited(_open()));
}
), '')}M';

const _v7Accent = Color(0xFFC8B39C);
const _v7Green = Color(0xFFA9B38E);

void _v7Haptic() { v7Haptic(); }

extension _FramelessHome on _DailyScreenState {
  String _v7(String en, String ru, String vi) => _v7Text(widget.localization, en, ru, vi);
  MenuItem? _v7Item(String id) {
    for (final group in widget.v7Catalog?.groups ?? const <MenuGroup>[]) {
      for (final item in group.items) { if (item.id == id && item.enabled) return item; }
    }
    return null;
  }
  void _v7Menu([String? itemId, String? size]) {
    if (itemId != null && widget.onMenuItem != null) {
      widget.onMenuItem!(itemId, size);
    } else {
      widget.onNavigate(AppRoute.menu);
    }
  }
  Future<void> _v7Account() async {
    await showDialog<void>(context: context, builder: (dialogContext) => Dialog(
      backgroundColor: PublicPalette.paperLift,
      child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 480),
        child: SingleChildScrollView(padding: const EdgeInsets.all(22),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Row(children: [Expanded(child: Text(_v7('Account', 'Личный кабинет', 'Tài khoản'),
              style: _serif(28))), IconButton(onPressed: () => Navigator.of(dialogContext).pop(),
              icon: const Icon(Icons.close), tooltip: _v7('Close', 'Закрыть', 'Đóng'))]),
            const SizedBox(height: 16), PublicAccountBar(localization: widget.localization),
          ])))));
    if (mounted) unawaited(_v7WifiKey.currentState?._refresh() ?? Future<void>.value());
  }
  Future<void> _v7Book() async {
    if (_liveStatus == null) await _loadPublicState();
    if (!mounted) return;
    if (_liveStatus == null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_v7('Could not load availability. Tap Book to retry.', 'Не удалось загрузить наличие мест. Повторите попытку.', 'Không tải được chỗ trống. Hãy thử lại.'))));
      return;
    }
    final status = _liveStatus ?? _content.status;
    final today = status.todayDate.isEmpty ? _serviceDateForOffset(0) : status.todayDate;
    final tomorrow = status.tomorrowDate.isEmpty ? _serviceDateForOffset(1) : status.tomorrowDate;
    final date = await showDialog<String>(context: context, builder: (dialogContext) => AlertDialog(
      backgroundColor: PublicPalette.paperLift,
      title: Text(_v7('Book', 'Забронировать', 'Đặt chỗ'), style: _serif(30)),
      content: SizedBox(width: 400, child: Column(mainAxisSize: MainAxisSize.min, children: [
        for (final entry in [(today, _v7('Today', 'Сегодня', 'Hôm nay'), status.todayPrice),
            (tomorrow, _v7('Tomorrow', 'Завтра', 'Ngày mai'), status.tomorrowPrice)])
          Padding(padding: const EdgeInsets.symmetric(vertical: 5), child: _PaperButton(
            label: entry.$2,
            detail: !_isWeekdayDate(entry.$1) ? widget.localization.t('booking_closed')
                : _bookingFor(entry.$1) != null ? _v7('Booked', 'Забронировано', 'Đã đặt')
                : _liveStatus == null ? '…' : _v7K(entry.$3),
            icon: Icons.arrow_forward, onPressed: !_bookingBusy && _liveStatus != null &&
              _isWeekdayDate(entry.$1) && _bookingFor(entry.$1) == null
              ? () { _v7Haptic(); Navigator.of(dialogContext).pop(entry.$1); } : null,
          )),
        if (!_isWeekdayDate(today) || !_isWeekdayDate(tomorrow))
          Text(widget.localization.t('booking_weekend_note'), style: _serif(13, color: PublicPalette.inkMuted)),
      ])),
    ));
    if (!mounted || date == null) return;
    // Reuse a saved, verified account contact; otherwise open the original booking dialog.
    try {
      final account = await CustomerAccountApi().snapshot().timeout(const Duration(seconds: 5));
      if (!mounted) return;
      final customer = account.customer;
      final phone = customer?.phone;
      if (account.authenticated && customer != null && customer.name.trim().isNotEmpty &&
          customer.hasProvider('phone') && phone != null && phone.trim().isNotEmpty) {
        await _sendDeskRequest(DeskBookingProfile(name: customer.name, contactType: 'phone',
          contactValue: phone, serviceDate: date));
        return;
      }
    } catch (_) { /* Original guest booking remains available. */ }
    if (mounted) await _requestDesk(date);
  }
  Widget _v7Rate(String name, String amount, String detail, {String? extra,
      String? badge, VoidCallback? onTap, bool compact = false}) {
    final price = Text.rich(TextSpan(children: [
      TextSpan(text: amount.endsWith('k') ? amount.substring(0, amount.length-1) : amount,
        style: _serif(compact ? 40 : 52)),
      if (amount.endsWith('k')) TextSpan(text: 'k', style: _serif(20, color: _v7Accent)),
    ]));
    final nameStyle = _serif(15, color: PublicPalette.inkMuted);
    final detailStyle = _serif(12, color: PublicPalette.inkMuted);
    return Material(color: Colors.transparent,
      child: InkWell(onTap: onTap == null ? null : () { _v7Haptic(); onTap(); },
        hoverColor: const Color(0x08FFFFFF), splashColor: Colors.transparent,
        child: Padding(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 9),
          child: Column(
            crossAxisAlignment: compact ? CrossAxisAlignment.center : CrossAxisAlignment.start,
            children: [
              if (compact) ...[
                if (badge != null) _v7TextSlot(badge, 28, _mono(10, color: _v7Green)),
                _v7TextSlot(name, 35, nameStyle),
                SizedBox(height: 54, child: Center(child: FittedBox(fit: BoxFit.scaleDown, child: price))),
                _v7TextSlot(detail, 25, detailStyle),
                if (extra != null) _v7TextSlot(extra, 24, _serif(13, color: _v7Accent)),
              ] else ...[
                if (badge != null) ...[Text(badge, style: _mono(10, color: _v7Green)), const SizedBox(height: 7)],
                Row(children: [Expanded(child: Text(name, style: nameStyle)),
                  if (onTap != null) const Icon(Icons.north_east, size: 14, color: _v7Accent)]),
                const SizedBox(height: 7),
                FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: price),
                Text(detail, style: detailStyle),
                if (extra != null) ...[const SizedBox(height: 5), Text(extra, style: _serif(13, color: _v7Accent))],
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _v7Pair(Widget left, Widget right, {double gap = 16}) =>
    Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Expanded(child: left), SizedBox(width: gap), Expanded(child: right),
    ]);

  Widget _v7Rates({bool compact = false}) {
    final day = _liveStatus?.baseDayPassPrice ?? 150000;
    final month = _liveStatus?.baseMonthPassPrice ?? 2500000;
    final short = _v7Item('coworking-four-hours');
    final drinks = _v7Item('coworking-month-drink');
    final monitor = _v7Item('monitor-rental');
    String perDay(int price) => '${price ~/ 22000}k';
    final monitorLabel = _v7('Monitor rental', 'Аренда монитора', 'Thuê màn hình');
    final monitorPrice = '${_v7K(monitor?.priceVnd ?? 50000)} ${_v7('/ day', '/ день', '/ ngày')}';
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (compact) ...[
        Text(_v7('Desk passes', 'Тарифы', 'Gói làm việc'),
          textAlign: TextAlign.center, style: _serif(30)),
        const SizedBox(height: 3),
        Text('VND', textAlign: TextAlign.center, style: _mono(10, color: PublicPalette.inkMuted)),
      ] else _v7Heading(_v7('Desk passes', 'Тарифы', 'Gói làm việc')),
      const SizedBox(height: 12),
      _v7Pair(
        _v7Rate(_v7('4 hours', '4 часа', '4 giờ'), _v7K(short?.priceVnd ?? 100000), 'VND',
          compact: compact, onTap: () => _v7Menu(short?.id ?? 'coworking-four-hours')),
        _v7Rate(_v7('Day pass', 'День', 'Vé ngày'), _v7K(day),
          _v7('Drink included', 'Напиток включён', 'Bao gồm đồ uống'),
          compact: compact, onTap: () => unawaited(_v7Book())),
        gap: compact ? 16 : 0,
      ),
      SizedBox(height: compact ? 8 : 12),
      _v7Pair(
        _v7Rate(_v7('Monthly', 'Месяц', 'Tháng'), perDay(month),
          _v7('/ day', '/ день', '/ ngày'), extra: _v7Monthly(month),
          badge: _v7('BEST VALUE', 'ВЫГОДНО', 'TIẾT KIỆМ'),
          compact: compact, onTap: () => _v7Menu('coworking-month')),
        _v7Rate(_v7('Month + drink', 'Месяц + напиток', 'Tháng + đồ uống'),
          perDay(drinks?.priceVnd ?? 3000000), _v7('/ day', '/ день', '/ ngày'),
          extra: _v7Monthly(drinks?.priceVnd ?? 3000000),
          badge: _v7('A DRINK EVERY DAY', 'НАПИТОК КАЖДЫЙ ДЕНЬ', 'ĐỒ UỐNG MỖI NGÀY'),
          compact: compact, onTap: () => _v7Menu(drinks?.id ?? 'coworking-month-drink')),
        gap: compact ? 16 : 0,
      ),
      const SizedBox(height: 8),
      TextButton(onPressed: () { _v7Haptic(); _v7Menu(monitor?.id ?? 'monitor-rental'); },
        style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 10)),
        child: compact
          ? Column(mainAxisSize: MainAxisSize.min, children: [
              Text(monitorLabel, textAlign: TextAlign.center, style: _serif(14, color: PublicPalette.inkMuted)),
              const SizedBox(height: 4),
              Text(monitorPrice, textAlign: TextAlign.center, style: _serif(18)),
            ])
          : Row(children: [Expanded(child: Text(monitorLabel, style: _serif(15))),
              Text(monitorPrice, style: _serif(15))])),
      if (_liveStatus == null || widget.v7Catalog == null)
        TextButton(onPressed: () { unawaited(_loadPublicState()); widget.onRefreshMenu?.call(); },
          child: Text(_v7('Reference rates · refresh live prices ↻', 'Базовые тарифы · обновить цены ↻', 'Giá tham khảo · tải giá hiện tại ↻'),
            textAlign: TextAlign.center, style: _serif(11, color: PublicPalette.inkMuted))),
    ]);
  }
  Widget _v7Heading(String title) => Row(children: [Expanded(child: Text(title, style: _serif(MediaQuery.sizeOf(context).width < 820 ? 30 : 37))),
    Text('VND', style: _mono(10, color: PublicPalette.inkMuted))]);
  Widget _v7MenuRow(String id, List<String> sizes) {
    final item = _v7Item(id);
    if (item == null) return const SizedBox.shrink();
    final language = widget.localization.language.code;
    final sizeOptions = item.options.where((o) => o.id == 'size' && o.isSingle).toList();
    Widget price(String size, int i) {
      int? value;
      String? choice;
      if (sizeOptions.isEmpty) { if (i == 0) value = item.priceVnd; }
      else {
        for (final opt in sizeOptions.first.values) {
          if (opt.id.toLowerCase() == size.toLowerCase()) {
            value = item.priceVnd + opt.priceDeltaVnd; choice = opt.id; break;
          }
        }
      }
      return SizedBox(width: 66, child: TextButton(
        onPressed: value == null ? null : () { _v7Haptic(); _v7Menu(item.id, choice); },
        child: Text(_v7K(value), style: _serif(16, color: value == null ? PublicPalette.inkMuted : PublicPalette.ink))));
    }
    final desc = item.descriptionFor(language);
    return Container(decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: PublicPalette.rule))),
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(item.nameFor(language), style: _serif(16)),
        if (desc != null) Text(desc, maxLines: 2, overflow: TextOverflow.ellipsis,
          style: _serif(11, color: PublicPalette.inkMuted)),
      ])), for (var i = 0; i < sizes.length; i++) price(sizes[i], i)]));
  }
  Widget _v7MenuHeader(String name, String first) => Padding(padding: const EdgeInsets.only(top: 15, bottom: 5),
    child: Row(children: [Expanded(child: Text(name.toUpperCase(), style: _mono(10, color: _v7Accent))),
      SizedBox(width: 66, child: Text(first, textAlign: TextAlign.center, style: _mono(10, color: PublicPalette.inkMuted))),
      SizedBox(width: 66, child: Text('L', textAlign: TextAlign.center, style: _mono(10, color: PublicPalette.inkMuted)))]));
  Widget _v7Drinks() => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    _v7Heading(_v7('Coffee & drinks', 'Кофе и напитки', 'Cà phê & đồ uống')),
    const SizedBox(height: 8), Text(_v7('Tap a price to add a drink to your order.', 'Нажмите на цену, чтобы добавить напиток.', 'Chạm vào giá để thêm đồ uống.'),
      style: _serif(13, color: PublicPalette.inkMuted)),
    if (widget.v7Catalog == null) ...[
      const SizedBox(height: 24), Text(_v7('Menu is loading. Open the menu to retry.', 'Меню загружается. Откройте меню для повтора.', 'Đang tải thực đơn. Mở thực đơn để thử lại.'), style: _serif(14)),
    ] else ...[
      _v7MenuHeader(_v7('Classic', 'Классика', 'Cà phê cổ điển'), 'S'),
      for (final id in ['americano', 'cappuccino', 'latte', 'espresso']) _v7MenuRow(id, ['s', 'l']),
      _v7MenuHeader(_v7('Signature drinks', 'Авторские напитки', 'Đồ uống đặc trưng'), 'M'),
      for (final id in ['banana-iced-latte', 'peanut-raf', 'raspberry-latte', 'pineapple-basil', 'bumble-orange'])
        _v7MenuRow(id, ['m', 'l']),
      const SizedBox(height: 12), Text(_v7('Full drinks menu at the bar · 1st floor', 'Полное меню напитков — на баре, 1 этаж', 'Thực đơn đầy đủ tại quầy bar · tầng 1'),
        textAlign: TextAlign.center, style: _serif(12, color: PublicPalette.inkMuted)),
    ],
  ]);
  Widget _v7Header(bool narrow) => Column(children: [
    Row(children: [Expanded(child: Align(alignment: Alignment.centerLeft,
      child: EvilCoworkingLogo(width: narrow ? 112 : 194, color: PublicPalette.ink))),
      if (!narrow) ...[Text(_v7('NHA TRANG · COWORKING\nMON–FRI · 10:00 — 23:00', 'НЯЧАНГ · КОВОРКИНГ\n10:00 — 23:00', 'NHA TRANG · COWORKING\n10:00 — 23:00'), textAlign: TextAlign.right, style: _mono(11, color: PublicPalette.inkMuted)), const SizedBox(width: 20)],
      for (final language in AppLanguage.values) TextButton(
        onPressed: () { _v7Haptic(); widget.localization.setLanguage(language); },
        style: TextButton.styleFrom(minimumSize: const Size(35, 44), maximumSize: const Size(48, 48), padding: const EdgeInsets.symmetric(horizontal: 5)),
        child: Text(language == AppLanguage.vi ? 'VN' : language.code.toUpperCase(), style: _mono(10, color: language == widget.localization.language ? _v7Accent : PublicPalette.inkMuted))),
      IconButton(onPressed: () { _v7Haptic(); unawaited(_v7Account()); },
        tooltip: _v7('Account', 'Личный кабинет', 'Tài khoản'),
        icon: v7Artwork('account', width: 38, height: 38)),
    ]),
    if (narrow) Padding(padding: const EdgeInsets.only(top: 9), child: Text(_v7('NHA TRANG · 10:00 — 23:00', 'НЯЧАНГ · 10:00 — 23:00', 'NHA TRANG · 10:00 — 23:00'), style: _mono(10, color: PublicPalette.inkMuted))),
    const SizedBox(height: 13), const Divider(height: 1, color: PublicPalette.rule),
  ]);
  Widget _v7Contacts() => Row(children: [
    for (final contact in [('Instagram', _DailyScreenState._instagramUrl, 'instagram'),
      ('Telegram', _DailyScreenState._telegramUrl, 'telegram'),
      ('Zalo', _DailyScreenState._zaloUrl, 'zalo'), ('WhatsApp', 'https://wa.me/84565056748', 'whatsapp')])
      Expanded(child: TextButton(
        onPressed: () { _v7Haptic(); unawaited(_launch(contact.$2)); },
        style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 8)),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          v7Artwork(contact.$3, width: 30, height: 30),
          const SizedBox(height: 5),
          FittedBox(fit: BoxFit.scaleDown, child: Text(contact.$1, style: _serif(11))),
        ]))),
  ]);
  Widget _buildFrameless(BuildContext context) => Scaffold(backgroundColor: Colors.transparent,
    body: SafeArea(child: SingleChildScrollView(controller: _scrollController,
      child: LayoutBuilder(builder: (context, constraints) {
        final narrow = constraints.maxWidth < 820;
        final gutter = narrow ? 16.0 : 36.0;
        final actionHeight = narrow ? 232.0 : 440.0;
        final artSize = narrow ? 120.0 : 345.0;
        final book = _V7Action(asset: 'book', label: _v7('Book', 'Забронировать', 'Đặt chỗ'),
          subtitle: narrow ? _v7('Today or tomorrow', 'Сегодня или завтра', 'Hôm nay hoặc ngày mai') : null,
          onTap: () => unawaited(_v7Book()), height: actionHeight, artSize: artSize, compact: narrow);
        final coffee = _V7Action(asset: 'coffee', label: _v7('Order to your desk', 'Заказать к столу', 'Gọi đồ tại bàn'),
          subtitle: narrow ? _v7('Choose drinks', 'Выберите напитки', 'Chọn đồ uống')
            : _v7('Choose drinks from the menu', 'Выберите напитки из меню', 'Chọn đồ uống từ thực đơn'),
          onTap: () => _v7Menu(), height: actionHeight, artSize: artSize, compact: narrow);
        final wifi = _V7Wifi(key: _v7WifiKey, localization: widget.localization, onAccount: _v7Account, compact: narrow);
        final mobileReview = _V7Action(asset: 'review', label: _v7('Leave a review', 'Оставить отзыв', 'Đánh giá'),
          subtitle: 'Google Maps', height: actionHeight, artSize: artSize, compact: true,
          onTap: () => unawaited(_launch(_DailyScreenState._mapsUrl)));
        final review = _V7Action(asset: 'review',
          label: _v7('Leave a review!', 'Оставьте отзыв!', 'Để lại đánh giá!'),
          subtitle: 'Google Maps', height: 155, artSize: 82,
          onTap: () => unawaited(_launch(_DailyScreenState._mapsUrl)));
        return Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 1150),
          child: Padding(padding: EdgeInsets.fromLTRB(gutter, narrow ? 16 : 24, gutter, 24),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              _v7Header(narrow), SizedBox(height: narrow ? 22 : 32),
              if (narrow) ...[
                _v7Rates(compact: true),
                const Divider(height: 24, color: PublicPalette.rule),
                _v7Pair(book, coffee),
              ] else ...[
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: _v7Rates()), const SizedBox(width: 66), Expanded(child: _v7Drinks())]),
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: book), const SizedBox(width: 66), Expanded(child: coffee)]),
              ],
              for (final booking in _bookings.where((b) => b.serviceDate == _serviceDateForOffset(0) || b.serviceDate == _serviceDateForOffset(1)))
                _bookingCard(booking, booking.serviceDate == _serviceDateForOffset(1)),
              Divider(height: narrow ? 24 : 28, color: PublicPalette.rule),
              if (narrow) _v7Pair(wifi, mobileReview) else
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: wifi), const SizedBox(width: 66), Expanded(child: review)]),
              Divider(height: narrow ? 24 : 35, color: PublicPalette.rule),
              KeyedSubtree(key: _visitKey, child: narrow ? Column(children: [
                Text(_v7('Find us', 'Как нас найти', 'Địa chỉ'), textAlign: TextAlign.center, style: _serif(24)),
                const SizedBox(height: 8),
                Text('60 Cao Văn Bé\nVĩnh Phước · Nha Trang\nKhánh Hòa, Vietnam'.replaceAll('\n', '\n'),
                  textAlign: TextAlign.center, style: _serif(14, color: PublicPalette.inkMuted)),
                const SizedBox(height: 8),
                TextButton.icon(onPressed: () { _v7Haptic(); unawaited(_launch(_DailyScreenState._directionsUrl)); },
                  icon: const Icon(Icons.north_east, size: 15), label: Text(_v7('Directions', 'Маршрут', 'Chỉ đường'))),
              ]) : Row(children: [Expanded(child: SizedBox(height: 132, child: const CustomPaint(painter: _LocationPlatePainter()))),
                const SizedBox(width: 18), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(_v7('Find us', 'Как нас найти', 'Địa chỉ'), style: _serif(24)), const SizedBox(height: 6),
                  Text('60 Cao Văn Bé\nVĩnh Phước · Nha Trang\nKhánh Hòa, Vietnam', style: _serif(14, color: PublicPalette.inkMuted)),
                  TextButton.icon(onPressed: () { _v7Haptic(); unawaited(_launch(_DailyScreenState._directionsUrl)); }, icon: const Icon(Icons.north_east, size: 15), label: Text(_v7('Directions', 'Маршрут', 'Chỉ đường'))),
                ]))])),
              const Divider(height: 25, color: PublicPalette.rule), _v7Contacts(),
              const Divider(height: 25, color: PublicPalette.rule), Text('EVIL COWORKING · NHA TRANG', textAlign: narrow ? TextAlign.center : TextAlign.start, style: _mono(9, color: PublicPalette.inkMuted)),
            ]))));
      }))));
}

class _V7Wifi extends StatefulWidget {
  const _V7Wifi({super.key, required this.localization, required this.onAccount, this.compact = false});
  final bool compact;
  final LocalizationController localization;
  final Future<void> Function() onAccount;
  @override
  State<_V7Wifi> createState() => _V7WifiState();
}
class _V7WifiState extends State<_V7Wifi> with WidgetsBindingObserver {
  final _api = CustomerAccountApi();
  bool _signedIn = false;
  bool _busy = false;
  String _t(String en, String ru, String vi) => _v7Text(widget.localization, en, ru, vi);
  @override
  void initState() { super.initState(); WidgetsBinding.instance.addObserver(this); unawaited(_refresh()); }
  @override
  void dispose() { WidgetsBinding.instance.removeObserver(this); super.dispose(); }
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) { if (state == AppLifecycleState.resumed) unawaited(_refresh()); }
  Future<void> _refresh() async {
    try { final snapshot = await _api.snapshot(); if (mounted) setState(() => _signedIn = snapshot.authenticated); }
    catch (_) { if (mounted) setState(() => _signedIn = false); }
  }
  Future<void> _open() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      // The endpoint performs a fresh server-side customer session check every time.
      final details = await _api.wifi().timeout(const Duration(seconds: 8));
      if (!mounted) return;
      setState(() => _signedIn = true);
      await showDialog<void>(context: context, builder: (dialogContext) => AlertDialog(
        backgroundColor: PublicPalette.paperLift, title: const Text('Wi-Fi'),
        content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
          QrImageView(data: details.qrPayload, size: 180, backgroundColor: Colors.white,
            eyeStyle: const QrEyeStyle(color: Colors.black), dataModuleStyle: const QrDataModuleStyle(color: Colors.black)),
          const SizedBox(height: 16), SelectableText(details.ssid, style: _serif(19)),
          SelectableText(details.password, style: _serif(19)),
          TextButton.icon(onPressed: () async { _v7Haptic(); await Clipboard.setData(ClipboardData(text: details.password)); },
            icon: const Icon(Icons.copy), label: Text(_t('Copy password', 'Копировать пароль', 'Sao chép mật khẩu'))),
        ])), actions: [TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: Text(_t('Close', 'Закрыть', 'Đóng')))],
      ));
    } on CustomerAccountException catch (error) {
      if (!mounted) return;
      if (error.statusCode == 401) { setState(() => _signedIn = false); await widget.onAccount(); await _refresh(); }
      else { ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_t('Wi-Fi is temporarily unavailable.', 'Wi-Fi временно недоступен.', 'Wi-Fi tạm thời không khả dụng.')))); }
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_t('Wi-Fi is temporarily unavailable.', 'Wi-Fi временно недоступен.', 'Wi-Fi tạm thời không khả dụng.'))));
    } finally { if (mounted) setState(() => _busy = false); }
  }
  @override
  Widget build(BuildContext context) => _V7Action(asset: 'wifi', label: 'Wi-Fi',
    subtitle: _busy ? '…' : _signedIn ? _t('Connect', 'Подключиться', 'Kết nối')
      : widget.compact ? _t('Sign in to connect', 'Войдите для доступа', 'Đăng nhập để kết nối')
      : _t('Sign in to see Wi-Fi details', 'Войдите, чтобы получить доступ к Wi-Fi', 'Đăng nhập để xem thông tin Wi-Fi'),
    height: widget.compact ? 232 : 155, artSize: widget.compact ? 120 : 82,
    compact: widget.compact, onTap: () => unawaited(_open()));
}
