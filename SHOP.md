# Pnapana garden store

The main branch deployment builds the Next export and copies PHP. Deployment does not migrate the database. With no shop schema or no published products, /shop/ shows a labelled, browser-only sample catalog. Its UPI simulation never creates orders, calls a provider or saves addresses. The sample assets are from the supplied Panapna Store HTML. Confirm the packaging spelling and rights before commercial use.

## Setup

1. Back up and restore-test the target database. Test on a separate MySQL database first. Check that users.id is signed INT, InnoDB is available, and PHP has PDO MySQL, GD and Fileinfo. Ensure backend/uploads is writable. Keep backend/config.php outside source control.
2. An authenticated administrator can confirm **Set up shop** on /admin/shop/ (POST admin.setup with the fixed install-014 confirmation). Alternatively, run php backend/shop/maintenance.php migrate from the project root using the intended environment. This runs only migration 014, which creates the shop tables. After a failure, inspect all created tables before retrying because DDL can auto-commit.
3. As an existing administrator open /admin/shop/, create a product, upload a JPEG or PNG, add variants, check that only supplies are included and publish. Price fields use paise. Archive to unlist. Published products replace the sample collection. The dynamic product and category URLs require Apache rewrite support. The sitemap is /shop/sitemap.xml.
4. Only in an isolated test environment set APP_ENV=test and SHOP_MOCK_UPI=1. Run php backend/shop/maintenance.php expire every minute to release unpaid reservations after 15 minutes. Test customer orders using synthetic addresses. Mock shipping is ₹69 below ₹799 and wrapping is ₹79. No live payment adapter, fulfilment provider or real tax rules are enabled.
5. Keep SHOP_MOCK_UPI unset in production. Before commercial launch approve the catalog, tax, delivery and returns policies, order retention and deletion rules. Review access and upload permissions, test concurrency under MySQL, and implement a verified gateway with reconciliation before taking funds.

## API and checks

GET /backend/api/shop.php?action=catalog returns products, readiness and mock mode. All other actions require POST with the existing bearer session. Send JSON except for admin.photo, which accepts multipart image. Responses contain status plus action data or an error message.

- account, sync, address and forget manage account selections and addresses. Sync includes a revision. Merge takes the higher quantity for each SKU and the union of saved items.
- quote accepts cart, wrap, note and coupon. checkout also requires the returned quoteId, address ID and a unique request key. pay accepts a test scenario and returned reference and attempt. retry issues a fresh attempt on the same failed reservation. orders, cancel and review are owner scoped.
- admin.overview, admin.product, admin.photo, admin.orders, admin.fulfil, admin.coupon and admin.moderate require the database administrator flag on the app user. Paid mock orders can be packed, shipped with tracking and delivered. Refunds return stock.
- Run php backend/tests/shop_test.php with PDO SQLite. Run node --test tests/*.test.mjs, npm run lint and npm run build in frontend. The SQLite suite omits MySQL locks. Check concurrent reservations on staging.
- Roll back via a revert of the release commit and redeploy. Disable test payments, release pending holds, preserve the additive shop tables and uploads. Do not drop customer data.


## Garden AI and test checkout

Guests use the public navigation on /shop/. Signed-in gardeners keep the app header and tabs. The same Garden AI form serves /garden-manager/ and the product drawer. Questions are sent only on submit. The existing Premium or admin access check applies. With include_supplies enabled, the server may return a permitted supply category alongside the advice. The UI constructs local links and never accepts a model-supplied URL.

With server mock mode off, the UPI buttons always simulate a result in the browser, including for published products. This flow does not collect addresses, place orders, reserve stock, clear the cart or send a payment request. Browser-only tests do not appear under My orders. For persistent test orders use the isolated environment in step 4.
