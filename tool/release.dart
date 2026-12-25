import 'dart:async';
import 'dart:convert';
import 'dart:io';

const _minimumFlutter = _Version(3, 47, 2);
const _wranglerVersionPath = 'tool/wrangler_version.txt';
const _productionHealthUrl = 'https://evils.space/api/health';

Future<void> main(List<String> args) async {
  final verifyOnly = args.contains('--verify-only');
  final buildOnly = args.contains('--build-only');
  if (verifyOnly && buildOnly) {
    _die('Choose either --verify-only or --build-only, not both.');
  }

  stdout.writeln('EVIL SPACE - PRODUCTION RELEASE');
  stdout.writeln('===============================');

  await _verifyFlutterVersion();

  if (!verifyOnly && !buildOnly) {
    await _verifyCloudflareAccess();
  }

  await _run('flutter', ['pub', 'get']);
  await _run('flutter', ['analyze', '--no-pub', '--no-fatal-infos']);
  await _run('flutter', ['test', '--no-pub']);
  await _run('flutter', ['test', '--no-pub', '--dart-define=EVIL_FRAMELESS=true', 'test/v12_unfolding_test.dart', 'test/v12_menu_test.dart']);
  await _run('node', ['--check', 'worker/index.js']);
  await _run('node', ['--check', 'worker/entry.js']);
  await _run('node', ['--check', 'worker/app.js']);
  await _run('node', ['--check', 'worker/admin_worker.js']);
  await _run('node', ['--check', 'worker/admin_review.js']);
  await _run('node', ['--check', 'worker/secure_entry.js']);
  await _run('node', ['--check', 'worker/seo_pages.js']);
  await _run('node', ['--check', 'tool/build_seo.mjs']);
  await _run('node', ['--check', 'worker/security.js']);
  await _run('node', ['--check', 'worker/telegram.js']);
  await _run('node', ['--check', 'worker/menu.js']);
  await _run('node', ['--check', 'worker/income.js']);
  await _run('node', ['--check', 'worker/income_dashboard.js']);
  await _run('node', ['--check', 'worker/income_dashboard_test.mjs']);
  await _run('node', ['--check', 'worker/casso_webhook.js']);
  await _run('node', ['--check', 'worker/menu_i18n.js']);
  await _run('node', ['--check', 'worker/menu_cart.js']);
  await _run('node', ['--check', 'worker/menu_options.js']);
  await _run('node', ['--check', 'worker/menu_builder.js']);
  await _run('node', ['--check', 'worker/promo_engine.js']);
  await _run('node', ['--check', 'worker/menu_telegram.js']);
  await _run('node', ['--check', 'worker/customer_account.js']);
  await _run('node', ['--check', 'worker/google_account.js']);
  await _run('node', ['--check', 'worker/vietqr.js']);
  await _run('node', ['--check', 'worker/booking_rules.js']);
  await _run('node', ['--check', 'worker/pricing.js']);
  await _run('node', ['--check', 'worker/menu_catalog_policy.js']);
  await _run('node', ['--check', 'worker/menu_catalog_policy_test.mjs']);
  await _run('node', ['--check', 'worker/vcb_bookmarklet_bridge.js']);
  await _run('node', ['--check', 'worker/vcb_bookmarklet_bridge_test.mjs']);
  await _run('node', ['--check', 'worker/integration_test.mjs']);
  await _run('node', ['--check', 'worker/menu_i18n_test.mjs']);
  await _run('node', ['--check', 'worker/menu_cart_test.mjs']);
  await _run('node', ['--check', 'worker/menu_options_test.mjs']);
  await _run('node', ['--check', 'worker/menu_builder_test.mjs']);
  await _run('node', ['--check', 'worker/promo_engine_test.mjs']);
  await _run('node', ['--check', 'worker/customer_account_test.mjs']);
  await _run('node', ['--check', 'worker/google_account_test.mjs']);
  await _run('node', ['--check', 'worker/vietqr_test.mjs']);
  await _run('node', ['--check', 'web/google_sign_in.js']);
  await _run('node', [
    '--test',
    'worker/security_test.mjs',
    'worker/telegram_test.mjs',
    'worker/booking_rules_test.mjs',
    'worker/pricing_test.mjs',
    'worker/menu_i18n_test.mjs',
    'worker/menu_cart_test.mjs',
    'worker/menu_options_test.mjs',
    'worker/menu_builder_test.mjs',
    'worker/promo_engine_test.mjs',
    'worker/customer_account_test.mjs',
    'worker/google_account_test.mjs',
    'worker/vietqr_test.mjs',
  ]);
  await _run('node', ['--test', 'worker/vcb_bookmarklet_bridge_test.mjs']);
  await _run('node', ['--test', 'worker/menu_catalog_policy_test.mjs']);
  await _run('node', ['worker/integration_test.mjs']);
  await _run('node', ['--test', 'test/seo_site_test.mjs']);
  await _run('node', ['--test', 'worker/wifi_test.mjs', 'worker/living_home_test.mjs']);

  if (verifyOnly) {
    stdout.writeln('Verification complete. No build or deployment performed.');
    return;
  }

  final webOutput = Directory('build/web');
  if (webOutput.existsSync()) {
    webOutput.deleteSync(recursive: true);
  }

  await _run('flutter', [
    'build',
    'web',
    '--release',
    '--wasm',
    '--no-pub',
    '--dart-define=EVIL_SPACE_ADMIN_PREVIEW=true',
    '--dart-define=EVIL_FRAMELESS=true',
    '--dart-define=EVIL_SPACE_STAGING=false',
    '--no-web-resources-cdn',
  ]);
  await _run('node', ['--check', 'build/web/flutter_bootstrap.js']);
  await _run('node', ['tool/build_seo.mjs', 'build/web']);
  await _run('node', ['tool/prepare_living_release.mjs', 'build/web']);
  await _run('dart', ['run', 'tool/verify_release.dart', 'build/web']);

  if (Platform.environment['EVIL_RELEASE_BROWSER_TEST'] == '1') {
    await _run('node', ['tool/living_release_smoke.cjs']);
  }

  if (buildOnly) {
    stdout.writeln('Optimized Wasm release build is ready in build/web.');
    return;
  }

  final deployCheck = Directory('.wrangler/deploy-check');
  if (deployCheck.existsSync()) deployCheck.deleteSync(recursive: true);
  await _run(
    'npx',
    _wranglerArgs(['deploy', '--dry-run', '--outdir', deployCheck.path]),
  );

  await _verifyRecoveryPoint();
  await _run(
    'npx',
    _wranglerArgs([
      'd1',
      'migrations',
      'apply',
      'evil-space',
      '--remote',
    ]),
    confirm: true,
  );
  await _run('npx', _wranglerArgs(['deploy']));
  await _verifyProductionHealth();
  if (_tokenDeployment) await _checkWorker(afterDeploy: true);

  stdout.writeln('');
  stdout.writeln('EVIL SPACE DEPLOYED SUCCESSFULLY.');
}

