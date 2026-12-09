part of 'app_shell.dart';

String _v7Text(LocalizationController l, String en, String ru, String vi) =>
    switch (l.language) {
      AppLanguage.en => en,
      AppLanguage.ru => ru,
      AppLanguage.vi => vi,
    };

String _v7K(int? amount) => amount == null || amount <= 0
    ? '—' : amount % 1000 == 0 ? '${amount ~/ 1000}k' : '${(amount / 1000).toStringAsFixed(1)}k';
String _v12BillingAmount(int amount) => amount.toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');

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
              style: _v12Type(28,weight:FontWeight.w600))), IconButton(onPressed: () => Navigator.of(dialogContext).pop(),
              icon: const Icon(Icons.close), tooltip: _v7('Close', 'Закрыть', 'Đóng'))]),
            const SizedBox(height: 16), PublicAccountBar(localization: widget.localization),
          ])))));
    if (mounted) unawaited(_v7WifiKey.currentState?._refresh() ?? Future<void>.value());
  }

  Widget _buildFrameless(BuildContext context) => Scaffold(
    backgroundColor: PublicPalette.paper,
    body: SafeArea(child: LayoutBuilder(builder: (context, limits) {
      final narrow = limits.maxWidth < 820;
      final gutter = narrow ? (limits.maxWidth <= 360 ? 16.0 : 24.0)
          : limits.maxWidth < 1050 ? 32.0 : 48.0;
      final route = widget.currentRoute;
      return Center(child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1192),
        child: Padding(padding: EdgeInsets.symmetric(horizontal: gutter),
          child: V12Stage(route: route, header: _v12Header(narrow),
              homeMaxWidth: narrow ? 560-2*gutter : double.infinity,
              home: _v12Home(narrow), booking: _v12Booking(narrow),
              menu: widget.v12Menu ?? _v12MenuPending(),
              bookOrigin: _v12BookOrigin, coffeeOrigin: _v12CoffeeOrigin,
              bookTarget: _v12BookTarget, coffeeTarget: _v12CoffeeTarget,
              bookLabel: _v7('Book a desk','Забронировать место','Đặt chỗ'),
              coffeeLabel: _v7('Order coffee','Заказать кофе','Gọi cà phê'),
              reserveLabel: _v7('Reserve for free','Забронировать бесплатно','Đặt chỗ miễn phí'),
              payLabel: _v7('Your order','Ваш заказ','Đơn hàng'),
            )),
      ));
    })),
  );

  Widget _v12Header(bool narrow) {
    final logo = InkWell(onTap: () => widget.onNavigate(AppRoute.home),
      child: EvilCoworkingLogo(width: narrow ? (MediaQuery.sizeOf(context).width <= 360 ? 115 : 142) : 166,
        color: PublicPalette.ink));
    final controls = Row(mainAxisSize: MainAxisSize.min, children: [
      for (final language in AppLanguage.values)
        TextButton(
          onPressed: () { _v7Haptic(); widget.localization.setLanguage(language); },
          style: TextButton.styleFrom(minimumSize: Size(narrow ? 31 : 37,44),
            padding: const EdgeInsets.symmetric(horizontal:4), tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            shape: const RoundedRectangleBorder()),
          child: Container(padding: const EdgeInsets.only(bottom:4,top:4),
            decoration: BoxDecoration(border: Border(bottom: BorderSide(
              color: widget.localization.language == language ? PublicPalette.ink : Colors.transparent))),
            child: Text(language == AppLanguage.vi ? 'VN' : language.code.toUpperCase(),
              style: _v12Type(12, color: widget.localization.language == language ? PublicPalette.ink : PublicPalette.inkMuted,
                weight: widget.localization.language == language ? FontWeight.w600 : FontWeight.w500)))),
      SizedBox(width: narrow ? 4 : 14),
      IconButton(onPressed: () { _v7Haptic(); unawaited(_v7Account()); },
        tooltip: _v7('Account','Личный кабинет','Tài khoản'),
        icon: const _EditorialIcon('account',size:19,color:PublicPalette.ink)),
    ]);
    final location = _v7('Nha Trang, Vietnam','Нячанг, Вьетнам','Nha Trang, Việt Nam');
    const hours = '10:00 — 23:00';
    final meta = Text(narrow ? '$location · $hours' : '$location\n$hours',
      textAlign: narrow ? TextAlign.left : TextAlign.center,
      style: _v12Type(narrow ? 11 : 13,color:PublicPalette.inkMuted,height:1.55));
    return Container(key: const ValueKey('v12-fixed-header'),
      decoration: const BoxDecoration(border: Border(bottom: BorderSide(color:PublicPalette.rule))),
      child: narrow ? Padding(padding: const EdgeInsets.fromLTRB(0,16,0,15),
        child: Column(crossAxisAlignment:CrossAxisAlignment.start, children:[
          Row(children:[Expanded(child:Align(alignment:Alignment.centerLeft,child:logo)),controls]),
          const SizedBox(height:12), meta,
        ])) : SizedBox(height:128,child:Row(children:[
          Expanded(child:Align(alignment:Alignment.centerLeft,child:logo)),
          meta, Expanded(child:Align(alignment:Alignment.centerRight,child:controls)),
        ])));
  }

  Widget _v12Footer(bool narrow) {
    final signature = Text('EVIL SPACE / 60 CAO VĂN BÉ',style:_v12Type(narrow?10:11,
      color:PublicPalette.inkMuted,spacing:1.05));
    final links = Wrap(spacing:narrow?15:22,runSpacing:8,children:[
      for(final pair in [('Instagram',_DailyScreenState._instagramUrl),('Telegram',_DailyScreenState._telegramUrl),
        ('Zalo',_DailyScreenState._zaloUrl),('WhatsApp','https://wa.me/84565056748'),
        ('Facebook (search)','https://www.facebook.com/search/pages/?q=Evil%20Space%20Coworking%20Nha%20Trang'),('Map',_DailyScreenState._mapsUrl)])
        InkWell(onTap:()=>unawaited(_launch(pair.$2)),child:Padding(
          padding:const EdgeInsets.symmetric(vertical:6),
          child:Text.rich(TextSpan(children:[
            TextSpan(text:pair.$1,style:_v12Type(narrow?12:13,weight:FontWeight.w500)),
            TextSpan(text:' ↗',style:_v12Type(11,color:PublicPalette.inkMuted)),
          ])))),
    ]);
    return Padding(padding:EdgeInsets.only(top:narrow?20:28,bottom:30),
      child:narrow ? Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        links,const SizedBox(height:16),signature,
      ]) : Row(children:[Expanded(child:signature),Flexible(flex:2,child:links)]));
  }

  Widget _v12Home(bool narrow) {
    final width=MediaQuery.sizeOf(context).width;
    final height=MediaQuery.sizeOf(context).height;
    final heroSize=narrow ? (width<=360?36.0:(width*.097).clamp(39.0,52.0).toDouble())
        : (width*.055).clamp(46.0,78.0).toDouble();
    final top=narrow?46.0:(height*.085).clamp(60.0,105.0).toDouble();
    final title1=Text(_v7('Your best work.','Ваша лучшая работа.','Làm việc tốt nhất.'),
      style:_v12Type(heroSize,height:1.11,spacing:-heroSize*.055));
    final title2=Text('Evil Space.',style:_v12Type(heroSize,height:1.11,spacing:-heroSize*.06,weight:FontWeight.w600));
    final utilityWifi=_V7Wifi(key:_v7WifiKey,localization:widget.localization,onAccount:_v7Account,compact:narrow);
    final utilityReview=_V12Utility(title:_v7('Reviews','Отзывы','Đánh giá'),subtitle:'Google Maps',
      external:true,onTap:()=>unawaited(_launch(_DailyScreenState._mapsUrl)));
    final utilityVisit=KeyedSubtree(key:_visitKey,child:_V12Utility(
      title:_v7('Find us','Как нас найти','Địa chỉ'),subtitle:'60 Cao Văn Bé · Nha Trang',external:true,
      onTap:()=>unawaited(_launch(_DailyScreenState._directionsUrl))));
    return SingleChildScrollView(controller:_scrollController,child:Column(
      key:const ValueKey('v12-home'),crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        SizedBox(height:top),
        Row(children:[
          Container(width:narrow?25:28,height:narrow?21:24,
            decoration:BoxDecoration(border:Border.all(color:PublicPalette.ink)),
            child:Center(child:Text('60',style:_v12Type(narrow?10:11,weight:FontWeight.w600)))),
          const SizedBox(width:10),
          Expanded(child:Text(_v7('COWORKING & CAFÉ','КОВОРКИНГ И КАФЕ','COWORKING & CÀ PHÊ'),
            style:_v12Type(11,color:PublicPalette.inkMuted,spacing:1,weight:FontWeight.w500))),
        ]),
        SizedBox(height:narrow?18:20),
        if(narrow) Column(crossAxisAlignment:CrossAxisAlignment.start,children:[title1,title2])
        else Wrap(spacing:heroSize*.28,children:[title1,title2]),
        SizedBox(height:narrow?32:44),
        Align(alignment:Alignment.centerLeft,child:ConstrainedBox(
          constraints:const BoxConstraints(maxWidth:840),
          child:IntrinsicHeight(child:Row(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
            Expanded(child:V12ActionSlot(actionKey:_v12BookOrigin,child:_v12Action(
              title:_v7('Book a desk','Забронировать место','Đặt chỗ'),
              subtitle:_v7('Today or tomorrow','Сегодня или завтра','Hôm nay hoặc ngày mai'),
              narrow:narrow,filled:true,onTap:(){_v7Haptic();widget.onNavigate(AppRoute.book);},
              key:const ValueKey('v12-book')))),
            SizedBox(width:narrow?12:16),
            Expanded(child:V12ActionSlot(actionKey:_v12CoffeeOrigin,child:_v12Action(
              title:_v7('Order coffee','Заказать кофе','Gọi cà phê'),
              subtitle:_v7('Delivered to your desk','Доставка к вашему столу','Phục vụ tận bàn'),
              narrow:narrow,filled:false,onTap:(){_v7Haptic();_v7Menu();},
              key:const ValueKey('v12-coffee')))),
          ])))),
        SizedBox(height:narrow?40:top),
        const Divider(height:1,color:PublicPalette.rule),
        if(narrow)...[
          Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
            Expanded(child:utilityWifi),const SizedBox(width:26),Expanded(child:utilityReview)]),
          const Divider(height:1,color:PublicPalette.rule),utilityVisit,
        ] else Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
          Expanded(flex:3,child:utilityWifi),const SizedBox(width:48),
          Expanded(flex:3,child:utilityReview),const SizedBox(width:48),
          Expanded(flex:4,child:utilityVisit),
        ]),
        const Divider(height:1,color:PublicPalette.rule),
        _v12Footer(narrow),
      ]));
  }

  Widget _v12Back() => Align(alignment:Alignment.centerLeft,child:TextButton.icon(
    onPressed:(){_v7Haptic();widget.onNavigate(AppRoute.home);},
    style:TextButton.styleFrom(foregroundColor:PublicPalette.inkMuted,padding:EdgeInsets.zero,
      minimumSize:const Size(44,44),alignment:Alignment.centerLeft,shape:const RoundedRectangleBorder()),
    icon:const Icon(Icons.arrow_back,size:14),
    label:Text(_v7('Home','Главная','Trang chủ'),style:_v12Type(13,color:PublicPalette.inkMuted,weight:FontWeight.w500))));

  Widget _v12Heading(String title,String caption,bool narrow) => Column(
    crossAxisAlignment:CrossAxisAlignment.start,children:[
      Text(title,style:_v12Type(narrow?38:62,height:1.1,spacing:narrow?-2.1:-3.4,weight:FontWeight.w600)),
      const SizedBox(height:12),Text(caption,style:_v12Type(narrow?14:16,color:PublicPalette.inkMuted,height:1.55)),
    ]);

  Widget _v12SectionHeading(String title,String detail,bool narrow) => Row(children:[
    Expanded(child:Text(title,style:_v12Type(narrow?21:23,weight:FontWeight.w600,spacing:-.6,height:1.3))),
    const SizedBox(width:8),Text(detail,style:_v12Type(13,weight:FontWeight.w500)),
  ]);

  Widget _v12Booking(bool narrow) {
    final reserve=_v12Reservation(narrow),rates=_v12Rates(narrow);
    return SingleChildScrollView(controller:_v12BookingScroll,child:Column(
      key:const ValueKey('v12-book-page'),crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        SizedBox(height:narrow?18:36),_v12Back(),SizedBox(height:narrow?16:30),
        _v12Heading(_v7('Book a desk','Забронировать место','Đặt chỗ'),
          _v7('Reserve your place now. Choose your pass when you arrive.',
            'Забронируйте место сейчас. Выберите тариф по прибытии.',
            'Đặt chỗ ngay. Chọn gói làm việc khi bạn đến.'),narrow),
        SizedBox(height:narrow?28:36),
        if(narrow)...[reserve,const SizedBox(height:34),rates]
        else Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
          Expanded(flex:100,child:reserve),const SizedBox(width:72),Expanded(flex:118,child:rates),
        ]),
        SizedBox(height:narrow?32:50),_v12Footer(narrow),
      ]));
  }

  Widget _v12Reservation(bool narrow) {
    final status=_liveStatus;
    final dates=[status!=null&&status.todayDate.isNotEmpty?status.todayDate:_serviceDateForOffset(0),
      status!=null&&status.tomorrowDate.isNotEmpty?status.tomorrowDate:_serviceDateForOffset(1)];
    bool available(int i)=>_isWeekdayDate(dates[i])&&_bookingFor(dates[i])==null;
    final selected=available(_v12SelectedDay)?_v12SelectedDay:available(1-_v12SelectedDay)?1-_v12SelectedDay:_v12SelectedDay;
    final canReserve=status!=null&&available(selected)&&!_bookingBusy&&!_v12OpeningReservation;
    String dateLabel(int i) {
      if(_bookingFor(dates[i])!=null)return _v7('Booked','Забронировано','Đã đặt');
      if(!_isWeekdayDate(dates[i]))return _v7('Closed','Закрыто','Đóng cửa');
      final date=DateTime.tryParse(dates[i]);
      return date==null?dates[i]:MaterialLocalizations.of(context).formatShortDate(date);
    }
    return Container(decoration:const BoxDecoration(border:Border(top:BorderSide(color:PublicPalette.ink))),
      padding:EdgeInsets.only(top:narrow?17:22),child:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        _v12SectionHeading(_v7('Free reservation','Бесплатная бронь','Đặt chỗ miễn phí'),'0 VND',narrow),
        SizedBox(height:narrow?16:22),
        Text(_v7('No deposit. No advance payment. Just choose a day.',
          'Без депозита и предоплаты. Просто выберите день.',
          'Không đặt cọc. Không trả trước. Chỉ cần chọn ngày.'),
          style:_v12Type(14,color:PublicPalette.inkMuted,height:1.6)),
        SizedBox(height:narrow?17:22),
        Text(_v7('When are you coming?','Когда вы придёте?','Bạn sẽ đến khi nào?'),
          style:_v12Type(13,weight:FontWeight.w500)),
        const SizedBox(height:12),
        Row(children:[
          for(final i in [0,1])...[
            if(i==1)const SizedBox(width:10),
            Expanded(child:Semantics(selected:selected==i,button:true,child:InkWell(
              onTap:available(i)?()=>_v12SelectDay(i):null,
              child:Container(key:ValueKey('v12-date-$i'),constraints:BoxConstraints(minHeight:narrow?70:76),
                padding:const EdgeInsets.all(13),
                decoration:BoxDecoration(border:Border.all(color:selected==i?PublicPalette.ink:PublicPalette.rule,width:selected==i?2:1)),
                child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
                  Text(i==0?_v7('Today','Сегодня','Hôm nay'):_v7('Tomorrow','Завтра','Ngày mai'),
                    style:_v12Type(15,weight:FontWeight.w600,color:available(i)?PublicPalette.ink:PublicPalette.inkMuted)),
                  const SizedBox(height:4),Text(dateLabel(i),style:_v12Type(12,color:PublicPalette.inkMuted)),
                ]))))),
          ],
        ]),
        const SizedBox(height:18),
        V12ActionSlot(actionKey:_v12BookTarget,child: SizedBox(height:narrow?56:60,
          child:TextButton(key:const ValueKey('v12-reserve'),onPressed:canReserve?()=>unawaited(_v12Reserve(dates[selected])):null,
            style:TextButton.styleFrom(backgroundColor:PublicPalette.ink,disabledBackgroundColor:PublicPalette.ink,
              foregroundColor:PublicPalette.paper,disabledForegroundColor:PublicPalette.paper,
              padding:const EdgeInsets.symmetric(horizontal:18),shape:const RoundedRectangleBorder()),
            child:Row(children:[
              Expanded(child:Text(_bookingBusy||_v12OpeningReservation?'…':_v7('Reserve for free','Забронировать бесплатно','Đặt chỗ miễn phí'),
                style:_v12Type(16,color:PublicPalette.paper,weight:FontWeight.w600))),
              const Icon(Icons.arrow_forward,size:18,color:PublicPalette.paper),
            ])))),
        const SizedBox(height:11),
        Text(_v7('Pay for your workspace pass at reception when you arrive.',
          'Оплатите выбранный тариф на ресепшене по прибытии.',
          'Thanh toán gói làm việc tại quầy lễ tân khi bạn đến.'),
          style:_v12Type(12,color:PublicPalette.inkMuted,height:1.5)),
        if(status==null)...[
          const SizedBox(height:8),TextButton(onPressed:()=>unawaited(_loadPublicState()),
            child:Text(_v7('Load live availability ↻','Обновить наличие мест ↻','Tải chỗ trống ↻'),
              style:_v12Type(12,weight:FontWeight.w500))),
        ],
        if(!_isWeekdayDate(dates[0])||!_isWeekdayDate(dates[1]))Padding(
          padding:const EdgeInsets.only(top:12),child:Text(widget.localization.t('booking_weekend_note'),
            style:_v12Type(12,color:PublicPalette.inkMuted))),
        for(final booking in _bookings.where((b)=>dates.contains(b.serviceDate)))
          Padding(padding:const EdgeInsets.only(top:16),child:_bookingCard(booking,booking.serviceDate==dates[1])),
      ]));
  }

  Widget _v12Rates(bool narrow) {
    final status=_liveStatus;
    final short=_v7Item('coworking-four-hours'),drinks=_v7Item('coworking-month-drink'),monitor=_v7Item('monitor-rental');
    final room=_v7Item('coworking-private-room')??_v7Item('private-room')??_v7Item('private-room-hour');
    final month=status?.baseMonthPassPrice??2500000,monthDrink=drinks?.priceVnd??3000000;
    final perMonth=_v7('/ month','/ месяц','/ tháng'),perDay=_v7('/ day','/ день','/ ngày');
    final perWorkday=_v7('/ workday','/ рабочий день','/ ngày làm việc');
    String daily(int price)=>_v7K((price/22000).round()*1000);
    String billing(int price)=>'${_v12BillingAmount(price)} VND $perMonth';
    return Container(decoration:const BoxDecoration(border:Border(top:BorderSide(color:PublicPalette.ink))),
      padding:EdgeInsets.only(top:narrow?17:22),child:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        _v12SectionHeading(_v7('Workspace rates','Тарифы','Gói làm việc'),'VND',narrow),
        const SizedBox(height:9),
        _v12Rate(_v7('4 hours','4 часа','4 giờ'),_v7('Workspace access for 4 hours','Доступ на 4 часа','Sử dụng không gian 4 giờ'),
          _v7K(short?.priceVnd??100000),'',narrow),
        _v12Rate(_v7('Day pass','День','Vé ngày'),_v7('Drink included','Напиток включён','Bao gồm đồ uống'),
          _v7K(status?.baseDayPassPrice??150000),'',narrow),
        _v12Rate(_v7('Monthly membership','Абонемент на месяц','Gói thành viên tháng'),billing(month),daily(month),perWorkday,narrow),
        _v12Rate(_v7('Monthly + coffee','Месяц + кофе','Gói tháng + cà phê'),
          billing(monthDrink)+'\n'+_v7('A drink every day','Напиток каждый день','Đồ uống mỗi ngày'),
          daily(monthDrink),perWorkday,narrow),
        _v12Rate(_v7('Monitor rental','Аренда монитора','Thuê màn hình'),'',_v7K(monitor?.priceVnd??50000),perDay,narrow),
        InkWell(onTap:()=>unawaited(_launch(_DailyScreenState._telegramUrl)),
          child:_v12Rate(_v7('Private room','Приватная комната','Phòng riêng'),'',
            _v7K(room?.priceVnd??100000),_v7('/ hour','/ час','/ giờ'),narrow)),
        InkWell(onTap:()=>unawaited(_launch(_DailyScreenState._telegramUrl)),
          child:Container(padding:EdgeInsets.symmetric(vertical:narrow?14:17),
            child:Row(children:[
              Expanded(child:Text(_v7('Private office','Отдельный офис','Văn phòng riêng'),
                style:_v12Type(narrow?15:16,weight:FontWeight.w500))),
              Text(_v7('Inquire','Уточнить','Liên hệ'),style:_v12Type(13,weight:FontWeight.w500)),
              const SizedBox(width:6),
              const Icon(Icons.arrow_outward,size:16,color:PublicPalette.ink),
            ]))),
        Text(_v7('Private spaces: contact our team to arrange a booking.',
          'Приватные помещения: свяжитесь с нами для бронирования.',
          'Vui lòng liên hệ để đặt phòng hoặc văn phòng riêng.'),
          style:_v12Type(12,color:PublicPalette.inkMuted,height:1.5)),
        const SizedBox(height:13),
        Text(_v7('Membership rates per workday use 22 working days, rounded to the nearest 1,000 VND.',
          'Цена рабочего дня: 22 рабочих дня в месяц, округление до 1 000 VND.','Giá mỗi ngày làm việc tính theo 22 ngày, làm tròn đến 1.000 VND.'),
          style:_v12Type(12,color:PublicPalette.inkMuted,height:1.55)),
        if(status==null||widget.v7Catalog==null)TextButton(onPressed:(){
          unawaited(_loadPublicState());widget.onRefreshMenu?.call();
        },child:Text(_v7('Reference rates · refresh live prices ↻','Базовые тарифы · обновить цены ↻','Giá tham khảo · tải giá hiện tại ↻'),
          style:_v12Type(11,color:PublicPalette.inkMuted))),
      ]));
  }

  Widget _v12Rate(String name,String desc,String amount,String unit,bool narrow,{bool last=false}) =>
    Container(padding:EdgeInsets.symmetric(vertical:narrow?14:17),
      decoration:last?null:const BoxDecoration(border:Border(bottom:BorderSide(color:PublicPalette.rule))),
      child:Row(children:[
        Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
          Text(name,style:_v12Type(narrow?15:16,weight:FontWeight.w500,height:1.4)),
          if(desc.isNotEmpty)...[const SizedBox(height:4),Text(desc,style:_v12Type(narrow?12:13,color:PublicPalette.inkMuted,height:1.45))],
        ])),
        const SizedBox(width:12),
        Column(crossAxisAlignment:CrossAxisAlignment.end,children:[
          Text(amount,style:_v12Type(narrow?23:last?20:25,weight:FontWeight.w500,spacing:-.6,height:1.15)),
          if(unit.isNotEmpty)...[const SizedBox(height:4),Text(unit,style:_v12Type(12,color:PublicPalette.inkMuted))],
        ]),
      ]));

  Widget _v12MenuPending()=>LayoutBuilder(builder:(context,limits){
    final wide=v12WideOrder(limits.maxWidth);
    final title=_v7('Your order','Ваш заказ','Đơn hàng');
    final order=V12ActionSlot(actionKey:_v12CoffeeTarget,child:Container(height:62,
      padding:const EdgeInsets.symmetric(horizontal:12),
      decoration:BoxDecoration(border:Border.all(color:PublicPalette.ink)),
      child:Row(children:[
        Expanded(child:Text(title,style:_v12Type(wide?19:15,weight:FontWeight.w600))),
        Text(wide?'0':'0 VND',style:_v12Type(14,weight:FontWeight.w600)),
        if(!wide)...[const SizedBox(width:6),const Icon(Icons.arrow_forward,size:16)],
      ])));
    return V12OrderLayout(
      back:IconButton(key:const ValueKey('v12-menu-home'),onPressed:()=>widget.onNavigate(AppRoute.home),
        tooltip:_v7('Home','Главная','Trang chủ'),icon:const Icon(Icons.arrow_back,size:21),
        style:IconButton.styleFrom(minimumSize:const Size(44,44),
          shape:const RoundedRectangleBorder(),foregroundColor:PublicPalette.ink)),
      order:order,
      content:SingleChildScrollView(child:Padding(padding:const EdgeInsets.symmetric(vertical:20),
        child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
          Text(_v7('Loading the live menu…','Загружаем меню…','Đang tải thực đơn…'),
            style:_v12Type(15,color:PublicPalette.inkMuted)),
          const SizedBox(height:12),
          TextButton(onPressed:widget.onRefreshMenu,child:Text(_v7('Refresh menu','Обновить меню','Tải lại thực đơn'),style:_v12Type(13))),
        ]))),
      details:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        Expanded(child:Center(child:Text(_v7('Choose a drink','Выберите напиток','Chọn đồ uống'),
          style:_v12Type(14,color:PublicPalette.inkMuted)))),
        const Divider(height:1,color:PublicPalette.rule),
        const SizedBox(height:16),
        Row(children:[Expanded(child:Text(_v7('Total','Итого','Tổng cộng'),style:_v12Type(14))),
          Text('0 VND',style:_v12Type(17,weight:FontWeight.w600))]),
        const SizedBox(height:12),
        Container(height:56,decoration:BoxDecoration(border:Border.all(color:PublicPalette.rule)),
          alignment:Alignment.center,child:Text(_v7('Pay','Оплатить','Thanh toán'),style:_v12Type(15,color:PublicPalette.inkMuted))),
      ]));
  });

}

