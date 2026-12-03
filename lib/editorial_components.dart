part of 'app_shell.dart';

// V9 antique-gold editorial design system. Presentation only; all business callbacks stay in
// frameless_home.dart. Vector strokes share a 24x24 canvas and 1.65px weight.
const _editorialGap = 16.0;
const _editorialAccent = GoldInlay.small;
TextStyle _editorialKicker(double size, {Color color = _editorialAccent}) =>
    _serif(size, color: color, height: 1.25).copyWith(letterSpacing: .65);
TextStyle _editorialBody(double size) =>
    _serif(size, color: PublicPalette.inkMuted, height: 1.3);

class _EditorialIcon extends StatelessWidget {
  const _EditorialIcon(this.name, {this.size = 24, this.color = GoldInlay.small});
  final String name;
  final double size;
  final Color color;
  @override
  Widget build(BuildContext context) => SizedBox.square(dimension: size,
    child: CustomPaint(painter: _EditorialIconPainter(name, GoldInlay.colorOf(context, base: color))));
}

class _EditorialIconPainter extends CustomPainter {
  const _EditorialIconPainter(this.name, this.color);
  final String name;
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24, size.height / 24);
    final p = Paint()..color = color..style = PaintingStyle.stroke
      ..strokeWidth = 1.65..strokeCap = StrokeCap.round..strokeJoin = StrokeJoin.round;
    void line(double x, double y, double xx, double yy) =>
        canvas.drawLine(Offset(x,y), Offset(xx,yy), p);
    void path(List<Offset> points, {bool close = false}) {
      final q = Path()..moveTo(points.first.dx, points.first.dy);
      for (final v in points.skip(1)) { q.lineTo(v.dx, v.dy); }
      if (close) q.close();
      canvas.drawPath(q, p);
    }
    switch (name) {
      case 'account':
        canvas.drawCircle(const Offset(12,7.5), 3.6, p);
        canvas.drawPath(Path()..moveTo(4.8,21)..lineTo(4.8,19)
          ..cubicTo(4.8,12.8,19.2,12.8,19.2,19)..lineTo(19.2,21), p);
        break;
      case 'wifi':
        canvas.drawArc(Rect.fromCenter(center: Offset(12,21),width: 25,height: 25), -2.39,1.64,false,p);
        canvas.drawArc(Rect.fromCenter(center: Offset(12,21),width: 17,height: 17), -2.39,1.64,false,p);
        canvas.drawArc(Rect.fromCenter(center: Offset(12,21),width: 9,height: 9), -2.39,1.64,false,p);
        canvas.drawCircle(const Offset(12,21),.85,p..style=PaintingStyle.fill);
        break;
      case 'review':
        path(const [Offset(12,2.8),Offset(14.9,9),Offset(21.7,9.8),
          Offset(16.8,14.5),Offset(18,21.2),Offset(12,18),
          Offset(6,21.2),Offset(7.2,14.5),Offset(2.3,9.8),Offset(9.1,9)],close:true);
        break;
      case 'location':
        canvas.drawPath(Path()..moveTo(12,22)..cubicTo(9,18,4.5,13.9,4.5,9.5)
          ..cubicTo(4.5,-.2,19.5,-.2,19.5,9.5)..cubicTo(19.5,13.9,15,18,12,22)..close(),p);
        canvas.drawCircle(const Offset(12,9.5),2.5,p);
        break;
      case 'external':
        line(5,19,19,5); line(10,5,19,5); line(19,5,19,14);
        break;
      case 'instagram':
        canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(3,3,18,18),const Radius.circular(5)),p);
        canvas.drawCircle(const Offset(12,12),4.1,p);
        canvas.drawCircle(const Offset(17.6,6.4),.9,p..style=PaintingStyle.fill);
        break;
      case 'telegram':
        path(const [Offset(2.5,10.5),Offset(21.5,3.8),Offset(17.5,20.5),Offset(11.1,15.8),Offset(7.5,19),Offset(8.4,13),Offset(2.5,10.5)]);
        line(8.4,13,16.8,7.5); line(11.1,15.8,8.4,13);
        break;
      case 'zalo':
        canvas.drawPath(Path()..moveTo(7,20)..lineTo(3,21)..lineTo(4,17)
          ..quadraticBezierTo(2,14,2,10.5)..quadraticBezierTo(2,3,12,3)
          ..quadraticBezierTo(22,3,22,10.5)..quadraticBezierTo(22,20,12,20)..close(),p);
        final t=TextPainter(text:TextSpan(text:'Zalo',style:TextStyle(
          color:color,fontSize:7.5,fontWeight:FontWeight.w600,letterSpacing:-.3)),
          textDirection:TextDirection.ltr)..layout();
        t.paint(canvas,Offset((24-t.width)/2,10.5-t.height/2));
        t.dispose();
        break;
      case 'whatsapp':
        canvas.drawPath(Path()..moveTo(5,18)..lineTo(3,22)..lineTo(8,20)
          ..cubicTo(14,23,22,18,22,12)..cubicTo(22,5,17,2,12,2)
          ..cubicTo(5,2,2,7,2,12)..quadraticBezierTo(2,15,5,18)..close(),p);
        canvas.drawPath(Path()..moveTo(8,7)..lineTo(6.8,9)
          ..cubicTo(7,12.6,11.4,17,15,17.2)..lineTo(17,15.5)
          ..lineTo(13.9,13.7)..lineTo(12.7,14.7)
          ..quadraticBezierTo(9.2,12.7,9.1,10.5)..lineTo(10.1,9.4)..close(),p);
        break;
      default:
        line(3,12,20,12); line(14,6,20,12); line(20,12,14,18);
    }
    canvas.restore();
  }
  @override
  bool shouldRepaint(covariant _EditorialIconPainter oldDelegate) =>
      name != oldDelegate.name || color != oldDelegate.color;
}

