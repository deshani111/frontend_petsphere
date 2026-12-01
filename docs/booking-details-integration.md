# Booking Details backend integration

This update preserves the existing owner and sitter detail layouts and uses the existing booking APIs. No new database tables, migrations, payment provider, messaging backend, or cancellation policy was introduced.

## Files changed for this request

- `modules/bookings/booking.service.js`: extend existing eager relationship loading and shared response mapping; preserve cancellation reasons in the existing status history.
- `modules/bookings/booking-http.js`: use an accurate generic availability error for both forms and detail requests.
- `lib/booking-api.ts`: typed sitter details, pet attributes, payments, price availability and activity responses.
- `lib/booking-display.ts`: consistent currency/date/time formatting and readable saved care instruction labels.
- `components/bookings/use-booking-details.ts`: shared ID-scoped owner/sitter fetching, aborts, retries, refresh and authorization-loss handling.
- `app/(dashboard)/owner/bookings/use-owner-booking.ts`: owner display adapter for the shared response.
- `app/(dashboard)/owner/bookings/[bookingId]/page.tsx`: connect retry.
- `app/(dashboard)/owner/bookings/[bookingId]/details-view.tsx` and `details.module.css`: connect real sitter, location, price/payment and activity fields without rearranging the existing cards.
- `app/sitter/bookings/[id]/page.js`: use the same data, formatting, payments and activity with existing sitter decisions.
- `components/bookings/booking-breakdown.tsx`: saved line prices and schedules, shared/per-pet notes, rejection/cancellation reasons and clean empty states.
- `components/bookings/booking-payments.tsx`: actual transactions and separate payment status.
- `components/bookings/booking-activity.tsx`: persisted status history and timestamps.
- `components/bookings/booking-location.tsx` and `booking-location.module.css`: saved address/service area map and missing-address state.
- `app/(dashboard)/owner/checkout/page.tsx` and `checkout-client.tsx`: enforce server payment eligibility; retain the booking total, display paid/outstanding amounts, omit unknown fees/taxes.
- `components/owner-dashboard/owner-layout-shell.tsx`: stack the existing mobile navigation and content vertically; sidebar and navbar components are unchanged.
- `app/design-preview/bookings/page.tsx`: keep development-only sample data compatible with the shared UI. Sample data is never a fallback for a real booking.
- `tests/bookings.integration.test.mjs`: extend disposable PostgreSQL integration coverage.
- `tests/booking-details.spec.js`: desktop/mobile shared-view and map dialog browser checks.

## APIs and authorization

No duplicate endpoints were added. Existing routes used:

| Route | Behavior |
| --- | --- |
| `GET /api/bookings/:id` | Owner-scoped selected booking, with services, selected pets, sitter, payments, activity and instructions. |
| `GET /api/sitter/bookings/:id` | The assigned sitter's view of the same booking and relationships. |
| `PATCH /api/sitter/bookings/:id` | Existing allowed state transitions; saved cancellation reasons now also enter status history. |
| `/api/bookings/:id/messages` | Existing authorized booking thread; unchanged backend. |

Backend ownership filters use the authenticated owner/sitter profile, never a client-supplied participant ID. Invalid IDs return 400, missing/other-participant records 404, and unavailable identities 401. JSON remains private/no-store. A loss of authorization clears displayed data. Transient refresh failures preserve the last successful data with an error and retry action. Switching route IDs immediately hides the previous record and aborts its pending request. Reads refresh every 10 seconds while visible, on focus/visibility and after sitter decisions.

## Database relationships and field mappings

| UI field | Stored source |
| --- | --- |
| Reference, status, requested date | `booking.booking_id`, `status`, `created_at` |
| Booking dates and arrival/departure | `booking.start_date`, `end_date`, `drop_off`, `pick_up` |
| Every selected service | `booking.booking_services` with saved name, unit_price, quantity, pricing_unit, pricing_basis, pet_multiplier, line_total, starts_at, ends_at |
| Selected pets only | `booking.booking_pets.pet`; legacy `booking.pet` fallback |
| Pet photos/breed/species/age/weight | Associated pet's current `photo`, `breed`, `species`, `age`, `weight_kg` |
| Pet-specific booking care | `booking_pet.instructions` |
| Shared booking instructions | `booking.notes`, readable JSON or legacy free text |
| Owner | `booking.pet_owner.users` name and the existing permitted phone number on the sitter view |
| Assigned sitter | `booking.pet_sitter.users` name and sitter profile_image/professional_title/service_area |
| Exact care address | Assigned sitter's address, returned after confirmed/in_progress/completed only; pending and ended unsuccessful requests receive service area only |
| Total | `booking.total_amount`, never recalculated or overwritten |
| Service subtotal | Sum of saved line totals in integer minor units; no current offering prices are used |
| Payment status/details | `booking.payment`, existing status/amount/payment_method/transaction_ref/invoice_number/payment_date |
| Rejection and decision | `booking.rejection_reason`, `decided_at` |
| Cancellation reason/activity | Existing `booking.status_history` in timestamp/ID order |

