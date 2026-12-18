# Server scope
Inherits ../AGENTS.md. Applies to server/ only.
- Keep Express 5/Mongoose 8; no legacy connection flags or callback APIs.
- Verify Firebase identity on server. Derive author/key from verified identity, never body fields.
- S3 is private; presigned POST <=300s and <=5 MiB, quarantine verification before immutable published snapshot.
- Validate declared MIME, actual magic bytes, byte length and decoder limits; no SVG/executable passthrough.
- Preserve idempotency/ownership checks and sanitized errors. No secret/stack/URI in responses or logs.
- Keep existing standard mongodb:// configuration mitigation and document unresolved driver advisories.
- Tests must use isolated mongod/replica sets and storage/auth doubles, never user database or live S3.
- Run unit tests plus npm run test:integration after changing persistence/security boundaries.
