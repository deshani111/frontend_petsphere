# Booking workflow integration

## Before applying the migration

The additive migration is prisma/migrations/20261118090000_multi_service_bookings/migration.sql.
It has been generated and tested in an isolated PostgreSQL instance, but has **not** been applied to the configured database.

Inspect pending migrations and the target database first. Back up existing data. On a development database/branch:

    npx prisma migrate status
    npx prisma migrate deploy
    npm run prisma:generate

Use the existing DATABASE_URL and authentication settings. No additional paid service or environment variable is required. Do not run petsphere_schema.sql on an existing database: it resets tables. Never use migrate reset to apply this feature.

The migration adds:
- booking_service: service name/rate/unit/basis, quantity, pet multiplier, total and exact scheduled timestamps.
- booking_pet: selected pets and booking-specific per-pet instructions.
- booking_draft: private, owner-scoped server drafts, fixed sitter, optimistic version and 24-hour expiry.
- booking_status_history, decision time/rejection reason, drop-off/pick-up and retry keys on bookings.
- Explicit offering pricing basis (booking or pet), appointment duration, sitter boarding/appointment capacity.
- A navigation link on existing notifications, and optional booking_id on existing messages.

Existing booking/pet/service foreign keys remain for compatibility. Existing pets are backfilled into booking_pet; historical totals are preserved. No old line-item prices are invented. Old unscheduled bookings reserve their known dates conservatively until those bookings finish. The existing booking_status_check, when present, is replaced with an expanded check supporting the application's current lifecycle. If the existing DB contains other status names, reconcile those before migration; validation will stop instead of silently rewriting records.

## Owner flow

Start from Find a Sitter → **Book now**. The form receives sitterId, creates an authenticated draft, and carries its draftId through each step. The server fixes the sitter on draft creation. Client-provided sitter, owner, price, total and status values do not override it.

Each step saves to the same draft. Save requests use versions to detect another tab's edits. Next, Previous and Add Pet flush outstanding edits before navigating. Add Pet uses the existing form/API. After successful creation it returns with the created pet ID, reloads the authenticated owner's pets, and selects the returned pet only if ownership matches. No health notes are stored in browser storage. Consider a periodic maintenance task deleting expired drafts that have no booking; expiry currently restricts access but does not automatically delete database records.

Dates and times use **Asia/Colombo**. Booking windows are at most 90 days. Non-overnight services have one explicit appointment per selected service, with a sitter-configured session duration or an owner-selected whole-hour duration. Session appointments can use any date inside the overall date range; they are not charged once per night.

## Pricing

All amounts are LKR. Server calculations use integer minor units; snapshots use decimal columns:
- Night: number of nights.
- Day: date difference, at least one day.
- Hour: appointment duration in whole hours.
- Session/appointment/visit: one configured-duration appointment.
- A pet pricing basis multiplies by selected pets; booking does not.

Old offering rates default to **per booking**, preserving their rate without assuming every service charges per pet. Sitters can edit basis and session duration under My Services. Unsupported pricing units cannot be booked until configured. No real platform fee/tax rule exists in the repository, so this workflow adds **no fee, tax, discount, or premium coverage claim**. The example summary's hardcoded Rs.1,500 fee was not a backend pricing rule.

The summary requests authenticated authoritative quotes and lists all selected services and pets. Submission independently recalculates with current sitter offerings, validates ownership and availability, and commits booking lines, pets, status history and a sitter notification in one transaction.

## Sitter decisions and availability

Pending requests appear only for their assigned sitter. The existing status names are reused:

    pending → confirmed (accepted) or rejected
    confirmed → in_progress
    in_progress → completed

Existing pending/confirmed cancellation transitions are preserved. Rejection records an optional reason. All decisions use explicit transitions and update history and the **owner's user ID**, not the owner-profile ID. They never create a payment or mark a booking as paid.

Submit and accept serialize at the sitter row. Acceptance rechecks blocked dates, working hours and overlapping confirmed/in-progress care. Capacity defaults to 1 until the sitter configures it. Boarding capacity counts pets; multiple overnight lines in one booking occupy pet capacity once. Appointments use a separate concurrent appointment capacity and may occur while boarding is underway. Exact half-open appointment intervals allow a new visit when another finishes. The existing Availability UI now saves its blocked dates, capacities and working hours instead of leaving those controls only in local state. Changing availability doesn't retroactively cancel accepted care; future submissions/acceptance use the new settings.

## Existing integrations

- Owner booking history/details and requested/confirmed pages use persisted data. Owner details refresh while visible.
- Bell icons retain the existing navigation layout and show stored notifications linking to the booking.
- Both booking detail screens link to Messages with bookingId.
- The current checkout has **no payment gateway**: it used demo cards and local setPaid state. It now shows the actual accepted booking total and does not claim to have charged a real card. Payment processing needs a separate provider integration.
- The current messaging code has only sender/receiver message storage and a sitter API, not the full conversation implementation described in earlier chat. This change reuses that table, adds a booking foreign key, and provides a booking-authorized thread through the existing Messages screens. It does not create a second conversation database or send automatic messages. Booking threads support text, pagination, persistent read flags and refresh polling. Existing general message screens and APIs remain available.

