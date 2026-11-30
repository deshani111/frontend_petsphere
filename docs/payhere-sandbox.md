# PayHere Sandbox integration

Only `https://sandbox.payhere.lk/pay/checkout` is used. There is no production switch. Source references: https://support.payhere.lk/api-&-mobile-sdk/checkout-api and https://support.payhere.lk/sandbox-and-testing.

## Configuration required

Set these in your uncommitted .env (no credentials are currently configured):

    PAYHERE_SANDBOX=true
    PAYHERE_MERCHANT_ID=
    PAYHERE_MERCHANT_SECRET=
    APP_BASE_URL=
    PAYHERE_NOTIFY_BASE_URL=

Use a PayHere **sandbox** account. In its Integrations section obtain your Merchant ID, register the actual testing domain/app, obtain approval where required, and copy its domain-specific Merchant Secret. Never use NEXT_PUBLIC for the secret. APP_BASE_URL is the browser-facing app origin; PAYHERE_NOTIFY_BASE_URL must be a publicly reachable HTTPS origin routing to this same app/database. A local localhost origin alone cannot receive PayHere notifications. Configure a HTTPS preview deployment or tunnel yourself and register the matching domain with PayHere; no domain or credentials have been invented. Restart Next after changing .env.

## Files and routes

- `modules/payments/payhere-rules.mjs`: official uppercase MD5 initiation/notification checksums and constant-time signature comparison, sandbox endpoint and monotonic payment state rules.
- `modules/payments/payhere.service.js`: server configuration, owner-scoped initiation, booking-row serialization, authoritative outstanding amount, pending attempt reuse, verified callbacks, invoice references, notification idempotency.
- `app/api/payments/payhere/initiate/route.js`: authenticated POST with bookingId and validated billing phone/address/city/country. Identity/name/email come from the stored owner.
- `app/api/payments/payhere/notify/route.js`: public form-encoded POST, checksum/merchant/amount/currency/order/payment-ID validation; no session is expected from PayHere.
- `app/api/owner/payments/route.js`: owner-scoped real payment history/status polling.
- `app/api/owner/payments/invoice/route.js`: owner-scoped paid invoice details; unpaid/failed/other-owner references return no invoice.
- `components/bookings/payhere-button.tsx`: minimal billing inputs and official hosted POST form; no card collection.
- Existing checkout client retains summary and payment cards/layout, replacing mock card inputs with PayHere. Actual paid/outstanding amounts remain visible.
- Existing owner Payment History retains table/filter/pagination with persisted attempts instead of mock transactions.
- Existing invoice page retains layout/print controls, renders all saved service lines, and uses Print / Save PDF instead of a fake download alert.
- `app/(dashboard)/owner/payments/result/page.tsx`: return/cancel landing state polls the owner's persisted attempt, never writes payment success from a browser redirect.
- Existing booking formatter/checkout eligibility and payment panel display verified status and owner invoice links. The sitter's existing payment panel sees the same record without card data.
- `prisma/schema.prisma` and `prisma/migrations/20261120150000_payhere_sandbox/migration.sql`: existing payment model extended, no duplicate payment/invoice tables.
- `tests/bookings.integration.test.mjs`: isolated gateway scenarios alongside existing booking/inbox tests.

## Persistence and reliability

Payment fields added: unique gateway_order_id, unique gateway_payment_id, currency (LKR), gateway_status, verified_at and JSON billing customer. Existing transaction_ref is the gateway payment reference and invoice_number is the stable invoice ID (`INV-PH-<payment ID>`), assigned only on verified success. No card number/CVV/expiry or merchant secret is saved. Existing booking service snapshots supply invoice itemization. Owner/sitter names and pet profiles remain current related profiles; no extra historical profile snapshot model is introduced.

Pending attempts are reused with the same order and authoritative amount, so double-clicking or reopening checkout does not create competing attempts. Do not manually mark pending attempts paid/cancelled from the return URL. If a gateway callback never arrives, retry resumes that pending attempt; manual merchant reconciliation may be needed. Failed/cancelled verified attempts permit new attempts; pending/failed callbacks cannot overwrite success. Chargebacks map to existing refunded status and block recharge until resolved; no payout/refund API is implemented. A callback causing overpayment is rejected for reconciliation rather than silently credited.

The booking remains confirmed/in_progress/etc. independently from payment. Success creates exactly one payment notification to the owner, not email/SMS. Duplicate callbacks do not duplicate invoice references or notifications. Queries use session ownership; callback queries use the verified merchant signature and stored order. Old non-gateway payments remain supported under the existing paid/completed conventions.

Service fees, taxes and discounts were not separately stored on bookings, so unknown breakdowns are labeled/omitted instead of fabricated. Invoice total paid is the payment amount (including partial payments); line itemization reflects the saved full booking service amounts. The persisted booking amount is never rewritten.

## Migration and testing

Migration commands:

    npx prisma migrate deploy
    npm run prisma:generate

Automated checks:

    node --test tests/bookings.integration.test.mjs
    npx tsc --noEmit

The integration tests run actual Prisma queries and services against disposable PostgreSQL, with synthetic merchant credentials only in the isolated test. They cover unauthorized initiation, client amount ignored, hash generation, reuse of pending attempts, invalid signatures, mismatched amounts, verified success, duplicate callbacks, downgrade prevention, one invoice/notification, already-paid prevention and chargeback state. They do not contact PayHere or your live database.

No hosted PayHere transaction or real public callback was tested because all five required environment variables are missing. Follow the official Sandbox & Testing page for test cards (e.g. its Visa success test card), enter test data only on PayHere, and verify return, cancellation, failure and duplicate notifications after configuring credentials/public HTTPS. Never use a real card. No real money is charged by the sandbox. Live browser end-to-end success must not be claimed until that setup is complete.

## Recorded validation result

The migration was applied successfully to the configured database and Prisma Client regenerated. Final TypeScript and targeted ESLint passed. Both isolated tests (pricing plus the expanded booking/messaging/payment integration scenario) passed after the final migration SQL. Hosted sandbox end-to-end tests were not run. A post-migration Neon WebSocket read timed out; do not interpret that connection failure as payment success or schema failure.
