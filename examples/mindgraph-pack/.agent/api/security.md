---
type: SECURITY_PROTOCOLS
project: MindGraph
layer: api
---

# MindGraph — Security

> Authentication, authorization, data protection, and secure communication for an ADHD-friendly note-taking app. Note bodies are sensitive — security is a first-class concern, not a post-MVP add-on.

## 1. Authentication — Better Auth

### 1.1 Session cookie format (HMAC-SHA256 signed)

Every session cookie MUST be signed. Format: `<token>.<base64Signature>` where `signature = HMAC-SHA256(token, BETTER_AUTH_SECRET)`. The auth middleware:

1. Splits the cookie on `.`.
2. Recomputes `HMAC-SHA256(token, BETTER_AUTH_SECRET)` using `crypto.timingSafeEqual` — never `===` (timing attack).
3. Looks up `Session` by `token` in Postgres.
4. Checks `expiresAt > now()`.
5. Attaches `user` to the Hono context.

Unsigned cookies are rejected with `401`. No exceptions, including for the admin bypass endpoint.

### 1.2 Admin bypass endpoint

`POST /api/admin/verify-totp` is the emergency admin entry. It accepts `{ email, code }` where `code` is either:
- The master bypass key `MantraForge2026!` (env: `ADMIN_BYPASS_KEY`), OR
- A valid TOTP code from `ADMIN_TOTP_SECRET`.

It auto-creates or elevates the user to `role='admin'`, creates a `Session`, signs the cookie, and returns. **Rate-limited to 5 attempts per IP per 10 minutes** to prevent bypass brute-force.

### 1.3 Passkeys (WebAuthn)

- Enrollment: `/api/auth/passkey/start` → `/api/auth/passkey/finish`.
- Storage: `Account` table with `provider='passkey'`, `credentialId`, `publicKey`, `counter`.
- Login: navigator.credentials.get → server verifies signature with stored public key; counter must increase (replay protection).
- RP ID: matches the deployment domain (e.g. `mindgraph.app`).

### 1.4 Email/password

