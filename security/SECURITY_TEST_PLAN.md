# Security Test Plan

## Automated coverage added

`tests/security.spec.ts` currently verifies:

1. Unauthenticated pet reads return 401.
2. Unauthenticated pet uploads return 401.
3. Cross-origin login requests return 403.
4. Public marketplace details omit seller contact fields.
5. File signature validation rejects mismatched content.

## Planned test accounts and environment

- Use only local/test accounts.
- Use a disposable database or isolated test schema.
- Never use production credentials or user data.
- Test owner, sitter, and admin roles with separate accounts.

## Additional browser/API tests

- Invalid and expired session cookies.
- Logout invalidates old session tokens.
- Owner cannot read/update/delete another owner's pet.
- Sitter cannot update another sitter's booking.
- Admin-only routes reject owner/sitter roles.
- Marketplace edit/delete reject non-owners.
- Invalid JSON and oversized payloads are rejected.
- Upload renamed executable, polyglot, and mismatched-signature files.
- Password reset and email verification tokens expire and cannot be reused.
- Login and password-reset throttling remain effective across instances.
- Mutation requests reject cross-origin `Origin` values.
