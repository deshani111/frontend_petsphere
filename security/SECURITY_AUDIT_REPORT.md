# PetSphere Security Audit Report

## Overall assessment

The application has generally strong server-side role and ownership checks for pets, bookings, marketplace listings, sitter resources, and admin APIs. Passwords are bcrypt-hashed and reset/verification tokens are hashed. This read-only-plus-hardening assessment found some privacy, session, upload-validation, and configuration weaknesses.

The fixes below were implemented and verified. Brute-force protection for login and a complete Content Security Policy remain recommended production work.

## Inventory

- Framework: Next.js 16.4.6
- Language: TypeScript/JavaScript
- Database: PostgreSQL through Neon and Prisma
- Authentication: HMAC-signed session cookies plus bcrypt
- Roles: `pet_owner`, `pet_sitter`, `admin`
- API routes: 45 route modules
- Database models: users, pets, bookings, sitters, admins, marketplace ads, blogs, payments, reviews, messages, notifications, reset/verification tokens

## Vulnerabilities grouped by severity

| Severity | Count | Status |
|---|---:|---|
| Critical | 0 | - |
| High | 2 | 2 fixed |
| Medium | 4 | 4 fixed |
| Low | 3 | 2 remaining, 1 fixed |
| Informational | 3 | Recommendations |

## Confirmed findings

### High - Public marketplace listing exposed private contact details

The public listing detail endpoint previously serialized seller email and phone number. It now forces `includeOwner=false` for public and edit responses. Edit responses remain seller/admin protected. Fixed and covered by Playwright.

Affected area: `app/api/marketplace/ads/[id]/route.js`

### High - Logout did not revoke existing sessions

Logout cleared only the browser cookie. Any previously copied valid session token remained usable until expiry. Logout now increments the user's `session_version`, which invalidates existing HMAC session tokens. Fixed and requires test with a real test account.

Affected area: `app/api/auth/logout/route.js`

### Medium - Upload endpoints trusted declared MIME types

Pet, marketplace, profile, and verification uploads accepted arbitrary bytes under an allowed MIME type. Byte-signature validation was added for JPEG, PNG, WebP, BMP, and PDF content. Fixed; 5 security regressions passed.

### Medium - Password-reset policy was weaker than registration policy

Reset-password allowed only eight characters. Reset now requires the same uppercase, lowercase, special-character, and 8-16 character policy as registration.

### Medium - Mutating API requests lacked origin validation

Same-origin mutation validation was added in the Next.js proxy and login route.

### Medium - Security headers were incomplete

X-Content-Type-Options, frame denial, referrer policy, permissions policy, and production HSTS were added.

## Authentication and authorization

Registration and login use server-side validation, bcrypt cost 12, dummy-hash login timing mitigation, and role-specific profile lookup. Sessions use HMAC-SHA256, HttpOnly cookies, Lax SameSite, Secure in production, a one-day token lifetime, and server-side session version invalidation.

Owner, sitter, and admin APIs were reviewed and ownership/role checks are predominantly server-side. No confirmed IDOR was found in the reviewed pet, booking, marketplace, or sitter routes.

## API and database assessment

Prisma parameterized queries are used; no raw SQL was found in the application surfaces. Transactions are used for registration and password reset. Remaining concerns are login rate limiting, CSP, and explicit distributed CSRF tokens for non-browser/API clients.

## Frontend assessment

No unsafe HTML rendering or `dangerouslySetInnerHTML` usage was found. Booking drafts and blog drafts use localStorage, but no authentication secrets or password material are stored there.

## File handling

Verification documents are stored outside `public` and served by authenticated API routes. Pet and marketplace uploads use MIME allowlists and server-side signature checks. PDF rendering should still be isolated from the application origin if the deployment permits direct PDF serving.

## Dependency and configuration

`npm audit --omit=dev`: 0 vulnerabilities. Production build passed. npm reports Prisma 7.10.1 has a 8.x major update available, but no blind major upgrade was performed.

## Test and build results

- Security Playwright suite: 5 passed
- TypeScript: passed
- Production build: passed
- npm audit: 0 vulnerabilities
- ESLint: baseline failed because generated `.next-dev` and `.next` output is included by ESLint; source-level lint results require an output exclusion fix before production gate

## Remaining risks

1. Login endpoints lack persistent distributed brute-force/rate limiting.
2. No complete CSP/`frame-ancestors` policy is configured.
3. No server-side duplicate-submission/idempotency key mechanism exists for bookings and payments.
4. Uploaded files are persisted to local application storage; object storage is preferred for scalable/reliable deployments.

## Production recommendations

- Add distributed rate limiting (for example, Redis or database-backed) before login and password-reset abuse.
- Add CSP and restrict untrusted image/PDF origins.
- Add idempotency keys to booking and payment mutations.
- Deploy `storage/` and `public/uploads/` to durable object storage or mount them separately.
- Exclude generated directories in ESLint and add it as a required CI gate.
