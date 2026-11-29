---
type: STATE_MACHINE
project: MindGraph
layer: architecture
---

# MindGraph — Data Flow

> State transitions, happy + unhappy request paths, and Mermaid sequence diagrams for the three core flows: Note Capture, Memory Recall, and Daily Resurface.

## 1. Note Capture Flow

### State Machine (per note)

```
[ DRAFT ] ──submit──> [ PERSISTED ] ──async──> [ EMBEDDING_QUEUED ]
                                                   │
                                                   ├──success──> [ EMBEDDED ] ──async──> [ CONCEPT_EXTRACTED ] ──async──> [ GRAPH_LINKED ] ──> [ READY ]
                                                   │
                                                   └──fail─────> [ EMBEDDING_FAILED ] ──retry every 60s──> [ EMBEDDING_QUEUED ]

[ PERSISTED ] ──user edits body──> [ PERSISTED ] (re-embeds via the same async path)
[ READY ] ──user archives──> [ ARCHIVED ] (excluded from default recall, still searchable)
[ ANY ] ──user deletes──> [ DELETED ] (hard delete + embedding purge)
```

### Sequence Diagram — Happy Path

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant F as Frontend (React)
    participant B as Backend (Hono)
    participant DB as Postgres + pgvector
    participant Q as Background Queue
    participant OAI as OpenAI API

    U->>F: Type/speak note, hit Enter
    F->>B: POST /api/notes { body, source }
    B->>B: Zod validate; require userId from session
    B->>DB: INSERT Note (status='PERSISTED')
    B-->>F: 201 { note } (in < 1s)
    F-->>U: Note appears with "processing" badge

    B->>Q: enqueue embedAndExtract(noteId)
    Q->>OAI: POST /v1/embeddings { input: body, model: text-embedding-3-large }
    OAI-->>Q: { embedding: [...] }
    Q->>DB: INSERT Embedding { noteId, vector }
    Q->>OAI: POST /v1/chat/completions { model: gpt-4o-mini, prompt: extract concepts }
    OAI-->>Q: { concepts: ["focus mode", "design tokens", …] }
    Q->>DB: UPSERT Concept rows; INSERT ConceptLink edges (or update weights)
    Q->>DB: UPDATE Note SET status='READY' WHERE id=?
    Note over U,F: Badge flips to "ready"; note now searchable + appears in graph
```

### Unhappy Path — Embedding API 5xx

```mermaid
sequenceDiagram
    participant Q as Background Queue
    participant OAI as OpenAI API
    participant DB as Postgres

    Q->>OAI: POST /v1/embeddings
    OAI-->>Q: 503 Service Unavailable
    Q->>DB: UPDATE Note SET embedding_error='openai_503', next_retry_at=now()+60s
    Note over Q: Every 60s, retry queue picks up notes with next_retry_at < now()
    Q->>OAI: retry (with exponential backoff, max 5 attempts)
    OAI-->>Q: 200 OK
    Q->>DB: INSERT Embedding; UPDATE Note SET status='READY'
```

## 2. Memory Recall Flow

### Sequence Diagram — Happy Path (query: "focus mode conversation")

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant DB as Postgres + pgvector
    participant OAI as OpenAI API

    U->>F: Cmd+K, types "focus mode conversation"
    F->>B: GET /api/recall?q="focus mode conversation"&limit=5
    B->>B: Auth check — userId from session
    B->>OAI: POST /v1/embeddings { input: query, model: text-embedding-3-large }
    OAI-->>B: { query_embedding: [...] }
    B->>DB: SELECT noteId FROM embeddings WHERE userId=? ORDER BY vector <=> query_embedding LIMIT 20
    DB-->>B: top 20 note ids (semantic candidates)
    B->>DB: SELECT * FROM notes WHERE id IN (...) — load note bodies
    DB-->>B: 20 candidate notes
    B->>B: Graph expansion: for each candidate, fetch its concepts; fetch notes sharing concepts
    B->>DB: SELECT noteId FROM notes JOIN note_concepts … (graph expansion)
    DB-->>B: +10 graph-expanded candidates
    B->>B: Rerank 30 candidates by (semantic_similarity * 0.6 + graph_proximity * 0.4)
    B-->>F: 200 { results: [top 5 notes with matched_concepts] }
    F-->>U: Results render with concept chips; latency p95 < 800ms
```