// Require a retrievable recovery point before changing live schema. Log its
// time, never customer data or the contents of the database.
Future<void> _verifyRecoveryPoint() async {
  final timestamp = DateTime.now().toUtc().subtract(const Duration(seconds: 10))
      .toIso8601String();
  final response = await Process.run(
    'npx',
    _wranglerArgs([
      'd1', 'time-travel', 'info', 'evil-space', '--json',
      '--timestamp', timestamp,
    ]),
    runInShell: Platform.isWindows,
  );
  if (response.exitCode != 0) {
    stderr.write(response.stderr);
    _die('Cannot verify the pre-migration D1 recovery point.');
  }
  final data = jsonDecode(response.stdout.toString());
  if (data is! Map || (data['bookmark'] ?? '').toString().isEmpty) {
    _die('No recovery bookmark returned by D1.');
  }
  stdout.writeln('D1 pre-migration recovery point verified at $timestamp');
}

Future<void> _verifyFlutterVersion() async {
  final result = await Process.run(
    'flutter',
    ['--version'],
    runInShell: Platform.isWindows,
  );
  stdout.write(result.stdout);
  stderr.write(result.stderr);
  if (result.exitCode != 0) {
    _die('Could not run flutter --version.');
  }

  final text = '${result.stdout}\n${result.stderr}';
  final match = RegExp(r'Flutter\s+(\d+)\.(\d+)\.(\d+)').firstMatch(text);
  if (match == null) _die('Could not parse Flutter version.');

  final installed = _Version(
    int.parse(match.group(1)!),
    int.parse(match.group(2)!),
    int.parse(match.group(3)!),
  );
  if (installed.compareTo(_minimumFlutter) < 0) {
    _die(
      'Flutter $installed is too old. Evil Space requires '
      'Flutter $_minimumFlutter or newer.',
    );
  }
}

