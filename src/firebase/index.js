import { useEffect, useState } from 'react';
// Use compat imports which work via moduleNameMapper in Metro config
import { getApp, getApps, initializeApp } from 'firebase/compat/app';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
} from 'firebase/compat/auth';
import { getFirestore } from 'firebase/compat/firestore';
import firebaseConfig from '@/firebaseConfig';

let firebaseApp = null;
let firebaseAuth = null;
let firestoreDb = null;

try {
  firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);
  firestoreDb = getFirestore(firebaseApp);
} catch (e) {
  console.warn('[firebase] Init failed, continuing with local SQLite:', e?.message);
}

/**
 * Returns the Firestore instance if Firebase is initialized, or null.
 */
export function getFirestoreDb() {
  return firestoreDb;
}

/**
 * Returns the current Firebase Auth UID if signed in, or null.
 */
export function getCurrentUid() {
  try {
    return firebaseAuth?.currentUser?.uid || null;
  } catch {
    return null;
  }
}

/**
 * Ensures the user has an active anonymous Firebase session.
 * Returns the UID or null if offline / auth unavailable.
 * @returns {Promise<string|null>}
 */
export async function ensureAnonymousAuth() {
  if (!firebaseAuth) return null;
  try {
    if (firebaseAuth.currentUser?.uid) {
      return firebaseAuth.currentUser.uid;
    }
    const credential = await signInAnonymously(firebaseAuth);
    return credential?.user?.uid || null;
  } catch (error) {
    console.warn('[firebase] Anonymous auth unavailable:', error?.message);
    return null;
  }
}

/**
 * Hook to observe the current user's Firebase UID via anonymous auth.
 * @returns {string|null}
 */
export function useAuth() {
  const [uid, setUid] = useState(() => getCurrentUid());

  useEffect(() => {
    if (!firebaseAuth) return undefined;
    let mounted = true;

    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      if (mounted) {
        setUid(user?.uid || null);
      }
    });

    if (!firebaseAuth.currentUser) {
      ensureAnonymousAuth().then((signedInUid) => {
        if (mounted && signedInUid) {
          setUid(signedInUid);
        }
      });
    }

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return uid;
}