double _editorialTextHeight(BuildContext context, Iterable<String> texts,
    TextStyle style, double width, double minimum) {
  double result = minimum;
  for (final text in texts) {
    final painter = TextPainter(text: TextSpan(text:text,
      style:DefaultTextStyle.of(context).style.merge(style)),
      textDirection:Directionality.of(context),textScaler:MediaQuery.textScalerOf(context))
      ..layout(maxWidth:width < 1 ? 1 : width);
    final measured = painter.height.ceilToDouble()+3;
    if (measured > result) result=measured;
    painter.dispose();
  }
  return result;
}

Widget _editorialSlot(String label, double height, TextStyle style,
    {bool centered = true}) => SizedBox(height:height,width:double.infinity,
  child: Align(alignment:centered ? Alignment.center : Alignment.topLeft,
    child:Text(label,textAlign:centered ? TextAlign.center : TextAlign.start,style:style)));

class _EditorialRateData {
  const _EditorialRateData(this.name,this.amount,this.detail,this.onTap,{this.badge='',this.extra=''});
  final String name,amount,detail,badge,extra;
  final VoidCallback onTap;
}

class _EditorialRatePair extends StatelessWidget {
  const _EditorialRatePair({required this.left,required this.right,required this.narrow});
  final _EditorialRateData left,right;
  final bool narrow;
  @override
  Widget build(BuildContext context) => LayoutBuilder(builder:(context,limits) {
    final gap=_editorialGap;
    final width=(limits.maxWidth-gap)/2-8;
    final labelStyle=_editorialBody(narrow ? 14 : 16);
    final badgeStyle=_editorialKicker(10,color:GoldInlay.small);
    final detailStyle=_editorialBody(narrow ? 12 : 14);
    final extraStyle=_serif(narrow ? 13 : 15,color:_editorialAccent,height:1.2);
    final priceStyle=GoldInlay.engraved(context, _serif(narrow ? 42 : 56,height:1.1));
    final badgeHeight=left.badge.isEmpty&&right.badge.isEmpty ? 0.0 :
      _editorialTextHeight(context,[left.badge,right.badge],badgeStyle,width,18);
    final labelHeight=_editorialTextHeight(context,[left.name,right.name],labelStyle,width,24);
    final detailHeight=_editorialTextHeight(context,[left.detail,right.detail],detailStyle,width,20);
    final extraHeight=left.extra.isEmpty&&right.extra.isEmpty ? 0.0 :
      _editorialTextHeight(context,[left.extra,right.extra],extraStyle,width,22);
    final priceHeight=MediaQuery.textScalerOf(context).scale(narrow ? 55 : 73);
    Widget cell(_EditorialRateData d) => Material(color:Colors.transparent,
      child: InkWell(onTap:(){_v7Haptic();d.onTap();},
        hoverColor:const Color(0x08FFFFFF),splashColor:Colors.transparent,
        child:Padding(padding:const EdgeInsets.symmetric(horizontal:4,vertical:8),
          child:Column(children:[
            if(badgeHeight>0)...[_editorialSlot(d.badge,badgeHeight,badgeStyle),const SizedBox(height:4)],
            _editorialSlot(d.name,labelHeight,labelStyle),
            SizedBox(height:priceHeight,child:Center(child:FittedBox(fit:BoxFit.scaleDown,
              child:Text.rich(TextSpan(children:[
                TextSpan(text:d.amount.endsWith('k')?d.amount.substring(0,d.amount.length-1):d.amount,style:priceStyle),
                if(d.amount.endsWith('k'))TextSpan(text:'k',style:_serif(narrow?19:23,color:_editorialAccent)),
              ]))))),
            _editorialSlot(d.detail,detailHeight,detailStyle),
            if(extraHeight>0)...[const SizedBox(height:4),_editorialSlot(d.extra,extraHeight,extraStyle)],
          ]))));
    return Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
      Expanded(child:cell(left)),SizedBox(width:gap),Expanded(child:cell(right))]);
  });
}