// Check the deployed service with the account selected by CI. A global account
// listing cannot establish access to this Worker. Wrangler returns binding names
// and types only. Never forward its raw output to the release log.
String workerReadiness(String json) {
  final Object? entries;
  try {
    entries = jsonDecode(json);
  } on FormatException {
    return 'Worker binding check inconclusive';
  }
  if (entries is! List) return 'Worker binding check inconclusive';
  final names = <String>{
    for (final entry in entries)
      if (entry is Map && entry['type'] == 'secret_text' && entry['name'] is String)
        entry['name'] as String,
  };
  const key = 'OPENAI_API_KEY';
  final candidates = names.where((name) => name.trim() == key).length;
  final ai = names.contains(key)
      ? 'present'
      : switch (candidates) {
          0 => 'missing',
          1 => 'present (surrounding whitespace)',
          _ => 'ambiguous',
        };
  final bot = names.containsAll({'TELEGRAM_BOT_TOKEN', 'TELEGRAM_WEBHOOK_SECRET'});
  return 'Worker secret bindings | OpenAI $ai'
      ' | Telegram ${bot ? "present" : "incomplete"}';
}

String releaseAccessError(String target, String output) {
  final code = RegExp(r'\[code:\s*(\d{3,6})\]').firstMatch(output)?.group(1);
  if (code == '9109' || code == '6003') {
    return 'Cloudflare rejected the deployment token ($code) for $target. '
        'Check CLOUDFLARE_API_TOKEN in the repository Actions secrets.';
  }
  return 'Cloudflare $target access check failed${code == null ? "" : " ($code)"}. '
      'Check the account, resource and deployment token permissions.';
}

bool get _tokenDeployment =>
    (Platform.environment['CLOUDFLARE_ACCOUNT_ID'] ?? '').trim().isNotEmpty &&
    (Platform.environment['CLOUDFLARE_API_TOKEN'] ?? '').trim().isNotEmpty;

Future<void> _checkWorker({bool afterDeploy = false}) async {
  final check = await Process.run(
    'npx',
    _wranglerArgs(['secret', 'list', '--name', 'evil-space', '--format', 'json']),
    environment: {'WRANGLER_SEND_METRICS': 'false'},
    runInShell: Platform.isWindows,
  );
  if (check.exitCode != 0) {
    final reason = releaseAccessError('Worker', '${check.stdout}\n${check.stderr}');
    if (!afterDeploy) _die(reason);
    stderr.writeln('Deployment completed but post-deploy check failed. $reason');
    return;
  }
  stdout.writeln(workerReadiness(check.stdout.toString().trim()));
}

