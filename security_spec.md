# Security Specification — 45 Properties Salem

## 1. Data Invariants
1. **Admin Authority (`isAdmin`)**: Only verified users whose UID exists in `/admins/{uid}` (excluding the `_primary` lock sentinel) may create/update/delete `/properties/{propertyId}`, `/siteSettings/public`, or `/admins/{uid}`, or triage `/visitRequests/{requestId}`. The `_primary` sentinel lock can only be claimed atomically once alongside the claimant's own `/admins/{uid}` record.
2. **No Self-Assigned Privileges**: `/users/{uid}` strictly allows only `uid`, `email`, `displayName`, `photoURL`, `phone`, `createdAt`, `updatedAt`. Any `role`, `isAdmin`, or unknown shadow key is rejected by `keys().hasOnly(...)`.
3. **PII Isolation**: `/users/{uid}`, `/users/{uid}/saved/{propertyId}`, and `/visitRequests/{requestId}` cannot be read or listed by unauthenticated users or non-owners (unless `isAdmin()`).
4. **Path ID & Size Hardening**: Every single-document `get`, `create`, `update`, and `delete` checks `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, max length 128), and every string and list enforces explicit `.size()` caps.
5. **Temporal Integrity**: `createdAt == request.time` on creation, `createdAt == existing().createdAt` (immutable) on update, and `updatedAt == request.time` on create/update.
6. **Verified Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
7. **Terminal State Locking**: Once a `VisitRequest` reaches `completed` or `cancelled`, non-admin owners cannot mutate it further.
8. **Secure List Queries**: `allow list` on `/users` and `/admins` requires `isAdmin()`; `allow list` on `/visitRequests` enforces `isAdmin() || (isVerifiedUser() && resource.data.userId == request.auth.uid)`.

## 2. The "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated property creation**: `create /properties/FP-999` with `request.auth == null`.
2. **Standard buyer creating/editing listing**: Non-admin user attempts `create` or `update` on `/properties/FP-24100`.
3. **Self-promotion via user profile shadow field**: User creates `/users/{uid}` including `"isAdmin": true` or `"role": "admin"`.
4. **Non-admin adding self to `/admins`**: Authenticated user attempts `setDoc(/admins/{uid}, ...)` after `_primary` lock already exists.
5. **Unverified email admin claim attempt**: Token has `email_verified: false` when attempting to claim `/admins/_primary` or access admin paths.
6. **PII cross-user read**: Authenticated User A calls `get /users/{userB}` or `list /users`.
7. **Cross-user visit enquiry theft**: User A creates a `VisitRequest` with `"userId": "<userB>"`.
8. **Blanket query on `/visitRequests` by non-admin**: Non-admin executes collection query without `where('userId', '==', auth.uid)`.
9. **Visit request privilege escalation**: User A creates `VisitRequest` with `status: "scheduled"` or updates `adminNote`.
10. **Terminal state bypass**: User A tries to reopen a `VisitRequest` already in `status: "completed"`.
11. **ID poisoning / resource exhaustion**: Creating `/properties/<1500-char-invalid-id>`, storing base64 blobs in `image`/`videoUrl`, or exceeding `galleryImages` (10) / `description` (1200) limits.
12. **Client-forged timestamps / unsafe URLs**: Updating `createdAt` or `updatedBy`, or injecting `javascript:` / non-HTTP URLs into `locationUrl` or `videoUrl`.
