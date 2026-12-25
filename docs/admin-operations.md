# Evil Space admin operations

Open `/admin` with an approved username. A preset login must change its password first. Russian is the default. Use the language button for English. The existing Flutter menu editor, promos, account registration and Telegram pairing are available through More at `/admin?classic=1`.

**Chat** opens the [Evil Manager](ai-manager.md). Use the same conversation in a linked private Telegram chat. Choose **Reports** in Chat or **Financial reports** in More for the staff view. Manual operations remain available while Chat is offline.

## Main sections

- **Today** shows bookings, arrivals and orders waiting for payment.
- **Inventory** shows current quantities. **Out of stock** filters the same screen to items at zero.
- **Clients** finds guests by name, phone or Telegram. Open a client to check in, sell or renew a pass, issue a drink or view history.
- **Passes** shows current monthly passes, expiry dates and renewals.
- **More** has the till, stock records, menu editor, owner reports and contact check. Staff only see tools their role permits.

## Inventory

- **Bought supplies?** Tap **+** once per pack for everything you bought. Tap **Add**, enter prices and tap **Save**. For three bottles of milk, choose **Each** and enter 45,000 ₫ or choose **Total** and enter 135,000 ₫. Either way, you add three bottles and record 135,000 ₫ in spending.
- **Finished a bottle?** Tap **−** on milk and **Save**. Three becomes two without another expense. Use the opposite button or **Reset** to undo a tap before saving.
- **New product?** Tap **+ New item** and enter its name. It starts at zero.
- **What’s missing?** **Out of stock** shows every active product at zero, including uncounted products. It updates after each save. After saving, tap **Send missing items to Telegram** and press **Send** beside one admin. The Evil Space bot sends that person the current missing items in their chat. The message leaves out prices and customer details. The button appears only when something is missing.

The picker shows approved staff who have finished setting up their password, have stock or buyer access, and have linked a private Telegram chat with purchase notifications enabled. They can connect under **More → Menu editor, promos, Telegram**. Manual sends work independently of scheduled reminders. If a delivery is unconfirmed, check with that person before sending again.

Purchases appear under **More → Stock records and tools → Records**. Void an incorrect manual purchase there. For a Manager bill, ask Chat to correct its number so the entire purchase and payment are handled together. To correct a quantity without charging for it, save a physical count in Stock records and tools. Later purchases, usage and waste adjust the count. Recipe estimates affect costing and variance reports only.

Quick purchases use the default supplier when available and have no receipt photo. The owner sees them in the missing-receipt count. Price warnings, duplicate checks and owner review still apply. The existing Telegram reminder also reads zero balances. The separate purchase plan stays under More.

## Start a shift

- Use Today to find reservations, see desks held and see actual arrivals. A reservation holds a seat for free. Check in a member from Clients or Passes. A new day or four-hour pass checks the client in. Selling a monthly term alone leaves occupancy unchanged.
- Search Clients by phone, @handle, name or ID. An administrator can also add a walk-in without payment. Review shared contact information with the guest. A matching name or browser is insufficient evidence to link people.
- Enter an ordinary order in the existing menu cart. Make free still works without a reason. For the daily benefit, first check in the guest, then issue the drink once from the profile. Avoid recording that same drink in the cart. The daily allowance covers the day pass and Monthly + drink. Four hours, standard monthly and unclassified old terms receive no automatic allowance. The proposed premium-drink top-up is a simulation only.
- Assign a paid cart pass from the unassigned list. Each paid line and quantity index can be fulfilled once. For a direct sale confirm actual receipt by cash or QR. Never sell a second pass to match an already-paid line.
- For a detailed purchase, use More → Stock records and tools to enter a receipt, supplier, quantities in packs and whole VND line totals. Skip this step for purchases already saved in Inventory. Add delivery once. Attach a compressed JPEG or explain the missing receipt. For a mistake, void with a reason and enter the correction. Staff have a 24-hour window for their own records. Enter waste separately. Physical counts can include partial packs. A blank field leaves the existing balance unchanged.
- Linked staff can open `/stock` in a private Telegram chat. Enter the displayed item numbers. Review the summary and confirm. Pending drafts expire after 30 minutes. The web desk is available if Telegram is unavailable.

## Owner

Open **More → Profit and reports** or **More → Contact check** and enter the existing Worker secret `SUPER_ADMIN_PASSWORD`. Owner access applies to this authenticated session for 15 minutes. Use **Lock** before handing over a shared tablet. The password is checked on the server. Missing configuration leaves access locked. Every signed-in, approved employee can read financial reports. Contact exports, device details, financial edits and exports, owner approvals, configuration, audit and profile links require this elevation. No spreadsheet account or external spreadsheet service is used.

Use **More** to limit the starting desk and stock roles assigned to approved staff. Buyer and reports are opt-in notification roles. The reports role sends a pointer only and cannot unlock protected data. Notifications are disabled by default. The configured clock runs every five minutes with Vietnam business dates. Weekday shopping, count reminders and daily results default to 08:00, 22:45 and 23:00. Monday and first-of-month results default to 09:00 for the preceding period. Confirmed send failures retry with a bounded backoff. Uncertain sends remain flagged for review.

### Clients and privacy