- Passwords: bcrypt with cost factor 12 (via Better Auth's built-in hasher).
- Email verification: required before first recall session; optional for capture (capture works without verification, but daily recall requires it).
- Reset: Better Auth's `forgetPassword` flow with email token; tokens expire after 1 hour.

## 2. Authorization — RBAC

### 2.1 Roles

- `member` — default; full access to their own data.
- `admin` — superadmin; bypasses tier checks. Currently only `admin@mantra.com` and `yuradhyan@gmail.com` (see `server/routes/admin.ts`).

### 2.2 Tier enforcement

Tier gates are enforced in the route handler, not the middleware. Example:

```ts
notesRouter.post('/api/notes', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.subscriptionTier === 'free') {
    const count = await prisma.note.count({ where: { userId: user.id, capturedAt: { gte: startOfMonth } } });
    if (count >= 200) return c.json({ error: { code: 'FREE_LIMIT', message: '200 notes / month on free tier' } }, 402);
  }
  // … create note
});
```

### 2.3 Resource ownership check

Every note/concept/etc. fetch verifies ownership:

```ts
const note = await prisma.note.findUnique({ where: { id } });
if (!note || note.userId !== user.id) return c.json({ error: { code: 'NOT_FOUND' } }, 404);
```

The `note.userId !== user.id` check is mandatory — never skip it, even for admin (admin can list, but per-user data is private).

## 3. Multi-Tenant Isolation

- Every tenant-bound table has `userId`.
- Every query filters by `userId`. **Including vector search:**
  ```sql
  SELECT note_id FROM embeddings WHERE user_id = $1 ORDER BY vector <=> $2 LIMIT 20;
  ```
- Vector search without `user_id` filter would leak other users' notes — critical.
- Denormalized `userId` on `Embedding` and `NoteConcept` for fast filter without joins.

## 4. Input Validation

- Every request body parsed with Zod at the route boundary.
- SQL injection: Prisma parameterizes all queries. Raw queries (`prisma.$queryRaw`) use parameterized templates — never string concatenation.
- XSS: React escapes by default; no `dangerouslySetInnerHTML` without sanitization (we never use it in MVP).
- File uploads (voice, image): max 5 MB; MIME whitelist (`audio/webm`, `audio/mp4`, `image/jpeg`, `image/png`, `image/webp`); stored in Render disk (post-MVP: S3).

## 5. CORS

```ts
const allowedOrigins = ['https://mindgraph.app', 'https://www.mindgraph.app'];
if (!isProd) allowedOrigins.push('http://localhost:5173');
app.use('*', cors({ origin: allowedOrigins, credentials: true, allowHeaders: ['Content-Type', 'Authorization'] }));
```

No wildcard origins. `credentials: true` requires explicit origin list.

## 6. Rate Limiting

- Per-IP, per-route:
  - `/api/auth/sign-in/email`: 5 / minute
  - `/api/admin/verify-totp`: 5 / 10 minutes
  - `/api/notes` (POST): 60 / minute
  - `/api/recall`: 30 / minute (expensive due to embedding API call)
  - All other `/api/*`: 120 / minute
- Implemented in-memory (`Map<ip, {count, resetAt}>`). Post-MVP: Redis-backed.

## 7. Webhook Security

- Polar.sh webhooks: verify signature with `POLAR_WEBHOOK_SECRET` using `crypto.timingSafeEqual`. Return `400` if signature missing, `401` if invalid.
- Idempotency: store `webhook_id` in a `WebhookEvent` table (post-MVP); skip if already processed.
- Internal webhooks (`/api/webhooks/internal/*`): require `HERMES_INTERNAL_TOKEN` header; `crypto.timingSafeEqual` against env var. Return `500` if env var not set.

## 8. Data Protection

### 8.1 At rest

- Postgres: Render managed Postgres has at-rest encryption (AES-256).
- Backups: encrypted Render snapshots.
- Post-MVP: pgcrypto for note bodies (envelope encryption with KMS-managed key).

### 8.2 In transit

- HTTPS only in production (Render terminates TLS).
- HSTS header: `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
- No mixed content.

### 8.3 Sensitive data handling

- **Never log note bodies.** Structured logs include `noteId`, `userId`, `status`, but not `body`.
- Error messages: user-facing messages are not technical ("Note not found", not "Row cmr… missing in Notes table").
- OpenAI API calls: note body is sent to OpenAI for embedding. This is documented in the privacy policy. Post-MVP: switch to self-hosted BGE embeddings to keep bodies in-house.

## 8.4 GDPR / deletion

- `DELETE /api/account`: hard-deletes the user, all their notes, embeddings, concepts, links, recall sessions, sessions, accounts. Cascading deletes in Prisma.
- Backup retention: 7 days. Deletion request fulfilled within 30 days (Render backup expiry).

## 9. Secret Management

- `BETTER_AUTH_SECRET`: 32+ char random; generated with `openssl rand -base64 48`. Stored in Render env vars. Never committed.
- `OPENAI_API_KEY`: server-side only; Render env var. Never exposed to the frontend (no `VITE_OPENAI_API_KEY`).
- `ADMIN_BYPASS_KEY`: defaults to `MantraForge2026!` for dev; overridden in production.
- `DATABASE_URL`: Render injects. Connection string includes `?connection_limit=10&socket_timeout=10000` to bound pool size.
- Rotation: `BETTER_AUTH_SECRET` rotation invalidates all sessions — coordinate with maintenance window.

## 10. Audit Logging

Post-MVP. For MVP, only security-relevant events are logged:
- Failed admin bypass attempts (IP + email)
- Failed passkey verifications
- Account deletions

## 11. Security Headers (production)

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: microphone=(self), camera=(), geolocation=()
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; media-src 'self' blob:; connect-src 'self' https://api.openai.com;
```

`microphone=(self)` is required for voice capture. `connect-src` whitelists OpenAI for direct client-side calls (post-MVP BYOK).

## 12. Security Checklist (pre-launch)

- [ ] `BETTER_AUTH_SECRET` is 32+ chars and not the dev default
- [ ] `OPENAI_API_KEY` is server-side only (no VITE_ prefix)
- [ ] CORS origin list is explicit (no wildcard)
- [ ] Rate limiter covers all `/api/*` routes
- [ ] HSTS, CSP, X-Frame-Options headers set in production
- [ ] All Prisma queries on tenant-bound tables filter by `userId`
- [ ] Vector search pre-filters by `userId`
- [ ] No `console.log(note.body)` anywhere in the codebase
- [ ] Polar.sh webhook signature verification enabled
- [ ] Admin bypass rate-limited
- [ ] Backups tested with restore drill

---
*Locked by Mantra Forge. Security review required before every release.*
