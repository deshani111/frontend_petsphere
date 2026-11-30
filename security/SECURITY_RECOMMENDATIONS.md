# Security Recommendations

## Before production deployment

1. Implement persistent login and verification resend throttling at the edge or with Redis/database-backed counters.
2. Add a CSP using nonce/hash values for scripts and an explicit image, font, and connection allowlist.
3. Add idempotency keys to booking creation and payment operations.
4. Move pet, marketplace, and profile uploads to authenticated object storage with private defaults where appropriate.
5. Add malware scanning or a sandboxed conversion pipeline for user-uploaded documents.
6. Configure ESLint to exclude `.next`, `.next-dev`, and other generated directories.
7. Add security smoke tests to CI with isolated test accounts and database.
8. Configure production monitoring for repeated authentication failures, moderation actions, and account recovery abuse.
9. Rotate the production `AUTH_SECRET`, Brevo API key, database credential, and reset-limit secret if exposed.
10. Confirm HTTPS, HSTS, secure proxy headers, and trusted host configuration at the deployment platform.