The directory reads retained profiles, booking contacts across statuses, previous values from this migration onward, linked Telegram IDs and account identities. An orphan booking gets a negative reference. Search in All also finds archived matches, marked Archived. A hit on a previous handle or number shows the matched value. Recognizable phones, @handles and t.me links in names and customer notes are suggestions. Confirm them with the guest. Unassigned visit and pass suggestions stay read-only.

**More → Contact check** compares each nonblank structured source value to the same source, kind, original profile and final searchable profile. The report counts saved values, including repeated bookings. It does not count unique people. It cannot reconstruct overwritten or deleted entries without history, or guarantee recognition of arbitrary text. The release runs the same read-only check and prints only its outcome. The CSV export on that screen uses the current Clients search and filter.

Link opens a preview and preserves source IDs. Undo removes only the display link. Sign-ins, Telegram delivery destinations and promo grants stay separate. Archive preserves history.

Browser details come from sign-in, a signed-in session, a web booking or a short-lived Telegram handoff from a booking browser. A direct Telegram chat has no access to screen details. The web controls honor the device-sharing choice, Do Not Track and Global Privacy Control. The browser may withhold data. Physical pixels are estimated from CSS pixels and pixel ratio. The identifier belongs to a browser installation and can be reset or shared. It is never used to merge people. Treat exports and private receipt photos as sensitive data. Do not use contact records as a marketing list without separate permission.

### Money

Net collected equals recorded payments less refunds, grouped by tender. Refund is a record of funds already returned. It does not send money. Void is for an erroneous transaction. A fully refunded monthly pass loses remaining access. Legacy gross income has no separate refund ledger. Reconcile it against gross sales before offsets.

Cash movement subtracts entered purchases and expenses marked paid. The purchase-based estimate removes equipment from operating purchases. The operating estimate spreads monthly revenue over service dates and monthly fixed costs over the calendar month. It deducts consumed recipes once, including free drinks, waste, other operating purchases and expenses. Delivery is entered once per receipt. A missing recipe, unknown waste cost or unassigned monthly sale withholds the result. Incomplete fixed costs and provisional reference prices remain flagged. The report is an operational estimate. Review exceptions, cash drawer differences and tender classifications before closing.

### Stock and imports

The migration seeds 22 provisional stock items with reference prices where available. It creates no historic receipts, consumption, recipe quantities or customer activity. Before using estimates, check pack sizes and supplier names. Enter actual recipes by product and variant in base units. A new recipe applies from save time. Actual approved purchase prices take priority over estimates. Rejected purchases do not affect totals. The optional rolling average uses the previous 30 days. Uncounted items open at zero. Existing counts and recorded stock purchases carry forward. Historical workbook imports alone do not establish opening stock. The order proposal subtracts expected remaining stock and open deliveries from the target and rounds up. Missing counts and unknown ingredient usage affect reliability.

The owner can paste tab-separated purchase lines into More → Stock records and tools → Records → Import purchases. Each row represents one purchase line with a permanent reference. Use these columns in order, without a header.

| Field | Format |
| --- | --- |
| Reference | Stable workbook, sheet and row key, at most 80 characters |
| Day | YYYY-MM-DD in Vietnam |
| Stock item | Numeric ID or exact catalog name |
| Packs | Positive quantity, including fractions |
| Line total | Whole VND |
| Supplier | Required |
| Pack size | Optional base units per pack, defaults to the catalog |
| Note | Optional original comment |

Preview all rows before confirming. Duplicate keys within the file and changed previously imported rows block the preview. Identical rows already saved are skipped. Each 15-line batch is atomic. If interrupted, replay the same input. Each historical line becomes a separate import receipt. Reconcile totals by month and preserve the source file separately. Do not guess missing costs or load sample data.

## Rollout and recovery

1. Run `node --test test/office_test.mjs` with Node 24, the Worker integration suite with the pinned Wrangler, and the existing Flutter and browser tests. Integration tests use disposable local D1. Record baseline contacts, active terms, charged visits, settled orders, free drinks and promo grants on a protected staging copy.
2. Before a live migration, capture a recoverable D1 backup in private storage and verify a restore in isolation. Apply 0031 to a copy with prior history. Compare the baseline counts and sums. Check contact coverage, unassigned lines, ambiguous identities, confirmed payment retries, legacy screens and staff denials. Check the Worker secret is configured. Keep notifications disabled until roles and destinations are verified.
3. The main-branch deployment checks a D1 Time Travel bookmark immediately before migration and logs its UTC timestamp. It stops before applying changes if the bookmark is unavailable. The timestamp can be checked with `wrangler d1 time-travel info evil-space --timestamp <UTC> --json`. Record it in the incident log. A bookmark depends on the provider retention window. An independent long-term backup still needs private storage. The deployment runs migrations before publishing the Worker. Check `/admin`, anonymous rejection of the financial API, sign-in, explicit lock and device opt-out. Keep individual staff accounts. Review duplicate and missing contacts. Run one week comparing the till against physical cash and bank receipts. Run one week comparing closing counts and purchase records. Enter each operation once.
4. On a regression pause affected writes, retain the audit trail and reconcile new activity. Roll back the Worker and assets together. Do not blindly drop tables or overwrite live payments. Older builds ignore the new attendance, cancellation and refund fields. Use a forward fix for databases with new business events. Restore to a separate instance first if recovery is necessary.

The source workbook, recipe guide and reference documents, a live restore rehearsal, staff training and pilot approval are operational inputs. Local test data does not establish the live counts, stock levels or cost coverage.