## Endpoints

| Route | Operations |
| --- | --- |
| /api/bookings/options?sitterId= | GET selected sitter and actual offerings |
| /api/bookings/drafts | POST fixed-sitter owner draft |
| /api/bookings/drafts/:id | GET/PATCH private draft; PATCH requires current version |
| /api/bookings/quote | POST draft selection for authoritative quote |
| /api/bookings | POST saved draft to create/reuse pending booking |
| /api/bookings/:id | GET authorized owner booking |
| /api/sitter/bookings | GET assigned sitter bookings |
| /api/sitter/bookings/:id | GET/PATCH assigned request; PATCH accepts status and optional reason |
| /api/sitter/services/:id | PATCH rate/unit/basis/session duration |
| /api/sitter/availability | GET/PUT hours, blocked dates and capacities |
| /api/owner/notifications | GET/PATCH authenticated owner's notifications |
| /api/bookings/:id/messages | GET/POST/PATCH booking-participant message thread |

## Tests

    node --test tests/bookings.integration.test.mjs
    npx next typegen
    npx tsc --noEmit

The integration tests use a disposable in-memory PostgreSQL instance via Prisma's installed local tooling, the actual API/service functions and isolated owner/sitter session identities. They do not use DATABASE_URL. They need localhost socket access. Coverage includes exact mixed-service totals, explicit per-pet pricing, persistence/restoration, another owner's pet, unavailable service, unauthorized draft/decision access, repeated submissions, pending visibility, accept/reject history/reason, notifications to the correct user IDs, unchanged payment state, unchanged price snapshots, booking-message authorization, capacity conflicts, and concurrent acceptance.

Still verify the full Add Pet browser journey and two real signed-in owner/sitter browser sessions after migration, using your configured database. The isolated tests do not prove live Neon connectivity, browser interactions, or a functioning payment provider.

## Changed files

- app/(dashboard)/owner/bookings/[bookingId]/page.tsx
- app/(dashboard)/owner/bookings/booking-confirmation.tsx
- app/(dashboard)/owner/bookings/confirmation-loader.ts
- app/(dashboard)/owner/bookings/confirmed/page.tsx
- app/(dashboard)/owner/bookings/new/components/booking-context.tsx
- app/(dashboard)/owner/bookings/new/components/booking-summary.tsx
- app/(dashboard)/owner/bookings/new/dates/page.tsx
- app/(dashboard)/owner/bookings/new/instructions/page.tsx
- app/(dashboard)/owner/bookings/new/layout.tsx
- app/(dashboard)/owner/bookings/new/page.tsx
- app/(dashboard)/owner/bookings/new/pet/page.tsx
- app/(dashboard)/owner/bookings/page.tsx
- app/(dashboard)/owner/bookings/requested/page.tsx
- app/(dashboard)/owner/bookings/use-owner-booking.ts
- app/(dashboard)/owner/checkout/checkout-client.tsx
- app/(dashboard)/owner/checkout/page.tsx
- app/(dashboard)/owner/messages/page.tsx
- app/(dashboard)/owner/sitters/sitter-card.tsx
- app/api/bookings/[id]/messages/route.js
- app/api/bookings/[id]/route.js
- app/api/bookings/drafts/[id]/route.js
- app/api/bookings/drafts/route.js
- app/api/bookings/options/route.js
- app/api/bookings/quote/route.js
- app/api/bookings/route.ts
- app/api/owner/notifications/route.js
- app/api/sitter/availability/route.js
- app/api/sitter/bookings/[id]/route.js
- app/api/sitter/services/[id]/route.js
- app/api/sitter/services/route.js
- app/owner/pets/add/page.tsx
- app/sitter/bookings/[id]/page.js
- app/sitter/bookings/page.js
- app/sitter/layout.js
- app/sitter/messages/page.js
- app/sitter/services/availability/page.js
- app/sitter/services/page.js
- components/bookings/booking-breakdown.tsx
- components/bookings/booking-chat.tsx
- components/bookings/booking-decision.tsx
- components/bookings/booking-notifications.tsx
- components/bookings/booking-refresh.tsx
- components/bookings/service-pricing.tsx
- components/owner-dashboard/dashboard-header.tsx
- docs/booking-workflow.md
- lib/booking-api.ts
- modules/bookings/booking-http.js
- modules/bookings/booking-rules.mjs
- modules/bookings/booking.service.js
- modules/messaging/booking-chat.service.js
- prisma/migrations/20261118090000_multi_service_bookings/migration.sql
- prisma/schema.prisma
- tests/bookings.integration.test.mjs
- tests/fixtures/booking-baseline.sql
