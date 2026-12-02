/**
 * Offline stub — all functions return null / no-op.
 * Used when app runs in offline-only mode (no Firebase backend).
 */

/**
 * Returns null — no Firestore database available.
 */
export function getFirestoreDb() {
  return null;
}

/**
 * Returns null — no authenticated user in offline mode.
 */
export function useAuth() {
  return null;
}

/**
 * Returns null — no UID in offline mode.
 */
export function getCurrentUid() {
  return null;
}

/**
 * No-op — anonymous auth not needed offline.
 */
export function ensureAnonymousAuth() {
  return Promise.resolve();
}

/**
 * No-op — no Firestore to sync to.
 */
export async function persistGroupToFirestore() {
  return Promise.resolve();
}

/**
 * No-op — no Firestore to sync to.
 */
export async function persistInvitationToFirestore() {
  return Promise.resolve();
}