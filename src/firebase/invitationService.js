import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ensureAnonymousAuth, getFirestoreDb } from '@/firebase';
import {
  checkInvitationStatus,
  isValidTokenFormat,
} from '@/utils/invitationUtils';

function createFirestoreAdapter(firestoreOverride) {
  if (firestoreOverride) {
    return firestoreOverride;
  }
  const db = getFirestoreDb();
  if (!db) return null;

  return {
    collection(name) {
      return {
        doc(id) {
          const ref = doc(db, name, id);
          return {
            _ref: ref,
            collection(subName) {
              return {
                doc(subId) {
                  const subRef = doc(db, name, id, subName, subId);
                  return {
                    _ref: subRef,
                    get: async () => {
                      const snap = await getDoc(subRef);
                      return { exists: snap.exists(), data: () => snap.data() };
                    },
                    set: (data) => setDoc(subRef, data),
                  };
                },
                get: async () => {
                  const snap = await getDocs(collection(db, name, id, subName));
                  return {
                    forEach(cb) {
                      snap.forEach((d) =>
                        cb({ id: d.id, exists: true, data: () => d.data() })
                      );
                    },
                  };
                },
              };
            },
            get: async () => {
              const snap = await getDoc(ref);
              return { exists: snap.exists(), data: () => snap.data() };
            },
            set: (data) => setDoc(ref, data),
            update: (patch) => updateDoc(ref, patch),
          };
        },
      };
    },
    batch() {
      const b = writeBatch(db);
      return {
        set(refWrapper, data) {
          b.set(refWrapper._ref, data);
        },
        commit: () => b.commit(),
      };
    },
  };
}

/**
 * Syncs a newly created group, its owner membership, and its invitation token to Firestore.
 * Fails gracefully when offline so local SQLite/Zustand group creation still succeeds.
 */
export async function syncGroupAndInvitationToFirestore({
  group,
  invitation,
  firestoreOverride = null,
  uidOverride = null,
}) {
  try {
    const db = createFirestoreAdapter(firestoreOverride);
    const uid = uidOverride || (await ensureAnonymousAuth());
    if (!db || !uid) {
      return {
        ok: false,
        error: 'Offline: group saved locally, invite sync pending.',
      };
    }

    const now = Date.now();
    const batch = db.batch();

    const groupRef = db.collection('groups').doc(group.id);
    batch.set(groupRef, {
      id: group.id,
      name: group.name,
      description: group.description || '',
      ownerUid: uid,
      createdAt: now,
      updatedAt: now,
    });

    const ownerMember =
      group.members.find((m) => m.isCurrentUser) || group.members[0];
    const memberRef = groupRef.collection('members').doc(uid);
    batch.set(memberRef, {
      uid,
      memberId: ownerMember ? ownerMember.id : uid,
      name: ownerMember ? ownerMember.name : 'You',
      role: 'owner',
      joinedAt: now,
    });

    if (invitation) {
      const inviteRef = db.collection('invitations').doc(invitation.token);
      batch.set(inviteRef, {
        token: invitation.token,
        groupId: group.id,
        groupName: group.name,
        groupDescription: group.description || '',
        createdBy: uid,
        isRevoked: false,
        createdAt: invitation.createdAt || now,
      });
    }

    await batch.commit();
    return { ok: true, uid };
  } catch (error) {
    console.warn('[invitationService] Firestore group sync failed:', error?.message);
    return {
      ok: false,
      error: error?.message || 'Failed to sync group to Firestore.',
    };
  }
}

/**
 * Syncs a newly generated invitation token for an existing group to Firestore.
 */
export async function syncInvitationToFirestore({
  group,
  invitation,
  firestoreOverride = null,
  uidOverride = null,
}) {
  return syncGroupAndInvitationToFirestore({
    group,
    invitation,
    firestoreOverride,
    uidOverride,
  });
}

/**
 * Validates an invitation token in Firestore and joins the group as the current Firebase user.
 * Reusable across multiple users until revoked by the creator.
 */
export async function joinGroupViaFirestore({
  token,
  displayName = 'Member',
  firestoreOverride = null,
  uidOverride = null,
}) {
  if (!isValidTokenFormat(token)) {
    return { ok: false, error: 'Invalid or malformed invitation link.' };
  }

  try {
    const db = createFirestoreAdapter(firestoreOverride);
    const uid = uidOverride || (await ensureAnonymousAuth());

    if (!db || !uid) {
      return {
        ok: false,
        error: 'Unable to connect. Check your internet connection and try again.',
      };
    }

    const inviteSnap = await db.collection('invitations').doc(token).get();
    if (!inviteSnap.exists) {
      return { ok: false, error: 'Invitation link not found or invalid.' };
    }

    const inviteData = inviteSnap.data();
    const status = checkInvitationStatus(inviteData);
    if (!status.active) {
      return { ok: false, error: status.reason };
    }

    const groupId = inviteData.groupId;
    const groupRef = db.collection('groups').doc(groupId);
    const memberRef = groupRef.collection('members').doc(uid);

    const existingMemberSnap = await memberRef.get();
    const cleanName = String(displayName || '').trim() || 'Member';

    if (!existingMemberSnap.exists) {
      await memberRef.set({
        uid,
        memberId: uid,
        name: cleanName,
        role: 'member',
        inviteToken: token,
        joinedAt: Date.now(),
      });
    }

    const [groupSnap, membersSnap] = await Promise.all([
      groupRef.get(),
      groupRef.collection('members').get(),
    ]);

    const groupData = groupSnap.exists
      ? groupSnap.data()
      : {
          id: groupId,
          name: inviteData.groupName || 'Shared Group',
          description: inviteData.groupDescription || '',
          ownerUid: inviteData.createdBy,
        };

    const members = [];
    membersSnap.forEach((docSnap) => {
      const m = docSnap.data();
      members.push({
        id: m.memberId || m.uid || docSnap.id,
        uid: m.uid || docSnap.id,
        name: m.name || 'Member',
        balance: 0,
        isCurrentUser: (m.uid || docSnap.id) === uid,
      });
    });

    if (!members.some((m) => m.uid === uid)) {
      members.push({
        id: uid,
        uid,
        name: cleanName,
        balance: 0,
        isCurrentUser: true,
      });
    }

    return {
      ok: true,
      alreadyMember: existingMemberSnap.exists,
      group: {
        id: groupId,
        name: groupData.name || inviteData.groupName || 'Shared Group',
        description: groupData.description || '',
        ownerUid: groupData.ownerUid || inviteData.createdBy,
        members,
        expenses: [],
        settlements: [],
        invitationCodes: [],
      },
    };
  } catch (error) {
    console.warn('[invitationService] Join failed:', error?.message);
    return {
      ok: false,
      error: error?.message || 'Failed to join group. Please try again.',
    };
  }
}

/**
 * Revokes an invitation token in Firestore (creator-only).
 */
export async function revokeInvitationInFirestore({
  token,
  firestoreOverride = null,
  uidOverride = null,
}) {
  try {
    const db = createFirestoreAdapter(firestoreOverride);
    const uid = uidOverride || (await ensureAnonymousAuth());
    if (!db || !uid) {
      return {
        ok: false,
        error: 'Offline: could not reach server to revoke link.',
      };
    }

    await db.collection('invitations').doc(token).update({
      isRevoked: true,
      revokedAt: Date.now(),
    });

    return { ok: true };
  } catch (error) {
    console.warn('[invitationService] Revoke failed:', error?.message);
    return {
      ok: false,
      error: error?.message || 'Failed to revoke invitation link.',
    };
  }
}
