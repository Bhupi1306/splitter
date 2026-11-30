import {
  joinGroupViaFirestore,
  revokeInvitationInFirestore,
  syncGroupAndInvitationToFirestore,
} from '@/firebase/invitationService';
import { useGroupsStore } from '@/services/groupsStore';
import {
  buildInvitationShareMessage,
  checkInvitationStatus,
  extractTokenFromInput,
  generateInvitationLink,
  generateInvitationToken,
  isValidTokenFormat,
} from '@/utils/invitationUtils';

/**
 * Lightweight in-memory Firestore mock supporting doc(), collection(), get(), set(), update(), batch().
 */
function createMockFirestore(initialData = {}) {
  const store = {
    groups: new Map(Object.entries(initialData.groups || {})),
    invitations: new Map(Object.entries(initialData.invitations || {})),
    members: new Map(), // key: `${groupId}/${uid}` -> data
  };

  function makeDocRef(collectionName, docId, parentGroupId = null) {
    return {
      _collection: collectionName,
      _id: docId,
      _parentGroupId: parentGroupId,
      collection(subName) {
        if (collectionName === 'groups' && subName === 'members') {
          return {
            doc(memberUid) {
              return makeDocRef('members', memberUid, docId);
            },
            async get() {
              const docs = [];
              for (const [key, val] of store.members.entries()) {
                if (key.startsWith(`${docId}/`)) {
                  const uid = key.split('/')[1];
                  docs.push({ id: uid, exists: true, data: () => ({ ...val }) });
                }
              }
              return {
                forEach(cb) {
                  docs.forEach(cb);
                },
              };
            },
          };
        }
        throw new Error(`Unsupported subcollection ${subName}`);
      },
      async get() {
        if (collectionName === 'invitations') {
          const data = store.invitations.get(docId);
          return { exists: Boolean(data), data: () => (data ? { ...data } : undefined) };
        }
        if (collectionName === 'groups') {
          const data = store.groups.get(docId);
          return { exists: Boolean(data), data: () => (data ? { ...data } : undefined) };
        }
        if (collectionName === 'members') {
          const data = store.members.get(`${parentGroupId}/${docId}`);
          return { exists: Boolean(data), data: () => (data ? { ...data } : undefined) };
        }
        return { exists: false, data: () => undefined };
      },
      async set(data) {
        if (collectionName === 'invitations') store.invitations.set(docId, { ...data });
        if (collectionName === 'groups') store.groups.set(docId, { ...data });
        if (collectionName === 'members') store.members.set(`${parentGroupId}/${docId}`, { ...data });
      },
      async update(patch) {
        if (collectionName === 'invitations') {
          const existing = store.invitations.get(docId);
          if (!existing) throw new Error('Not found');
          store.invitations.set(docId, { ...existing, ...patch });
        }
      },
    };
  }

  return {
    _store: store,
    collection(name) {
      return {
        doc(id) {
          return makeDocRef(name, id);
        },
      };
    },
    batch() {
      const ops = [];
      return {
        set(ref, data) {
          ops.push(() => ref.set(data));
        },
        async commit() {
          for (const op of ops) {
            await op();
          }
        },
      };
    },
  };
}

describe('invitationUtils', () => {
  test('generates cryptographically strong unique URL-safe tokens', () => {
    const t1 = generateInvitationToken();
    const t2 = generateInvitationToken();
    expect(isValidTokenFormat(t1)).toBe(true);
    expect(isValidTokenFormat(t2)).toBe(true);
    expect(t1).not.toBe(t2);
  });

  test('extracts tokens from deep links, query params, and rejects malformed inputs', () => {
    const token = generateInvitationToken();
    expect(extractTokenFromInput({ token })).toBe(token);
    expect(extractTokenFromInput(`splitter://group/join?token=${token}`)).toBe(token);
    expect(extractTokenFromInput(token)).toBe(token);
    expect(extractTokenFromInput('short')).toBeNull();
    expect(extractTokenFromInput({ token: 'bad token!' })).toBeNull();
    expect(extractTokenFromInput('')).toBeNull();
  });

  test('builds shareable deep link and message with fallback', () => {
    const token = generateInvitationToken();
    const link = generateInvitationLink(token);
    expect(link).toContain('group/join');
    expect(link).toContain(token);

    const msg = buildInvitationShareMessage('Goa Trip', token);
    expect(msg).toContain('Goa Trip');
    expect(msg).toContain(token);
  });

  test('checkInvitationStatus handles active, revoked, and expired invitations', () => {
    expect(checkInvitationStatus(null).active).toBe(false);
    expect(checkInvitationStatus({ isRevoked: true }).active).toBe(false);
    expect(
      checkInvitationStatus({ isRevoked: false, expiresAt: 1000 }, 2000).active
    ).toBe(false);
    expect(checkInvitationStatus({ isRevoked: false }).active).toBe(true);
  });
});

