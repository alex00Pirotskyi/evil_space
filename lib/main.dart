import 'package:flutter/material.dart';
import 'package:flutter_web_plugins/url_strategy.dart';

import 'package:evil_space/app_router.dart';
import 'package:evil_space/brand_surface.dart';
import 'package:evil_space/persistent_localization.dart';
import 'package:evil_space/v12_boot_intent.dart';

void main() {
  usePathUrlStrategy();
  runApp(const EvilSpaceApp());
}

class EvilSpaceApp extends StatefulWidget {
  const EvilSpaceApp({super.key});

  @override
  State<EvilSpaceApp> createState() => _EvilSpaceAppState();
}

class _EvilSpaceAppState extends State<EvilSpaceApp> {
  late final PersistentLocalizationController _localization;
  late final EvilSpaceRouterDelegate _routerDelegate;
  late final ThemeData _theme;

  @override
  void initState() {
    super.initState();
    _localization = PersistentLocalizationController.fromPlatform();
    _routerDelegate = EvilSpaceRouterDelegate(localization: _localization);
    if (evilFrameless) WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) notifyV12FirstFrame();
    });
    _theme = ThemeData(
      useMaterial3: true,
      fontFamily: evilFrameless ? 'Inter' : null,
      brightness: evilFrameless ? Brightness.dark : Brightness.light,
      scaffoldBackgroundColor: PublicPalette.paper,
      colorScheme: const ColorScheme(
        brightness: evilFrameless ? Brightness.dark : Brightness.light,
        error: Color(0xFFB65D59), onError: Colors.white,
        secondary: PublicPalette.ink, onSecondary: PublicPalette.paperLift,
        surface: PublicPalette.paper,
        onSurface: PublicPalette.ink,
        primary: PublicPalette.ink,
        onPrimary: PublicPalette.paperLift,
        outline: PublicPalette.ink,
        outlineVariant: PublicPalette.rule,
      ),
      splashFactory: NoSplash.splashFactory,
      focusColor: PublicPalette.inkFaint,
      highlightColor: Colors.transparent,
      textSelectionTheme: const TextSelectionThemeData(
        cursorColor: PublicPalette.ink,
        selectionColor: Color(0x55AAA79D),
        selectionHandleColor: PublicPalette.ink,
      ),
      snackBarTheme: const SnackBarThemeData(
        backgroundColor: PublicPalette.ink,
        contentTextStyle: TextStyle(color: PublicPalette.paperLift),
      ),
    );
  }

  @override
  void dispose() {
    _routerDelegate.dispose();
    _localization.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      debugShowCheckedModeBanner: false,
      title: 'Evil Space | Coworking Space in Nha Trang',
      theme: _theme,
      routerDelegate: _routerDelegate,
      routeInformationParser: const EvilSpaceRouteParser(),
    );
  }
}