### Unhappy Path — Query Embedding Fails

```mermaid
sequenceDiagram
    participant B as Backend
    participant OAI as OpenAI API
    participant DB as Postgres

    B->>OAI: POST /v1/embeddings (for query)
    OAI-->>B: 500
    B->>DB: SELECT * FROM notes WHERE body ILIKE '%' || $1 || '%' AND userId=? LIMIT 5
    DB-->>B: keyword fallback results
    B-->>F: 200 { results, warning: "fallback_keyword_search" }
    Note over F: Show results with subtle "fallback mode" indicator
```

## 3. Daily Resurface Flow (Cron)

### Sequence Diagram

```mermaid
sequenceDiagram
    participant Cron as Render Cron
    participant B as Backend
    participant DB as Postgres
    participant OAI as OpenAI API

    Cron->>B: GET /api/daily/generate (authenticated as system)
    B->>DB: SELECT users WHERE dailyRecallHour = current_hour
    DB-->>B: list of users
    loop per user
        B->>DB: SELECT notes WHERE userId=? AND status='READY' AND NOT isPinned AND NOT isArchived
        DB-->>B: all user's eligible notes
        B->>B: Score notes by forgottenness = (days_since_captured * (1 - recent_open_count))
        B->>B: Pick top 5-10 with diversity constraint (max 2 from same concept cluster)
        B->>DB: INSERT RecallSession { userId, noteIds, sessionDate }
    end
    Note over U: On next app open, DailyRecallBanner fires; user opens session
```

## 4. Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant DB as Postgres

    U->>F: Enter email + password
    F->>B: POST /api/auth/sign-in/email
    B->>DB: SELECT user WHERE email=?
    B->>B: bcrypt.verify(password, user.hash)
    B->>DB: INSERT Session { token: randomBytes(32), userId, expiresAt: now()+7d }
    B->>B: signToken = `${token}.${hmacSha256(token, BETTER_AUTH_SECRET)}`
    B-->>F: Set-Cookie: better-auth.session_token=<signToken>; HttpOnly; SameSite=Lax
    F->>F: Store cookie; redirect to /app
```

## 5. Passkey Enrollment (WebAuthn)

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant Auth as Authenticator (TPM/TouchID)

    U->>F: Click "Enable passkey"
    F->>B: POST /api/auth/passkey/start
    B-->>F: { challenge, rpId, userHandle }
    F->>Auth: navigator.credentials.create({ publicKey: challenge })
    Auth-->>F: { attestationObject, clientDataJSON }
    F->>B: POST /api/auth/passbook/finish { attestation, clientData }
    B->>DB: INSERT Account { provider: 'passkey', credentialId, publicKey }
    B-->>F: 200 OK
```

## 6. Cancellation & Concurrency Rules

- **Note edits**: If a user edits a note while embedding is in-flight, the in-flight embedding result is discarded; a new embed job is enqueued.
- **Recall search**: Cancelled if the user navigates away (AbortController); no orphan DB queries.
- **Daily recall cron**: Idempotent — re-running for the same user on the same day overwrites the existing RecallSession (upsert).
- **Embedding retry**: Max 5 attempts with exponential backoff (60s, 120s, 240s, 480s, 960s). After 5 fails, the note stays searchable by keyword; manual retry button shown in UI.

---
*Generated by Mantra Forge. Diagrams are declarative — keep them in sync with `.agent/api/internal-conventions.md` after route changes.*
