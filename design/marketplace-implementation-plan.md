# Pnapana marketplace — implementation plan (approval required)

Status: proposed; no application implementation, database migration, deployment or payment configuration is authorized by this plan. Review scope and decisions before development.

## 1. Read-only discovery and baseline

- Existing frontend: Next.js 16.2.12, React 19, TypeScript, CSS modules and Framer Motion. It builds a static export with trailing-slash URLs; Apache/cPanel serves the output. A separate `ekva/` Vite project exists and is not the default application target.
- Existing backend: PHP endpoints under `backend/api/`, PDO/MySQL, numbered SQL migrations through 013, shared API and admin clients, signed JWT authentication with database-backed session revocation, and `is_admin` authorization. Existing subscription payment requests must remain separate from marketplace payments.
- Existing functions: Today/My Garden dashboard, Plant Doctor, Explore, community, weather preferences, care plans, reminders, plant journal, rewards, subscriptions, account controls, admin analytics and mobile endpoints. Today and My Garden share the dashboard route.
- Preliminary code observations: JWTs are read from browser localStorage; legacy auth also accepts query/body tokens. All 17 inspected admin endpoint filenames have the shared admin guard; 24 of 90 top-level PHP API files explicitly include the rate limiter. These are audit starting points, not an exploitable-vulnerability finding or a complete security certification.
- Git had 460 pre-existing staged changes during inspection, including generated static output, landing/UI work and PHP settings changes. Preserve these. Do not reset, stash, revert, stage unrelated files or commit them. Recheck branch/index before edits and separate marketplace work from the existing diff.
- Baseline after approval: inventory endpoint contracts, migrations and actual local/staging schema; map roles and existing queries; measure auth/plant/weather/AI and catalog latency; lint/typecheck/build and existing PHP tests; document failures before changing anything. No production data inspection or migration without explicit authorization.

## 2. Storefront reference contract

The supplied `Panapna_Store.html` is the visual source of truth for the storefront. Its extracted content confirms a Panapna wordmark, delivery/gift-wrapping notice, Shop/Gift sets/Care finder/Cart navigation, "Plant care, made simple." hero, filters and sorting, gift-set feature and mobile Shop/Care finder/Gift sets/Saved/Cart actions. It is a demo with sample products/prices and disabled orders/payments.

Raw HTML could not be materialized; pixel-level styles, embedded imagery and responsive behavior are not yet verified. Before approval to write UI, obtain the accessible raw HTML, inspect desktop and mobile rendering, extract exact colors, fonts, spacing, cards, images, layout, transitions, filtering and responsive rules, and record reference screenshots. Rebuild as reusable React components using the authorized design and images, not a new storefront theme or unmodified iframe. Keep demo catalog out of production; use supplied/licensed assets only and replace non-authorized or unsuitable product photos. Use Pnapana spelling for app branding while confirming whether the reference's Panapna wordmark spelling should be retained. Preserve visible UI fidelity while making interactions real and accessibility robust.

## 3. Proposed architecture

Keep Next.js static frontend, existing PHP APIs, MySQL and hosting. Add a modular commerce service under backend/shop/ with controllers, validation, catalog, search, cart, inventory, pricing, orders, payment, recommendations and audit services. Namespaced commerce APIs use shared authentication and JSON error format. Extend frontend/src/lib with typed commerce client and use existing app shell and account data.

Public product/category URLs must be dynamic despite static export. Proposed same-host solution: Apache routes /shop/product/:slug and /shop/category/:slug to a read-only PHP public SEO renderer that fetches only published catalog data and emits canonical metadata, structured data and an accessible shared storefront presentation, using the same design tokens/compiled assets. Static React Shop, cart, account and admin routes continue normally. Prototype this routing locally, including deep links, unknown slugs, sitemap and API compatibility; avoid pretending dynamic Next route pre-rendering supports new admin products without rebuilds. If hosting cannot support the PHP route, review an alternative before changing hosting. Avoid putting personalized or private data in public caches.

## 4. User journey and navigation

Keep Today, My Garden, Plant Doctor, Community, Explore. Add a Shop entry in Explore (also public via marketing navigation); use shop-local navigation for Shop, Gift sets, Care finder, Saved and Cart. In the global profile offer Shop, Wishlist, My Orders, Offers and Saved Addresses; contextual Buy links from Today/Garden/Doctor/weather/education go to published product details. No new primary app tab. Existing user account signs in at checkout; browsing/search are public. Store guest cart locally, merge deterministically on login; authenticated cart/wishlist persist in MySQL. Preserve existing account/session state. Do not add a second account system.

