import 'dart:io';

/// Deploy functional V7 staging; never touch production D1.
Future<void> main(List<String> args) async {
  if (args.any((argument) => argument != '--build-only')) {
    stderr.writeln('Usage: dart run tool/debug.dart [--build-only]');
    exitCode = 64;
    return;
  }

  final buildOnly = args.contains('--build-only');
  stdout.writeln('EVIL SPACE — FUNCTIONAL V7 STAGING');
  await _run('flutter', ['pub', 'get']);
  await _run('flutter', [
    'build', 'web', '--release', '--wasm',
    '--dart-define=EVIL_FRAMELESS=true',
    '--output=build/debug_web',
    '--no-pub',
  ]);
  await _run('node', ['tool/prepare_v7_web.mjs']);
  await _run('node', ['--check', 'build/debug_web/flutter_bootstrap.js']);

  if (buildOnly) {
    stdout.writeln('Ready: build/debug_web (not deployed).');
    return;
  }

  await _run('node', ['tool/staging_v7.mjs']);
  stdout.writeln('Preview deployed to https://test.evils.space/');
}

Future<void> _run(String executable, List<String> arguments) async {
  stdout.writeln('> $executable ${arguments.join(' ')}');
  final process = await Process.start(
    executable,
    arguments,
    runInShell: Platform.isWindows,
  );
  await process.stdin.close();
  final output = stdout.addStream(process.stdout);
  final errors = stderr.addStream(process.stderr);
  final code = await process.exitCode;
  await Future.wait([output, errors]);
  if (code != 0) {
    stderr.writeln('Preview command failed ($code): $executable');
    exit(code);
  }
}