Future<void> _verifyCloudflareAccess() async {
  stdout.writeln('');
  stdout.writeln('> checking Cloudflare authentication and D1 access');

  if (_tokenDeployment) {
    await _checkWorker();
  } else {
    final whoami = await Process.run(
      'npx',
      _wranglerArgs(['whoami']),
      runInShell: Platform.isWindows,
    );
    if (whoami.exitCode != 0) _cloudflareAuthDie();
  }

  final d1 = await Process.run(
    'npx',
    _wranglerArgs([
      'd1',
      'migrations',
      'list',
      'evil-space',
      '--remote',
    ]),
    runInShell: Platform.isWindows,
  );
  if (d1.exitCode != 0) {
    final output = '${d1.stdout}\n${d1.stderr}';
    if (_tokenDeployment) _die(releaseAccessError('D1', output));
    if (output.contains('7403') ||
        output.contains('not valid or is not authorized')) {
      _cloudflareAuthDie();
    }
    _die('Cloudflare D1 preflight failed. Fix Wrangler access and retry the release.');
  }

  stdout.writeln('Cloudflare D1 access: OK');
}

List<String> _wranglerArgs(List<String> arguments) {
  return ['--yes', _wranglerPackage(), ...arguments];
}

String _wranglerPackage() {
  final file = File(_wranglerVersionPath);
  if (!file.existsSync()) {
    _die('Missing $_wranglerVersionPath.');
  }
  final version = file.readAsStringSync().trim();
  if (!RegExp(r'^4\.\d+\.\d+$').hasMatch(version)) {
    _die('Invalid Wrangler version in $_wranglerVersionPath: $version');
  }
  return 'wrangler@$version';
}

Future<void> _verifyProductionHealth() async {
  Object? lastError;
  for (var attempt = 0; attempt < 3; attempt += 1) {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 5);
    try {
      final request = await client.getUrl(Uri.parse(_productionHealthUrl));
      request.headers.set(HttpHeaders.cacheControlHeader, 'no-cache');
      final response = await request.close();
      final body = await utf8.decoder.bind(response).join();
      if (response.statusCode == HttpStatus.ok) {
        final decoded = jsonDecode(body);
        if (decoded is Map<String, dynamic> &&
            decoded['ok'] == true &&
            decoded['service'] == 'evil-space') {
          stdout.writeln('Production health check: OK');
          return;
        }
      }
      lastError = 'HTTP ${response.statusCode}: $body';
    } catch (error) {
      lastError = error;
    } finally {
      client.close(force: true);
    }
    await Future<void>.delayed(const Duration(seconds: 1));
  }
  _die('Deployment completed but production health check failed: $lastError');
}

Never _cloudflareAuthDie() {
  final wrangler = _wranglerPackage();
  _die(
    'Wrangler is not authorized for the Evil Space Cloudflare account.\n'
    'Run these commands once:\n'
    '  npx --yes $wrangler logout\n'
    '  npx --yes $wrangler login\n'
    '  npx --yes $wrangler whoami\n'
    'Then run make deploy-local again (or run the GitHub production workflow).',
  );
}

Future<void> _run(
  String executable,
  List<String> arguments, {
  bool confirm = false,
}) async {
  stdout.writeln('');
  stdout.writeln('> $executable ${arguments.join(' ')}');

  final process = await Process.start(
    executable,
    arguments,
    runInShell: Platform.isWindows,
    mode: ProcessStartMode.normal,
  );

  final stdoutDone = stdout.addStream(process.stdout);
  final stderrDone = stderr.addStream(process.stderr);

  if (confirm) {
    process.stdin.writeln('y');
    await process.stdin.flush();
  }
  await process.stdin.close();

  final exitCode = await process.exitCode;
  await Future.wait([stdoutDone, stderrDone]);
  if (exitCode != 0) {
    _die('$executable failed with exit code $exitCode.');
  }
}

Never _die(String message) {
  stderr.writeln('');
  stderr.writeln('RELEASE FAILED: $message');
  exit(1);
}

class _Version implements Comparable<_Version> {
  const _Version(this.major, this.minor, this.patch);

  final int major;
  final int minor;
  final int patch;

  @override
  int compareTo(_Version other) {
    final majorResult = major.compareTo(other.major);
    if (majorResult != 0) return majorResult;
    final minorResult = minor.compareTo(other.minor);
    if (minorResult != 0) return minorResult;
    return patch.compareTo(other.patch);
  }

  @override
  String toString() => '$major.$minor.$patch';
}