Shop homepage -> category/search -> product detail/variant -> cart -> address -> server quote -> order and mock UPI -> backend verification -> receipt -> order tracking/reorder.

Reference UI: retain category imagery, hero composition, gifting and care finder; implement product badges only when backed by real stock, promotions or ratings; add skeletons, keyboard and screen-reader interactions, reduced-motion support, responsive filter drawer, image zoom and empty/error states. Do not copy Amazon's visual design.

## 5. Data model and migration safety

Add e.g. 014+ additive migration files, prefixed `shop_` to avoid collisions:
- categories, collections and memberships; products, product variants/SKUs, images, product care tags, inventory and movements/reservations
- carts and items; wishlists and items; recent views (bounded retention)
- addresses; orders and immutable order-item snapshots; payment attempts/provider events; shipments and tracking events; refunds/cancellation requests
- reviews, coupons and coupon redemptions; recommendation rules; marketplace audit events

Reuse users.id and permissions. Product drafts/published/archived states; soft archive referenced catalog records. No live-plant category or SKU (admin validation; enforce manually reviewed taxonomy). Unique slug/SKU, unique payment/order idempotency references and review constraints; foreign keys with deliberate deletion/anonymization policies, indexes on published category/slug/search, user/cart/order, SKU/stock and status/date. Money stored as integer paise or exact decimal (one consistent representation), order snapshots record price, discount, shipping, tax configuration, currency, address and item title. Never use floats for totals.

Use schema-version tracking and a fail-fast migration path, compare expected version before running, inspect EXPLAIN for representative queries, back up and restore-test on a staging copy. MySQL DDL may auto-commit; do not rely on transaction rollback of schema changes. Only test seed data in isolated non-production DB. Protect existing users, plants, care, subscription and community rows. Integrate account deletion/retention without destroying required order records; configure retention policy before launch.

## 6. Delivery sequence (each gate must pass)

| Phase | Actual development | Acceptance gate |
|---|---|---|
| 0 — audit/reference | Baseline, verify raw HTML/layout, deployment topology and DB schema, route prototype, agree UI fidelity | Baseline documented; visual contract and architecture approved |
| 1 — commerce foundation | Safe migrations, modular services, DTO/API contracts, RBAC, catalog CRUD and secure image upload, inventory ledger | Staging migration repeats safely; admin publishes product without code changes; live plants prohibited |
| 2 — storefront | Shop, all fourteen categories, curated collections, gift sets, care finder, product details/images/variants, search suggestions, filters/sort/paging, stock, related and recent products, SEO routes | Desktop/mobile reference comparison; published products visible immediately; draft/unpublished products hidden |
| 3 — shopping | Guest/account cart, wishlist, coupon, saved addresses, shipping/price quote, checkout, orders, review/rating, order tracking, reorder | Totals recalculated server-side; stock contention and address ownership tests pass |
| 4 — payment & fulfillment | Provider interface, mock UPI, unique references, retry/idempotency, reservations/expiry, payment and order transitions, shipping, cancellation/refund | Success/failure/cancel/retry/duplicate/race tested; no live transactions or production gateway |
| 5 — plant-care intelligence | Rules based on saved plant care tags, diagnosis confidence, weather/plant type, moisture/light needs; contextual reasons and safety checks; personalized kits | No unsupported treatment claims or irrelevant recommendations; no raw diagnosis transmitted to commerce providers |
| 6 — admin & growth | Marketplace Botanical Bento overview, customer/catalog/inventory/order/payment/coupon/return/shipping/review/rule tools, real analytics, low-stock, content/guides, SEO metadata/JSON-LD/sitemap, social share, referral architecture, PWA | Existing admin and plant features pass; real queries, correct aggregates, public SEO and accessible layouts |
| 7 — release readiness | End-to-end tests, security review, performance measurements, migration rehearsal, API/env docs, rollback and launch checklist | All critical tests pass; remaining issues explicitly recorded; user authorizes deployment separately |

## 7. Checkout and payments

Proposed MVP: single merchant, INR, signed-in checkout, internal mock payment adapter, no real UPI ID, funds or QR transaction. Configure mock mode server-side and display clear test-only status. Later gateway adapter may use approved Razorpay/Cashfree sandbox or production after approval.