class _EditorialPrimaryData {
  const _EditorialPrimaryData(this.id,this.kicker,this.title,this.subtitle,this.onTap);
  final String id,kicker,title,subtitle;
  final VoidCallback onTap;
}
class _EditorialPrimaryPair extends StatelessWidget {
  const _EditorialPrimaryPair({required this.left,required this.right,required this.narrow,required this.gap});
  final _EditorialPrimaryData left,right;
  final bool narrow;
  final double gap;
  @override
  Widget build(BuildContext context) => LayoutBuilder(builder:(context,limits) {
    final width=(limits.maxWidth-gap)/2;
    final kick=_editorialKicker(narrow?10:11);
    final titleStyle=GoldInlay.engraved(context, _serif(narrow?22:30,height:1.15));
    final sub=_editorialBody(narrow?12:14);
    final kh=_editorialTextHeight(context,[left.kicker,right.kicker],kick,width,16);
    final th=_editorialTextHeight(context,[left.title,right.title],titleStyle,width,narrow?28:38);
    final sh=_editorialTextHeight(context,[left.subtitle,right.subtitle],sub,width,18);
    Widget cell(_EditorialPrimaryData d)=>Semantics(key:ValueKey('v9-action-${d.id}'),
      button:true,child:Material(color:Colors.transparent,child:InkWell(
        onTap:(){_v7Haptic();d.onTap();},splashColor:Colors.transparent,
        hoverColor:const Color(0x09FFFFFF),
        child:ConstrainedBox(constraints:BoxConstraints(minHeight:narrow?112:132),
          child:Padding(padding:const EdgeInsets.symmetric(vertical:12),
            child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
              _editorialSlot(d.kicker,kh,kick,centered:false),
              const SizedBox(height:6),
              _editorialSlot(d.title,th,titleStyle,centered:false),
              const SizedBox(height:6),
              _editorialSlot(d.subtitle,sh,sub,centered:false),
              const SizedBox(height:12),
              const _EditorialIcon('arrow',size:24,color:_editorialAccent),
            ]))))));
    return Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
      Expanded(child:cell(left)),SizedBox(width:gap),Expanded(child:cell(right))]);
  });
}
class _EditorialUtilityAction extends StatelessWidget {
  const _EditorialUtilityAction({required this.id,required this.icon,required this.title,
    required this.subtitle,required this.onTap,required this.narrow,this.trailing});
  final String id,icon,title,subtitle;
  final VoidCallback onTap;
  final bool narrow;
  final String? trailing;
  @override
  Widget build(BuildContext context)=>Semantics(key:ValueKey('v9-action-$id'),button:true,
    child:Material(color:Colors.transparent,child:InkWell(
      onTap:(){_v7Haptic();onTap();},hoverColor:const Color(0x09FFFFFF),splashColor:Colors.transparent,
      child:ConstrainedBox(constraints:BoxConstraints(minHeight:narrow?96:112),
        child:Padding(padding:const EdgeInsets.symmetric(vertical:12,horizontal:2),
          child:Column(mainAxisSize:MainAxisSize.min,children:[
            _EditorialIcon(icon,size:24,color:_editorialAccent),
            const SizedBox(height:10),
            Text(title,textAlign:TextAlign.center,style:_serif(narrow?17:20,height:1.2)),
            const SizedBox(height:6),
            Text(subtitle,textAlign:TextAlign.center,style:_editorialBody(narrow?12:14)),
            if(trailing!=null)...[const SizedBox(height:8),
              Text(trailing!,textAlign:TextAlign.center,style:_serif(13,color:_editorialAccent,height:1.3))],
          ]))))));
}