TextStyle _v12Type(double size,{Color color=PublicPalette.ink,FontWeight weight=FontWeight.w400,
  double height=1.3,double spacing=0})=>TextStyle(fontFamily:'Inter',fontSize:size,
    color:color,fontWeight:weight,height:height,letterSpacing:spacing);

Widget _v12Action({required Key key,required String title,required String subtitle,required bool narrow,
  required bool filled,required VoidCallback onTap}) {
  final ink=filled?PublicPalette.paper:PublicPalette.ink;
  final sub=filled?PublicPalette.paper.withValues(alpha:.85):PublicPalette.inkMuted;
  return Material(color:filled?PublicPalette.ink:PublicPalette.paper,
    child:InkWell(key:key,onTap:onTap,child:Container(
      constraints:BoxConstraints(minHeight:narrow?105:94),
      decoration:BoxDecoration(border:Border.all(color:PublicPalette.ink)),
      padding:EdgeInsets.symmetric(horizontal:narrow?12:23,vertical:narrow?14:18),
      child:narrow?Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Text(title,style:_v12Type(17,color:ink,weight:FontWeight.w600,height:1.25,spacing:-.42)),
        const SizedBox(height:6),Text(subtitle,style:_v12Type(13,color:sub,height:1.45)),
        const SizedBox(height:8),Align(alignment:Alignment.centerRight,child:Icon(Icons.arrow_forward,color:ink,size:18)),
      ]):Row(children:[
        Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
          Text(title,style:_v12Type(21,color:ink,weight:FontWeight.w600,height:1.25,spacing:-.52)),
          const SizedBox(height:8),Text(subtitle,style:_v12Type(14,color:sub,height:1.45)),
        ])),
        const SizedBox(width:12),Icon(Icons.arrow_forward,color:ink,size:20),
      ]),
    )));
}

