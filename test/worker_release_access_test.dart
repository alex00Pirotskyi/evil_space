import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';

import '../tool/release.dart' show releaseAccessError, workerReadiness;

void main() {
  test('Worker check only reports integration status and identifies a padded name', () {
    final present = jsonEncode([
      for (final name in ['OPENAI_API_KEY', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_WEBHOOK_SECRET', 'OTHER'])
        {'name': name, 'type': 'secret_text', 'value': 'private'},
    ]);
    expect(workerReadiness(present), 'Worker secret bindings | OpenAI present | Telegram present');
    final missing = jsonEncode([
      {'name': 'OPENAI_API_KEY_OLD', 'type': 'secret_text'},
      {'name': 'OPENAI_API_KEY', 'type': 'plain_text'},
      {'name': 'TELEGRAM_BOT_TOKEN', 'type': 'secret_text'},
    ]);
    expect(workerReadiness(missing), 'Worker secret bindings | OpenAI missing | Telegram incomplete');
    final padded = [
      {'name': '    OPENAI_API_KEY', 'type': 'secret_text'},
    ];
    expect(workerReadiness(jsonEncode(padded)), contains('OpenAI present (surrounding whitespace)'));
    padded.add({'name': 'OPENAI_API_KEY ', 'type': 'secret_text'});
    expect(workerReadiness(jsonEncode(padded)), contains('OpenAI ambiguous'));
    padded.add({'name': 'OPENAI_API_KEY', 'type': 'secret_text'});
    expect(workerReadiness(jsonEncode(padded)), contains('OpenAI present |'));
    for (final raw in ['malformed', '{}', 'null']) {
      expect(workerReadiness(raw), 'Worker binding check inconclusive');
    }
  });

  test('deployment errors identify the failing resource without printing raw CLI output', () {
    final token = releaseAccessError('Worker', 'private (account) [code: 9109]');
    expect(token, contains('9109'));
    expect(token, contains('CLOUDFLARE_API_TOKEN'));
    expect(token, isNot(contains('private')));
    final database = releaseAccessError('D1', 'private [code: 7403]');
    expect(database, contains('D1'));
    expect(database, contains('7403'));
    expect(database, isNot(contains('private')));
    expect(releaseAccessError('Worker', 'private'), isNot(contains('private')));
  });
}
