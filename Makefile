.DEFAULT_GOAL := deploy

.PHONY: deploy deploy-local debug debug-local debug-build build verify test telegram-setup

deploy:
	bash tool/trigger_github_release.sh

deploy-local:
	dart run tool/release.dart

# Deploy the functional V7 staging branch to test.evils.space.
debug:
	bash tool/trigger_github_debug.sh

# Deploy V7 staging; never publish the legacy preview from main.
debug-local:
	bash tool/trigger_github_debug.sh

# Build the local historical design study without publishing it.
debug-build:
	dart run tool/debug.dart --build-only

build:
	dart run tool/release.dart --build-only

verify:
	dart run tool/release.dart --verify-only

test:
	flutter pub get
	flutter test --no-pub
	node --check worker/index.js
	node --check worker/entry.js
	node --check worker/app.js
	node --check worker/admin_worker.js
	node --check worker/admin_review.js
	node --check worker/seo_pages.js
	node --check tool/build_seo.mjs
	node --check worker/secure_entry.js
	node --check worker/security.js
	node --check worker/telegram.js
	node --check worker/menu.js
	node --check worker/menu_catalog_policy.js
	node --check worker/menu_catalog_policy_test.mjs
	node --check worker/menu_i18n.js
	node --check worker/menu_cart.js
	node --check worker/menu_options.js
	node --check worker/menu_telegram.js
	node --check worker/customer_account.js
	node --check worker/google_account.js
	node --check worker/vietqr.js
	node --check worker/casso_webhook.js
	node --check worker/vcb_device_webhook.js
	node --check worker/vcb_bookmarklet_bridge.js
	node --check worker/vcb_bookmarklet_bridge_test.mjs
	node --check worker/booking_rules.js
	node --check worker/pricing.js
	node --check worker/integration_test.mjs
	node --check worker/menu_i18n_test.mjs
	node --check worker/menu_cart_test.mjs
	node --check worker/menu_options_test.mjs
	node --check worker/customer_account_test.mjs
	node --check worker/google_account_test.mjs
	node --check worker/vietqr_test.mjs
	node --test worker/security_test.mjs worker/telegram_test.mjs worker/booking_rules_test.mjs worker/pricing_test.mjs worker/menu_catalog_policy_test.mjs worker/menu_i18n_test.mjs worker/menu_cart_test.mjs worker/menu_options_test.mjs worker/customer_account_test.mjs worker/google_account_test.mjs worker/vietqr_test.mjs worker/casso_webhook_test.mjs worker/vcb_device_webhook_test.mjs worker/vcb_bookmarklet_bridge_test.mjs
	node worker/integration_test.mjs
	node --test test/seo_site_test.mjs

telegram-setup:
	dart run tool/telegram_setup.dart

.PHONY: android android-build

android:
	dart run tool/android_install.dart --ip "$(SAPO_IP)" --serial "$(SAPO_SERIAL)"

android-build:
	dart run tool/android_install.dart --build-only
