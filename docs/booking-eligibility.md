# Sitter-specific booking eligibility

The existing booking UI is preserved. No schema migration is needed: the implementation reuses `pet_sitter.pet_preferences` (text), `pet_sitter_service`, `service_type`, `pet`, weekly/blocked availability and the existing capacity checks.

## Changed files

- `lib/booking-eligibility.ts`: shared policy parser and structured eligibility results.
- `modules/bookings/booking.service.js`: full service catalog with sitter-specific eligibility/prices, selected-pet server checks, availability metadata and acceptance service revalidation.
- `modules/bookings/booking-http.js`: structured `fields` details on validation errors.
- `app/api/sitter/pet-preferences/route.js`: authenticated sitter GET/PUT of the existing preference field.
- `components/bookings/pet-acceptance-settings.tsx` and `app/sitter/Profile/edit/page.js`: Accepted Pets controls within the existing profile editor, with a separate Save pet preferences action.
- `app/(dashboard)/owner/bookings/new/components/booking-context.tsx`: eligible-only selections, draft restoration and Add Pet checks, refresh on focus/every 30 seconds, invalidation notices and quote clearing.
- `app/(dashboard)/owner/bookings/new/page.tsx`: visible grey unavailable service cards, actual offering prices, disabled interaction and visible reasons.
- `app/(dashboard)/owner/bookings/new/pet/page.tsx`: visible disabled pet cards with specific eligibility reasons.
- `app/(dashboard)/owner/bookings/new/dates/page.tsx`: blocked dates and unavailable weekdays disabled without treating partially occupied days as fully unavailable.
- `app/(dashboard)/owner/bookings/new/components/booking-summary.tsx`: only eligible selected services/pets are included.
- `tests/bookings.integration.test.mjs`: expanded actual Prisma/API tests against a disposable PostgreSQL database.
- `tests/booking-eligibility.spec.js`: browser tests with intercepted data.
- `app/design-preview/booking-form/[[...step]]/page.tsx` and `components/shared/layout-shell.js`: development-only shared-component rendering for browser verification; no mock records are added to live pages or the database.

## Rules and data

The service cards come from the database service catalog. Each is enabled only when this sitter has an active offering with a supported pricing unit and booking/pet pricing basis. Missing offerings show “This sitter doesn't provide this service.” Unsupported offering configuration has a separate explanation. Missing prices are never fabricated. Multi-service selection and existing server pricing calculations are retained.

The existing pet_preferences field stores JSON with explicit accepted `species` and optional `maxWeight` (kg), `minAge`/`maxAge` (years), and `excludedBreeds`. Recognized comma-separated legacy species lists are also read. Unknown free-text preferences are treated as unconfigured rather than guessed. An unconfigured sitter cannot claim pet compatibility: cards explain that acceptance preferences need configuration. Missing required species, weight, age or breed information has a distinct missing-information reason.

Only actual pet species is used to classify a pet. Name/image/breed is never used to infer species. Species aliases such as Dogs/Cats are normalized. Weight and age limits apply only when explicitly saved. Breed exclusions require exact case-insensitive matches with an explicitly saved exclusion. Medical notes do not cause automatic rejection.

There are no pet size categories or service-specific acceptance fields in the existing models. No small/medium/large thresholds, medical restrictions or service-specific exclusions were invented. This policy applies to every selected pet across all selected services. There is no per-service pet assignment UI because the booking model currently assigns the same pet selection across services.

## API and state behavior

- Existing `GET /api/bookings/options?sitterId=` now returns the complete service catalog with reasons/bookable flags, parsed pet policy and weekly/blocked availability metadata.
- Existing quote and submit routes use fresh database pets/preferences/offerings. Every pet must belong to the authenticated owner. Client isEligible flags and prices are ignored. Invalid selections return a 409 with structured pet IDs/reason codes or service IDs. Submit failures roll back without creating partial bookings.
- Existing draft endpoints remain owner-scoped; incomplete drafts can be saved, but invalid restored selections are removed with visible notices before they enter the summary.
- New `GET/PUT /api/sitter/pet-preferences` uses the authenticated sitter, never a supplied sitter ID. Invalid limits or empty species selections are rejected.
- Add Pet still uses the existing pet creation workflow and preserves the draft. A compatible returned pet is selected; an incompatible one remains visible and disabled with a reason. Other valid selections remain.
- Settings refresh on focus and every 30 seconds. Changed selections are removed with a notice, and quotes are cleared/recomputed when settings change. Backend quote/submit always recheck current data regardless of polling delay.
- Existing acceptance rechecks availability/conflicts and now blocks acceptance when a requested service is no longer active. Saved prices and requested line items are not rewritten. Changed profile pet preferences do not automatically reject historical pending bookings or cancel accepted bookings.

The calendar disables only explicit blocked days and non-working weekdays. Working-hour windows, service durations, accepted-booking overlaps and capacities continue to be checked by the authoritative quote/submission/acceptance logic. The UI does not block entire days based on partial appointment conflicts.

## Setup

Sitters must open Profile → Edit → Accepted pets, select supported species, optionally set limits, and click Save pet preferences. This includes the Demo Sitter if its preferences are blank. No live sitter preferences were changed by this implementation. Existing profile editing does not overwrite this field. No new environment variables, providers or migration commands are required.

## Verification

Executed successfully:

- `node --test tests/bookings.integration.test.mjs`: 2 tests passed, including the expanded real Prisma/API scenario in disposable PostgreSQL. Added checks cover catalog disabling, species rejection with an actual cat record, weight/age/breed restrictions, missing data, unconfigured preferences, forged eligibility flags, no partial bookings, inactive-service rejection at submission and acceptance, preference endpoint authorization/validation, plus prior booking/payment/message regression cases.
- `npx playwright test tests/booking-eligibility.spec.js --reporter=list`: 1 browser test passed. It verifies unavailable services are disabled with visible messages, available services remain multi-selectable, a cat is disabled under a dogs-only policy, a compatible dog is selectable, an incompatible newly added pet is not selected, prior valid selection is preserved, and the mobile viewport does not overflow. All browser API data is intercepted; no live booking is created.
- `npx tsc --noEmit`: passed.
- Targeted ESLint: zero errors; existing img and profile location.assign warnings remain.

Full live two-account journeys and every optional restriction in the browser were not exercised. Date capacities remain server-authoritative rather than represented as a complete interactive slot calendar. Size/service-specific/medical acceptance policies need explicit future model support if required. No UI redesign, sidebar/nav changes, price changes or destructive migrations were introduced.
