/**
 * Security rules verification suite for bg Front Desk (Dirty Dozen payloads).
 * Run with @firebase/rules-unit-testing against Firestore emulator.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: '1. Unauthenticated access to workspace',
    auth: null,
    path: 'users/user_1/visitors/vis_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified email admin spoof',
    auth: { uid: 'attacker', email: 'AEbangsi@gmail.com', email_verified: false },
    path: 'users/user_1/visitors/vis_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Cross-tenant list query scraping',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_2/visitors',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Ownership spoofing on create',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_1/visitors/vis_bad',
    operation: 'create',
    payload: { ownerId: 'user_2', badgeCode: 'BG-100', fullName: 'Spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Shadow ghost field injection (isAdmin)',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_1/tasks/tsk_bad',
    operation: 'create',
    payload: { ownerId: 'user_1', title: 'Test', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Document ID poisoning (>128 chars)',
    auth: { uid: 'user_1', email_verified: true },
    path: `users/user_1/visitors/${'a'.repeat(200)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Client-forged createdAt timestamp',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_1/deliveries/del_bad',
    operation: 'create',
    payload: { ownerId: 'user_1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Immutable ownerId mutation on update',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_1/visitors/vis_1',
    operation: 'update',
    payload: { ownerId: 'user_2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Terminal state bypass (reopen Checked Out visitor)',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_1/visitors/vis_closed',
    operation: 'update',
    payload: { status: 'Checked In' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Value poisoning (>500 char notes)',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_1/visitors/vis_1',
    operation: 'update',
    payload: { notes: 'x'.repeat(2000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Unbounded array injection (>12 amenities)',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_1/rooms/rm_bad',
    operation: 'create',
    payload: { amenities: Array.from({ length: 20 }, (_, i) => `item_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Cross-user PII private profile read',
    auth: { uid: 'user_1', email_verified: true },
    path: 'users/user_2/private/profile',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
];