class _V12Utility extends StatelessWidget {
  const _V12Utility({required this.title,required this.subtitle,required this.onTap,this.external=false});
  final String title,subtitle;
  final VoidCallback onTap;
  final bool external;
  @override
  Widget build(BuildContext context) {
    final narrow=MediaQuery.sizeOf(context).width<820;
    return InkWell(onTap:(){_v7Haptic();onTap();},
      child:Padding(padding:EdgeInsets.symmetric(vertical:narrow?24:32),
        child:Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
          Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
            Text(title,style:_v12Type(narrow?16:17,weight:FontWeight.w500,height:1.35,spacing:-.3)),
            const SizedBox(height:7),Text(subtitle,style:_v12Type(13,color:PublicPalette.inkMuted,height:1.55)),
          ])),const SizedBox(width:8),Icon(external?Icons.north_east:Icons.arrow_forward,size:16,color:PublicPalette.ink),
        ])));
  }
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
  bool? _signedIn;
  bool _busy = false;
  String _t(String en, String ru, String vi) => _v7Text(widget.localization, en, ru, vi);
  @override
  void initState() { super.initState(); WidgetsBinding.instance.addObserver(this); }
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
        title: Text('Wi-Fi', style: _v12Type(28,weight:FontWeight.w600)),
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
  Widget build(BuildContext context)=>_V12Utility(title:'Wi-Fi',
    subtitle:_busy?'…':_signedIn==false?_t('Sign in to connect','Войдите для доступа','Đăng nhập để kết nối'):_t('Connect','Подключиться','Kết nối'),
    onTap:()=>unawaited(_open()));
}