Missing totals are marked unavailable rather than displayed as a known zero. Historical bookings without line snapshots retain their saved total and show that itemization is unavailable. If line totals disagree with the saved booking total, the UI reports the discrepancy; it does not rewrite the total or invent a fee. Separate fees, taxes and discounts are not stored in the current booking model, so no invented breakdown is shown.

Dates use Asia/Colombo explicitly. Date-only values remain the same calendar date; each service shows its own saved appointment/stay timestamps. Drop-off/pick-up is shown for stay services, not fabricated for session appointments. Notes are from this booking, never unrelated current pet medical notes.

## Payments and actions

Existing `paid`/`completed` payment rows contribute to the retained paid amount; `refunded` rows are displayed separately and do not count as retained payment. Pending/failed rows do not count as paid. The UI derives paid/partially paid/unpaid independently from booking acceptance and preserves other recorded statuses. Each transaction shows its actual recorded date, method/reference/invoice number when available. Dates are described as recorded dates rather than invented settlement/refund dates.

Checkout eligibility is computed server-side and checked again in the checkout page: accepted/in-progress booking, known positive outstanding amount, and no pending/processing/refunded payment requiring resolution. Rejected, cancelled, completed, fully paid and unknown-total bookings cannot use checkout. This does not process a payment. Refund resolution needs a defined payment-provider workflow; no automatic refund/recharge was added.

- Message buttons use the current booking ID and existing participant-authorized Messages thread.
- Checkout uses the actual booking reference, saved total and recorded paid/outstanding amounts.
- Back to Bookings remains unchanged.
- Map modal/search uses the saved address or labeled service area. No coordinates were fabricated or geocoded into the database. The decorative thumbnail is labeled illustrative; the opened external map searches the saved location. The iframe loads only after a click. External map availability was not assumed in browser tests.
- The current details UI has no owner cancellation, invoice-download or profile/review buttons. No fake actions were added. The existing owner invoice route is mock-only, so real invoice references are displayed as text without routing to unrelated sample invoices. The sitter's existing authorized accept/reject/start/complete actions remain connected.

## Verification

Executed:

- `node --test tests/bookings.integration.test.mjs`: 2 tests passed, including the expanded API/database integration scenario. Uses a disposable PGlite PostgreSQL instance and the real Prisma client/API/services with isolated authenticated identities; no live DATABASE_URL is used. Covers different booking IDs, selected-only pets, multiple service snapshots, exact prices/time offsets/instructions, assigned sitter/profile, unauthorized access, retries, decisions, notifications, messaging, accepted-but-unpaid, partial/full/pending/refunded payments, cancellation reason/history, completion, historical/missing totals and discrepancy reporting.
- `npx playwright test tests/booking-details.spec.js --reporter=list`: shared-view preview browser test passed on desktop (1440px) and mobile (390px), checking no horizontal overflow, pet images, booking message link, payment empty state, location dialog/address/link and Escape close. The external map iframe is stubbed in this test. This is a design-preview test, not a live authenticated database journey.
- TypeScript and ESLint on changed application files passed.

The first sandboxed database/browser attempts were denied network access; permitted runs outside the sandbox completed. A test caught that cancellation reasons were not being saved in history; this was fixed. The mobile browser check caught an existing horizontal shell layout below the desktop breakpoint; the wrapper now stacks vertically using the same navigation components.

## Setup and limits

No additional migration or environment variables are required by this details update. The earlier multi-service booking migration still needs to exist in the target database; this task has not applied live migrations or changed live records.

The application has no configured payment gateway and its invoice page is mock-only. No real payment/refund or invoice download was claimed. Pet profiles have no booking-time snapshots; the selected IDs are preserved and deletion is restricted by existing foreign keys, but current names/photos/attributes can reflect later edits. An owner profile image is not represented in the current model. Saved sitter addresses are profile data rather than booking-time location snapshots. Exact-address access is limited to successful bookings, and other contact fields were not broadened.

Live Neon connectivity and two real signed-in owner/sitter browser sessions remain unverified. The previous connection failures prevented login; isolated database tests establish the booking code behavior independently of that external connection. The development preview remains available at `/design-preview/bookings` and contains clearly identified sample data only.
