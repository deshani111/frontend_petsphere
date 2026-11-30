# Security Fixes

## Implemented

### Server-side logout invalidation

The logout route increments `users.session_version`. Session verification rejects previous tokens whose `sv` does not match the database record.

### Public contact privacy

Public marketplace detail serialization now excludes email and phone. It also does not expose owner details to public callers.

### Upload signature validation

Added `lib/file-security.js` and applied it to pet uploads, marketplace images, sitter profile images, and verification documents. Allowed MIME types now require matching image/PDF byte signatures.

### Password-reset policy

Reset passwords now require 8-16 characters, uppercase, lowercase, and special characters.

### Request-origin protection

The Next.js proxy rejects mutating API requests with a mismatched `Origin`. The login route also checks origin explicitly.

### Security headers

Added:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- Production HSTS

## Verification

- `npx playwright test tests/security.spec.ts`: 5 passed
- `npx tsc --noEmit`: passed
- `npm run build`: passed
- `npm audit --omit=dev`: 0 vulnerabilities
