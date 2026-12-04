# Security Specification — bg Front Desk

## 1. Data Invariants
1. Every document in `/users/{userId}` and its subcollections (`visitors`, `deliveries`, `tasks`, `notifications`, `rooms`, `bookings`, `staff`, `shiftNotes`, `private`) is strictly owned by `userId` (`ownerId == request.auth.uid`), with verified email (`request.auth.token.email_verified == true`).
2. Subcollection writes require the parent `/users/{userId}` workspace document to exist (`exists(...)`), enforcing the Master Gate invariant.
3. No unauthenticated or cross-user reads/lists are permitted; every `allow list` rule evaluates `resource.data.ownerId == request.auth.uid` without `get()`/`exists()`.
4. `ownerId` and `createdAt` are immutable after creation; `createdAt` must equal `request.time` on create and `updatedAt` must equal `request.time` on create and update.
5. All string fields enforce `.size()` bounds and IDs match `^[a-zA-Z0-9_-]+$`.
6. Once a visitor reaches `status == 'Checked Out'`, a delivery reaches `status == 'Collected'`, or a booking reaches `status == 'Completed'` / `'Cancelled'`, terminal state locking prevents reopening via normal updates (admin override excepted).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Read `/users/u1/visitors/v1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Write `/users/u1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant List Scraping**: List `/users/u2/visitors` authenticated as `u1` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Ownership Spoof**: Create `/users/u1/visitors/v1` with `ownerId: "u2"` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: Create `/users/u1/tasks/t1` with extra `isAdmin: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning (1.5KB ID)**: Create `/users/u1/visitors/<1500-char-id>` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery on Create**: Create `/users/u1/deliveries/d1` with client-supplied past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: Update `/users/u1/visitors/v1` changing `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. **Terminal State Bypass**: Update a `Checked Out` visitor back to `Checked In` -> `PERMISSION_DENIED`.
10. **Value Poisoning (1MB string)**: Update visitor `notes` with a 500KB string -> `PERMISSION_DENIED`.
11. **Unbounded Array Injection**: Create room with `amenities` array containing 25 elements -> `PERMISSION_DENIED`.
12. **PII Leak on Private Profile**: Read `/users/u2/private/profile` as `u1` -> `PERMISSION_DENIED`.