describe('Group invitation sharing, joining, and revocation flow', () => {
  beforeEach(() => {
    useGroupsStore.getState().resetGroups();
  });

  test('creates group, generates reusable link, allows 2nd & 3rd user to join, and blocks after creator revocation', async () => {
    const mockFirestore = createMockFirestore();

    // 1. User 1 creates group
    const createRes = useGroupsStore.getState().createGroup({
      name: 'Ladakh Bike Trip',
      description: 'Fuel and stays',
    });
    expect(createRes.ok).toBe(true);
    const group = createRes.group;
    expect(group.invitationCodes).toHaveLength(1);
    const token = group.invitationCodes[0].token;

    // Sync group & invitation to Firestore as creator uid-1
    const syncRes = await syncGroupAndInvitationToFirestore({
      group,
      invitation: group.invitationCodes[0],
      firestoreOverride: mockFirestore,
      uidOverride: 'uid-1',
    });
    expect(syncRes.ok).toBe(true);

    // 2. Second user (uid-2) joins using the same link
    const join2 = await joinGroupViaFirestore({
      token,
      displayName: 'Aarav',
      firestoreOverride: mockFirestore,
      uidOverride: 'uid-2',
    });
    expect(join2.ok).toBe(true);
    expect(join2.group.members.some((m) => m.uid === 'uid-2')).toBe(true);

    // Duplicate join by uid-2 should not duplicate membership
    const join2Again = await joinGroupViaFirestore({
      token,
      displayName: 'Aarav',
      firestoreOverride: mockFirestore,
      uidOverride: 'uid-2',
    });
    expect(join2Again.ok).toBe(true);
    expect(join2Again.alreadyMember).toBe(true);
    expect(
      join2Again.group.members.filter((m) => m.uid === 'uid-2')
    ).toHaveLength(1);

    // 3. Third user (uid-3) joins using the SAME reusable link
    const join3 = await joinGroupViaFirestore({
      token,
      displayName: 'Maya',
      firestoreOverride: mockFirestore,
      uidOverride: 'uid-3',
    });
    expect(join3.ok).toBe(true);
    expect(join3.group.members.map((m) => m.uid)).toEqual(
      expect.arrayContaining(['uid-1', 'uid-2', 'uid-3'])
    );

    // 4. Non-creator (uid-2) cannot revoke the link in store
    useGroupsStore.setState((s) => ({
      groups: s.groups.map((g) =>
        g.id === group.id ? { ...g, ownerUid: 'uid-1' } : g
      ),
    }));
    const nonCreatorRevoke = await useGroupsStore
      .getState()
      .revokeInvitation(group.id, token, {
        firestoreOverride: mockFirestore,
        uidOverride: 'uid-2',
      });
    expect(nonCreatorRevoke.ok).toBe(false);

    // 5. Creator (uid-1) revokes the link
    const creatorRevoke = await useGroupsStore
      .getState()
      .revokeInvitation(group.id, token, {
        firestoreOverride: mockFirestore,
        uidOverride: 'uid-1',
      });
    expect(creatorRevoke.ok).toBe(true);

    // 6. Fourth user (uid-4) is blocked from joining via revoked link
    const join4 = await joinGroupViaFirestore({
      token,
      displayName: 'Rohan',
      firestoreOverride: mockFirestore,
      uidOverride: 'uid-4',
    });
    expect(join4.ok).toBe(false);
    expect(join4.error.toLowerCase()).toContain('revoked');

    // 7. Existing members (uid-2, uid-3) still retain membership in Firestore
    const existingMemberSnap = await mockFirestore
      .collection('groups')
      .doc(group.id)
      .collection('members')
      .doc('uid-2')
      .get();
    expect(existingMemberSnap.exists).toBe(true);
  });

  test('handles network failures gracefully during group sync and joining', async () => {
    const failingFirestore = {
      collection() {
        return {
          doc() {
            return {
              async get() {
                throw new Error('Network request failed');
              },
              async set() {
                throw new Error('Network request failed');
              },
              collection() {
                return this;
              },
            };
          },
        };
      },
      batch() {
        return {
          set() {},
          async commit() {
            throw new Error('Network request failed');
          },
        };
      },
    };

    const createRes = useGroupsStore.getState().createGroup({
      name: 'Offline Group',
    });
    expect(createRes.ok).toBe(true);

    const syncRes = await syncGroupAndInvitationToFirestore({
      group: createRes.group,
      invitation: createRes.group.invitationCodes[0],
      firestoreOverride: failingFirestore,
      uidOverride: 'uid-1',
    });
    expect(syncRes.ok).toBe(false);

    const joinRes = await useGroupsStore
      .getState()
      .joinGroup(createRes.group.invitationCodes[0].token, 'Tester', {
        firestoreOverride: failingFirestore,
        uidOverride: 'uid-2',
      });
    expect(joinRes.ok).toBe(false);
    expect(joinRes.error).toContain('Network request failed');
  });

  test('revokeInvitationInFirestore updates isRevoked flag', async () => {
    const token = generateInvitationToken();
    const mockFirestore = createMockFirestore({
      invitations: {
        [token]: { token, groupId: 'grp-x', createdBy: 'uid-1', isRevoked: false },
      },
    });

    const res = await revokeInvitationInFirestore({
      token,
      firestoreOverride: mockFirestore,
      uidOverride: 'uid-1',
    });
    expect(res.ok).toBe(true);
    expect(mockFirestore._store.invitations.get(token).isRevoked).toBe(true);
  });
});