Server builds quote from current variant availability/prices, shipping and coupons, creates order and stock reservation transactionally (lock relevant inventory rows in consistent order), assigns unique reference and starts a payment attempt. Mock backend simulates pending/success/failed/cancelled, only in non-production/test mode and with strict authorization; order becomes paid only after server validates the status/reference/amount. For gateway adapter, verify provider signature with raw payload, correlate provider event to order and verify amount/currency/status, idempotently consume event within transaction. Inventory reservations release on expiry/cancellation, successful confirmation converts reservation to sale, and concurrent checkout cannot oversell. Retry creates a new attempt linked to the order; duplicate success cannot debit inventory again. Separate payment/fulfillment/refund states; reconciliation job handles delayed events. UI does not authorize amount or success. No raw UPI credentials or real test merchant details.

## 8. Security and performance acceptance

Audit old and new auth, query/body token use, existing localStorage JWT exposure and CORS; migrate browser session behavior compatibly if necessary with CSRF controls for cookies, preserving mobile JWT clients. Authorization at every server endpoint and per-object ownership, least privilege and role checks (admin role now, merchant/fulfillment roles represented as future extension); prepared SQL, field allowlists, validation, explicit state transitions; no user-controlled SQL sort expressions. Strong rate limits for auth/search/coupon/payment/reviews/admin changes. Upload size/MIME/magic-byte/decoder validation, re-encode images, random names, no executable files, deny directory listing. Enforce private uploads/logs/env; headers/CSP, XSS/CSRF controls, redact credentials/PII in logs, audit administrator and transaction mutations; permission and webhook replay tests. Track security findings with reproduction, mitigation, severity and retest outcome. No secrets in source, frontend or receipts. Use isolated local/test environments only.

Index queries and paginate; debounce suggestions, responsive images, skeletons, lazy loading, cached public catalog with invalidation on admin writes, private responses uncached, deduplicate requests, bounded recommendations and no AI call required for product search. Baseline page/API performance, track before/after p95 and Core Web Vitals on mobile, optimize without introducing regressions. Reuse weather store/data instead of duplicating location sources.

## 9. Admin and reporting

Extend existing admin layout, preserving plant/community/users/subscription functionality. Marketplace navigation groups Overview, Catalog & inventory, Orders & fulfillment, Payments & refunds, Marketing/Reviews, Recommendations. Botanical Bento summary cards and charts show actual orders, gross/net amounts with defined periods/statuses, paid order count, inventory, top categories, low stock, coupon usage; exclude mock transactions from production sales. No hardcoded statistics.

## 10. QA and handoff

- Baseline and final: npm lint, TypeScript noEmit, build; PHP syntax checks, existing regression tests, new unit/integration tests; isolated DB migration and concurrency/idempotency tests; browser desktop/mobile E2E and keyboard/accessibility checks.
- Additional scenarios: new and existing accounts, public browsing, auth/cart merge, multi-variant availability, search/filter, coupon limits, order/payment retry and replay, refunds/cancellation, shipment tracking, admin upload/security, two-user IDOR, review ownership, plant care/doctor/weather/community/subscription and mobile API regressions.
- Provide completed working storefront and admin, API contracts/migration docs, build/test results, security audit with retest, example env with placeholders, production-readiness checklist including real images, approved tax/shipping/return policies, gateway onboarding and verified webhook, TLS/backup/restore, monitoring, deployment rollback and explicit go-live approval. Do not push or deploy until user authorizes it.

## 11. Proposed decisions for review

1. Treat supplied HTML as storefront design authority; reconcile Panapna/Pnapana spelling with user.
2. Single merchant MVP selling gardening supplies only; no third-party seller marketplace. Design interfaces so vendor support can be added later.
3. Guest browse, signed-in checkout, existing user accounts.
4. Mock-only UPI, INR, no live payment credentials or transactions.
5. Admin-managed products and shipping/tracking in MVP; no external logistics integration until selected. Shipping/tax/return rules configurable and not invented for production.
6. Serve public dynamic SEO pages from same Apache/PHP host, retain static Next export, prototype before any deployment.
7. Preserve all existing Git changes and production data. Work in isolated staging/test environment, no production deployment or commit without separate approval.
8. Reference demo claims (free delivery threshold, gift wrap, prices) are visual placeholders until business configuration is approved; feature support, not unapproved commercial promises.

Approval requested: approve this plan or request changes. Provide accessible raw reference HTML if local inspection remains blocked. Start Phase 0 in read-only fashion and proceed to implementation only once plan and reference have been verified.
