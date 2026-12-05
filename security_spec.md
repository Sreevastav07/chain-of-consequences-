# TrustChain Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every user account document (`/users/{userId}`), private profile (`/users/{userId}/private/{docId}`), workspace (`/workspaces/{workspaceId}`), and subcollection document is owned strictly by `ownerId == request.auth.uid`, with `request.auth.token.email_verified == true`.
2. **Master Gate Sync**: Subcollections under `/workspaces/{workspaceId}` (`repositories`, `edges`, `commitments`, `eventLogs`, `webhookLogs`, `attestations`, `wallet`) verify ownership against the parent workspace via `get(/databases/$(database)/documents/workspaces/$(workspaceId)).data.ownerId == request.auth.uid` on single-document operations and `existsAfter`/`getAfter` when created in the same batch as the parent workspace, while `allow list` validates `resource.data.ownerId == request.auth.uid`.
3. **PII & Secret Isolation**: User email and display name live solely in `/users/{userId}/private/profile`, never in `/users/{userId}` or `/workspaces/{workspaceId}`. Escrow wallet private keys never leave browser memory or enter Firestore; `/workspaces/{workspaceId}/wallet/primary` stores only public EVM address, network metadata, and USD balance.
4. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` cannot change after document creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
5. **Strict Schema & Bounds**: All documents reject unknown ("shadow") fields via `hasAll` + `hasOnly`, validate string lengths and regex patterns matching `firebase-blueprint.json`, and enforce enum allowlists for `role`, `streamStatus`, `triggerEventName`, `actionHook`, `status`, `eventType`, `kind`, and `providerType`.
6. **Terminal State Locking**: A commitment whose `status` is `'EXECUTED'` or `'CANCELLED'` cannot transition to another status on update unless replaced via an explicit workspace reset/delete operation.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: Read `/workspaces/userA` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create `/workspaces/userA` with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User B (`uid = userB`) creates `/workspaces/userB` with `ownerId: "userA"` -> `PERMISSION_DENIED`.
4. **Cross-Tenant List Scraping**: User B queries `collection(db, "workspaces/userA/commitments")` -> `PERMISSION_DENIED`.
5. **PII Leak Attempt**: User B calls `getDoc` on `/users/userA/private/profile` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: User A creates a repository with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: User A attempts to write `/workspaces/userA/repositories/bad$id..with.1500chars` -> `PERMISSION_DENIED`.
8. **Type / Value Poisoning**: User A updates commitment `bountyAmountUsd` to `"not-a-dollar-string"` or `12345` -> `PERMISSION_DENIED`.
9. **Terminal State Bypass**: User A attempts to update a commitment from `status: "EXECUTED"` back to `"PENDING"` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User A updates workspace `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: User A creates a workspace with backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
12. **Orphaned Subcollection Write**: User A creates `/workspaces/nonexistent/repositories/repo1` without a matching parent workspace -> `PERMISSION_DENIED`.
