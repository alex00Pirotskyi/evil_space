import 'brand_surface.dart' show evilFrameless;

enum AppRoute {
  home('/'),
  book('/book'),
  menu('/menu'),
  qr('/qr'),
  adminMenu('/admin/menu'),
  admin('/admin');

  const AppRoute(this.path);

  final String path;

  static AppRoute fromUri(Uri uri) {
    final path = uri.path.toLowerCase().replaceAll(RegExp(r'/+$'), '');
    final normalized = path.isEmpty ? '/' : path;

    // Old booking links open the same reservation dialog as the homepage.
    // Legacy builds keep their existing landing-page redirect.
    if (normalized == '/book' && evilFrameless) return AppRoute.book;
    if (normalized == '/menu') {
      return AppRoute.menu;
    }

    if (normalized == '/qr') {
      return AppRoute.qr;
    }

    if (normalized == '/admin/menu' || normalized.startsWith('/admin/menu/')) {
      return AppRoute.adminMenu;
    }

    if (normalized == '/admin' || normalized.startsWith('/admin/')) {
      return AppRoute.admin;
    }

    // Legacy deep links intentionally resolve to the one-page landing site.
    return AppRoute.home;
  }
}
