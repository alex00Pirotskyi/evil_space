# Functional V7 staging

Branch: `staging/frameless-v7`. `main` and `evils.space` are unchanged. The new Flutter design is selected with `--dart-define=EVIL_FRAMELESS=true`. It uses the approved images on all widths, hides the homepage drink summary below 820 logical pixels, and reuses the existing routes and controllers. `test.evils.space/menu` and `/admin` use the same staging origin and existing API modules.

The staging deployment creates only `evil-space-test-v7` D1, applies the existing migrations and seeds the updated repository menu (not a dump of the live DB). No customer data is copied. Existing published staging data is retained. Production deploy workflows are not changed. The existing static debug workflow on main must not be manually run while V7 staging is being reviewed because it targets the same test hostname.

## Provider setup

Configure dedicated staging secrets in GitHub Actions or via Wrangler on `evil-space-test`. No production provider secrets are copied automatically. Wi-Fi requires `WIFI_SSID` and `WIFI_PASSWORD` as Worker secrets (`STAGING_WIFI_SSID`, `STAGING_WIFI_PASSWORD` in Actions). Only a valid customer session receives them through `GET /api/public/account/wifi`. Do not store Wi-Fi credentials in a catalog or frontend. Existing public previews that exposed the password are not deployed; rotate the password if it was publicly accessible.

For Google, authorize `https://test.evils.space` and `https://test.evils.space/api/public/account/google/redirect` in the development OAuth client, and set `STAGING_GOOGLE_CLIENT_ID`. Set dedicated test SMS, Telegram bot/webhook, admin password and VietQR/Casso/VCB credentials as appropriate; never point test payments or bot webhooks at production accounts. No live money transfer is necessary to check the staging UI. Use separate test accounts and mark a test order paid through the staging admin. Real confirmation via bank webhook is only available with configured, dedicated credentials.

The booking selector retains existing today/tomorrow, weekday, availability and duplicate rules. Other tariffs are products in the existing menu purchase flow; the monthly+drink and monitor entitlements are not automatic access-control products. Prices are sourced from the backend, and the day/month checkout prices use the same base tariff configuration as the homepage. The monthly daily equivalent uses 22 weekdays. The old 50% homepage offer is removed; existing promo functionality is not deleted.

The branch's `make debug` dispatches `debug.yml` on `staging/frameless-v7`. Pushes to this branch trigger the same workflow automatically. Do not run `make` (production).

Manual local staging deployment from this branch (authenticated Wrangler, pinned Flutter):

```
flutter pub get
flutter build web --release --wasm --dart-define=EVIL_FRAMELESS=true --output=build/debug_web --no-pub
node tool/prepare_v7_web.mjs
node tool/staging_v7.mjs
```
