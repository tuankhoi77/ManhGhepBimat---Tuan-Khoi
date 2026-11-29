# MathFlip Pro 6 — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership & Verified Identity**: Only verified Firebase Auth users (`request.auth != null && request.auth.token.email_verified == true`) may access their own `/users/{userId}` document and subcollections (`/questions`, `/records`).
2. **Master Gate Relational Sync**: A question document at `/users/{userId}/questions/{questionId}` or a record document at `/users/{userId}/records/{recordId}` cannot be read (single `get`), created, updated, or deleted unless the parent `/users/{userId}` document exists.
3. **Zero PII Exposure**: No email, phone, or physical address is stored in Firestore documents; `list` is explicitly denied on `/users`.
4. **Immutable Ownership & Timestamps**: `uid` / `ownerId`, `createdAt`, `scopeId`, and `boardSize` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Bounded Payloads & Strict Allowlists**: Every document key set is validated with `hasAll` + `hasOnly`, every string enforces `.size()` limits matching `firebase-blueprint.json`, and all document IDs match `^[a-zA-Z0-9_-]+$` (<= 128 chars).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Reading `/users/alice/questions/q1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Creating `/users/alice` when `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Identity Spoofing**: User `bob` creating `/users/alice/questions/q1` with `ownerId: "alice"` -> `PERMISSION_DENIED`.
4. **Mismatched Owner Field**: User `alice` creating `/users/alice/questions/q1` with `ownerId: "bob"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Creating `/users/alice` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Orphaned Subcollection Write (Master Gate Bypass)**: Creating `/users/alice/questions/q1` when parent `/users/alice` does not exist -> `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: Writing to `/users/alice/questions/bad..id$with/chars` or >128-char ID -> `PERMISSION_DENIED`.
8. **String Overflow (Denial of Wallet)**: Creating a question where `question` is 500 characters (`> 240` maxLength) -> `PERMISSION_DENIED`.
9. **Invalid Enum Injection**: Updating `/users/alice` with `themeId: "hacked-theme"` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: Updating `/users/alice/questions/q1` to alter `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: Creating `/users/alice/records/all_20` with a past client timestamp instead of `serverTimestamp()` (`request.time`) -> `PERMISSION_DENIED`.
12. **Blanket Collection Scraping**: Calling `list` on `/users` or `list` on `/users/alice/questions` as `bob` -> `PERMISSION_DENIED`.
