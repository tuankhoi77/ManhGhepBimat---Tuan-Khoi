/**
 * Phase 0 Security Test Specification for MathFlip Pro 6 Firestore Rules.
 * Verifies all 12 "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on user question',
    operation: 'get',
    path: '/users/alice/questions/q1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email creating profile',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: false },
    payload: {
      uid: 'alice',
      displayName: 'Alice',
      themeId: 'chalkboard',
      isMuted: false,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-tenant write by bob into alice subcollection',
    operation: 'create',
    path: '/users/alice/questions/q1',
    auth: { uid: 'bob', email_verified: true },
    payload: {
      ownerId: 'alice',
      topicId: 'so-nguyen',
      question: '(-3) + 5',
      answer: '2',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Mismatched ownerId inside own subcollection',
    operation: 'create',
    path: '/users/alice/questions/q2',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'bob',
      topicId: 'so-nguyen',
      question: '(-3) + 5',
      answer: '2',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection (isAdmin: true)',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      uid: 'alice',
      displayName: 'Alice',
      themeId: 'chalkboard',
      isMuted: false,
      isAdmin: true,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphaned question write without existing parent user doc',
    operation: 'create',
    path: '/users/orphanUser/questions/q1',
    auth: { uid: 'orphanUser', email_verified: true },
    payload: {
      ownerId: 'orphanUser',
      topicId: 'ucln-bcnn',
      question: 'ƯCLN(12, 18)',
      answer: '6',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Document ID poisoning with invalid characters',
    operation: 'create',
    path: '/users/alice/questions/invalid$id!bad',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'alice',
      topicId: 'tim-x',
      question: '2x = 10',
      answer: 'x = 5',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Oversized question string exceeding 240 chars',
    operation: 'create',
    path: '/users/alice/questions/q3',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'alice',
      topicId: 'phan-so',
      question: 'A'.repeat(500),
      answer: '1/2',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Invalid themeId enum value on profile update',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      themeId: 'malicious-theme',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Tampering with immutable createdAt field during update',
    operation: 'update',
    path: '/users/alice/questions/q1',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      question: 'Updated question',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-forged timestamp on personal record create',
    operation: 'create',
    path: '/users/alice/records/all_20',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'alice',
      scopeId: 'all',
      boardSize: 20,
      bestTimeSeconds: 45,
      bestMoves: 12,
      createdAt: '2022-01-01T00:00:00Z',
      updatedAt: '2022-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket collection list on /users',
    operation: 'list',
    path: '/users',
    auth: { uid: 'bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
