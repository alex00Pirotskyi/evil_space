part of 'app_shell.dart';

class _EditorialIcon extends StatelessWidget {
  const _EditorialIcon(this.name, {this.size = 24, this.color = PublicPalette.ink});
  final String name;
  final double size;
  final Color color;
  @override
  Widget build(BuildContext context) => SizedBox.square(dimension: size,
    child: CustomPaint(painter: _EditorialIconPainter(name, color)));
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

