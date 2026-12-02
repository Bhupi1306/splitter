import { router, Stack } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Clipboard,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ActivityListItem,
  Card,
  EmptyState,
  GroupFormModal,
  MemberFormModal,
  MemberListItem,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import { useTheme } from '@/constants/theme';
import { useAuth } from '@/firebase';
import { getGroupSummary, useGroupsStore } from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';
import { calculateGroupLedger, simplifyDebts } from '@/utils/balanceEngine';
import { formatCurrency } from '@/utils/formatCurrency';
import {
  buildInvitationShareMessage,
  checkInvitationStatus,
} from '@/utils/invitationUtils';

export default function GroupDetailsScreen({ groupId }) {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);

  const currentUid = useAuth();
  const group = useGroupsStore((s) =>
    s.groups.find((item) => item.id === groupId)
  );
  const updateGroup = useGroupsStore((s) => s.updateGroup);
  const deleteGroup = useGroupsStore((s) => s.deleteGroup);
  const addMember = useGroupsStore((s) => s.addMember);
  const updateMember = useGroupsStore((s) => s.updateMember);
  const removeMember = useGroupsStore((s) => s.removeMember);
  const deleteSettlement = useGroupsStore((s) => s.deleteSettlement);
  const getOrCreateInvitation = useGroupsStore((s) => s.getOrCreateInvitation);
  const revokeInvitation = useGroupsStore((s) => s.revokeInvitation);

  const [editGroupVisible, setEditGroupVisible] = useState(false);
  const [inviteModal, setInviteModal] = useState({
    visible: false,
    link: '',
    token: '',
    syncWarning: null,
    copied: false,
  });

  const handleCopyInviteLink = () => {
    if (inviteModal.link) {
      Clipboard.setString(inviteModal.link);
      setInviteModal((prev) => ({ ...prev, copied: true }));
      setTimeout(() => {
        setInviteModal((prev) => ({ ...prev, copied: false }));
      }, 2000);
    }
  };
  const [memberModalState, setMemberModalState] = useState({
    visible: false,
    member: null,
  });

  if (!group) {
    return (
      <ScreenContainer keyboardAware>
        <Stack.Screen options={{ title: 'Group' }} />
        <EmptyState
          iconText="?"
          title="Group not found"
          description="This group may have been deleted."
          actionLabel="Back to groups"
          onActionPress={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const settlements = group.settlements || [];
  const summary = getGroupSummary(group);
  const ledger = calculateGroupLedger(
    group.members,
    group.expenses,
    settlements
  );
  const suggestedPayments = simplifyDebts(ledger.memberBalances);

  const handleDeleteGroup = () => {
    Alert.alert(
      'Delete group',
      `Are you sure you want to delete "${group.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteGroup(group.id);
            router.back();
          },
        },
      ]
    );
  };

  const isCreator =
    !group.ownerUid ||
    group.ownerUid === 'local-user' ||
    (currentUid && group.ownerUid === currentUid);
  const activeInvitation = (group.invitationCodes || []).find(
    (code) => checkInvitationStatus(code).active
  );

  const handleShareInvitation = async () => {
    const res = await getOrCreateInvitation(group.id);
    if (!res.ok) {
      Alert.alert('Unable to create link', res.error || 'Please try again.');
      return;
    }

    setInviteModal({
      visible: true,
      link: res.link,
      token: res.invitation.token,
      syncWarning: res.syncWarning || null,
    });
  };

  const handleNativeShare = async () => {
    try {
      await Share.share({
        title: `Join ${group.name} on Splitter`,
        message: buildInvitationShareMessage(group.name, inviteModal.token),
      });
    } catch (error) {
      Alert.alert('Share failed', error?.message || 'Could not open share sheet.');
    }
  };

  const handleRevokeInvitation = () => {
    Alert.alert(
      'Revoke invitation link',
      'New users will no longer be able to join using this link. Existing members will keep access.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: async () => {
            const res = await revokeInvitation(group.id);
            if (!res.ok) {
              Alert.alert('Error', res.error || 'Could not revoke invitation.');
            } else {
              setInviteModal({
                visible: false,
                link: '',
                token: '',
                syncWarning: null,
              });
              Alert.alert(
                'Link revoked',
                'This invitation link is no longer active.'
              );
            }
          },
        },
      ]
    );
  };

  const handleRemoveMember = (member) => {
    Alert.alert(
      'Remove member',
      `Remove ${member.name} from "${group.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeMember(group.id, member.id),
        },
      ]
    );
  };

  const handleDeleteSettlement = (settlement) => {
    Alert.alert(
      'Delete settlement',
      `Delete payment of ${formatCurrency(settlement.amount, currencyCode)} from ${settlement.fromName} to ${settlement.toName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteSettlement(group.id, settlement.id),
        },
      ]
    );
  };

  return (
    <ScreenContainer scrollable keyboardAware>
      <Stack.Screen options={{ title: group.name }} />

      <Card>
        <View style={styles.summaryTopRow}>
          <View
            style={[
              styles.badgeBox,
              {
                backgroundColor: theme.isDark ? '#2D2654' : '#EEF0FF',
                borderRadius: theme.borderRadius.lg,
              },
            ]}
          >
            <Text
              style={{
                color: theme.colors.primary,
                fontSize: theme.typography.fontSize.md,
                fontWeight: theme.typography.fontWeight.bold,
              }}
            >
              {group.badge}
            </Text>
          </View>

          <View style={styles.titleCol}>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.xl,
                fontWeight: theme.typography.fontWeight.bold,
              }}
            >
              {group.name}
            </Text>
            {group.description ? (
              <Text
                style={{
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.fontSize.sm,
                  marginTop: 2,
                }}
              >
                {group.description}
              </Text>
            ) : null}
          </View>
        </View>

        <View
          style={[
            styles.divider,
            {
              backgroundColor: theme.colors.divider,
              marginVertical: theme.spacing.md,
            },
          ]}
        />

        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.xs,
              }}
            >
              Total expenses
            </Text>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.md,
                fontWeight: theme.typography.fontWeight.bold,
                marginTop: 2,
              }}
            >
              {formatCurrency(summary.totalExpenses, currencyCode)}
            </Text>
          </View>

          <View style={styles.statCol}>
            <Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.xs,
              }}
            >
              Outstanding
            </Text>
            <Text
              style={{
                color:
                  ledger.totalOutstanding > 0
                    ? theme.colors.primary
                    : theme.colors.semantic.income,
                fontSize: theme.typography.fontSize.md,
                fontWeight: theme.typography.fontWeight.bold,
                marginTop: 2,
              }}
            >
              {formatCurrency(ledger.totalOutstanding, currencyCode)}
            </Text>
          </View>

          <View style={styles.statCol}>
            <Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.xs,
              }}
            >
              Members
            </Text>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.md,
                fontWeight: theme.typography.fontWeight.bold,
                marginTop: 2,
              }}
            >
              {summary.memberCount}
            </Text>
          </View>
        </View>

        <View style={[styles.groupActionsRow, { marginTop: theme.spacing.md }]}>
          <Pressable
            onPress={() => setEditGroupVisible(true)}
            style={({ pressed }) => [
              styles.outlineButton,
              {
                borderColor: theme.colors.border,
                borderRadius: theme.borderRadius.md,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.semibold,
              }}
            >
              Edit group
            </Text>
          </Pressable>

          <Pressable
            onPress={handleDeleteGroup}
            style={({ pressed }) => [
              styles.outlineButton,
              {
                borderColor: theme.colors.border,
                borderRadius: theme.borderRadius.md,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={{
                color: theme.colors.error,
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.semibold,
              }}
            >
              Delete group
            </Text>
          </Pressable>
        </View>

        <View style={{ marginTop: theme.spacing.sm }}>
          <PrimaryButton
            label="Share Group Link"
            variant="secondary"
            onPress={handleShareInvitation}
          />
          {isCreator && activeInvitation ? (
            <Pressable
              onPress={handleRevokeInvitation}
              style={({ pressed }) => [
                styles.revokeLinkButton,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={{
                  color: theme.colors.error,
                  fontSize: theme.typography.fontSize.xs,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                Revoke active invitation link
              </Text>
            </Pressable>
          ) : null}
        </View>
      </Card>

      <View style={[styles.primaryActionsRow, { marginTop: theme.spacing.lg }]}>
        <PrimaryButton
          label="+ Add expense"
          onPress={() => router.push(`/expense/form?groupId=${group.id}`)}
          style={styles.flexOne}
        />
        <PrimaryButton
          label="Settle up"
          variant="secondary"
          onPress={() => router.push(`/settlement/new?groupId=${group.id}`)}
          style={styles.flexOne}
        />
      </View>

      <View style={{ marginTop: theme.spacing.xl }}>
        <SectionHeader title="Suggested payments" />
        {suggestedPayments.length === 0 ? (
          <Card>
            <Text
              style={{
                color: theme.colors.semantic.income,
                fontSize: theme.typography.fontSize.sm,
                fontWeight: theme.typography.fontWeight.semibold,
                textAlign: 'center',
              }}
            >
              All settled up! No payments needed.
            </Text>
          </Card>
        ) : (
          <View style={styles.listGap}>
            {suggestedPayments.map((payment) => (
              <Card
                key={`${payment.fromMemberId}-${payment.toMemberId}`}
                style={styles.suggestionRow}
              >
                <View style={styles.flexOne}>
                  <Text
                    style={{
                      color: theme.colors.text,
                      fontSize: theme.typography.fontSize.sm,
                      fontWeight: theme.typography.fontWeight.medium,
                    }}
                  >
                    <Text style={{ fontWeight: '700' }}>
                      {payment.fromName}
                    </Text>{' '}
                    pays{' '}
                    <Text style={{ fontWeight: '700' }}>{payment.toName}</Text>
                  </Text>
                  <Text
                    style={{
                      color: theme.colors.primary,
                      fontSize: theme.typography.fontSize.base,
                      fontWeight: theme.typography.fontWeight.bold,
                      marginTop: 2,
                    }}
                  >
                    {formatCurrency(payment.amount, currencyCode)}
                  </Text>
                </View>

                <Pressable
                  onPress={() =>
                    router.push(
                      `/settlement/new?groupId=${group.id}&fromMemberId=${payment.fromMemberId}&toMemberId=${payment.toMemberId}&amount=${payment.amount}`
                    )
                  }
                  style={({ pressed }) => [
                    styles.settleChip,
                    {
                      backgroundColor: theme.colors.primary,
                      borderRadius: theme.borderRadius.md,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: theme.typography.fontSize.xs,
                      fontWeight: theme.typography.fontWeight.semibold,
                    }}
                  >
                    Settle
                  </Text>
                </Pressable>
              </Card>
            ))}
          </View>
        )}
      </View>

      <View style={{ marginTop: theme.spacing.xl }}>
        <SectionHeader
          title={`Members (${group.members.length})`}
          actionLabel="+ Add member"
          onActionPress={() =>
            setMemberModalState({ visible: true, member: null })
          }
        />

        {group.members.length === 0 ? (
          <Card>
            <EmptyState
              iconText="+"
              title="No members yet"
              description="Add members to split expenses in this group."
              actionLabel="Add member"
              onActionPress={() =>
                setMemberModalState({ visible: true, member: null })
              }
            />
          </Card>
        ) : (
          <View style={styles.listGap}>
            {group.members.map((member) => (
              <MemberListItem
                key={member.id}
                member={member}
                currencyCode={currencyCode}
                onEdit={(selected) =>
                  setMemberModalState({ visible: true, member: selected })
                }
                onRemove={
                  member.isCurrentUser ? null : handleRemoveMember
                }
              />
            ))}
          </View>
        )}
      </View>

      <View style={{ marginTop: theme.spacing.xl }}>
        <SectionHeader title="Settlement history" />
        {settlements.length === 0 ? (
          <Card>
            <EmptyState
              iconText="⇄"
              title="No settlements recorded"
              description="Record a payment when members settle up."
            />
          </Card>
        ) : (
          <View style={styles.listGap}>
            {settlements.map((settlement) => (
              <Card key={settlement.id} style={styles.settlementRow}>
                <View style={styles.flexOne}>
                  <Text
                    style={{
                      color: theme.colors.text,
                      fontSize: theme.typography.fontSize.sm,
                      fontWeight: theme.typography.fontWeight.semibold,
                    }}
                  >
                    {settlement.fromName} → {settlement.toName}
                  </Text>
                  <Text
                    style={{
                      color: theme.colors.textSecondary,
                      fontSize: theme.typography.fontSize.xs,
                      marginTop: 2,
                    }}
                  >
                    {settlement.date}
                    {settlement.notes ? ` · ${settlement.notes}` : ''}
                  </Text>
                </View>

                <View style={styles.settlementRight}>
                  <Text
                    style={{
                      color: theme.colors.semantic.income,
                      fontSize: theme.typography.fontSize.sm,
                      fontWeight: theme.typography.fontWeight.bold,
                    }}
                  >
                    {formatCurrency(settlement.amount, currencyCode)}
                  </Text>
                  <Pressable
                    onPress={() => handleDeleteSettlement(settlement)}
                    hitSlop={16}
                    style={{ marginTop: 4 }}
                  >
                    <Text
                      style={{
                        color: theme.colors.error,
                        fontSize: theme.typography.fontSize.xs,
                        fontWeight: theme.typography.fontWeight.medium,
                      }}
                    >
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        )}
      </View>

      <View style={{ marginTop: theme.spacing.xl }}>
        <SectionHeader title="Expense history" />
        {group.expenses.length === 0 ? (
          <Card>
            <EmptyState
              iconText="☰"
              title="No expenses yet"
              description="Tap Add expense above when you are ready to record shared costs."
            />
          </Card>
        ) : (
          <View style={styles.listGap}>
            {group.expenses.map((expense) => (
              <ActivityListItem
                key={expense.id}
                item={expense}
                currencyCode={currencyCode}
                onPress={() =>
                  router.push(
                    `/expense/${expense.id}?groupId=${group.id}`
                  )
                }
              />
            ))}
          </View>
        )}
      </View>

      <GroupFormModal
        visible={editGroupVisible}
        initialName={group.name}
        initialDescription={group.description}
        onSubmit={(values) => updateGroup(group.id, values)}
        onClose={() => setEditGroupVisible(false)}
      />

      <MemberFormModal
        visible={memberModalState.visible}
        initialName={memberModalState.member?.name || ''}
        title={memberModalState.member ? 'Edit member' : 'Add member'}
        submitLabel={memberModalState.member ? 'Save' : 'Add member'}
        onSubmit={(name) =>
          memberModalState.member
            ? updateMember(group.id, memberModalState.member.id, name)
            : addMember(group.id, name)
        }
        onClose={() => setMemberModalState({ visible: false, member: null })}
      />

      <Modal
        visible={inviteModal.visible}
        animationType="fade"
        transparent
        onRequestClose={() =>
          setInviteModal({ visible: false, link: '', token: '', syncWarning: null })
        }
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.inviteDialog,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderRadius: theme.borderRadius.xl,
                padding: theme.spacing.xl,
              },
              theme.shadow.lg,
            ]}
          >
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.lg,
                fontWeight: theme.typography.fontWeight.bold,
              }}
            >
              Share Group Link
            </Text>
            <Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.sm,
                marginTop: theme.spacing.xs,
              }}
            >
              Anyone with this link can join "{group.name}". You can revoke it at any time.
            </Text>

            {inviteModal.syncWarning ? (
              <Text
                style={{
                  color: theme.colors.warning,
                  fontSize: theme.typography.fontSize.xs,
                  marginTop: theme.spacing.sm,
                }}
              >
                {inviteModal.syncWarning}
              </Text>
            ) : null}

            <Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.semibold,
                marginTop: theme.spacing.md,
              }}
            >
              Invite Link
            </Text>
            <View style={styles.copyFieldRow}>
              <TextInput
                value={inviteModal.link}
                editable={false}
                selectTextOnFocus
                selectionColor={theme.colors.primary}
                multiline
                numberOfLines={1}
                style={[
                  styles.copyField,
                  {
                    color: theme.colors.text,
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.border,
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              />
              <Pressable
                onPress={handleCopyInviteLink}
                style={styles.copyButton}
              >
                <Text style={styles.copyButtonText}>
                  {inviteModal.copied ? 'Copied!' : 'Copy'}
                </Text>
              </Pressable>
            </View>
            {inviteModal.copied && (
              <Text
                style={{
                  color: theme.colors.success,
                  fontSize: theme.typography.fontSize.xs,
                  marginTop: 4,
                }}
              >
                Link copied to clipboard
              </Text>
            )}

            <Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.semibold,
                marginTop: theme.spacing.sm,
              }}
            >
              Invite Token (fallback if link doesn't open)
            </Text>
            <TextInput
              value={inviteModal.token}
              editable={false}
              selectTextOnFocus
              style={[
                styles.copyField,
                {
                  color: theme.colors.text,
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.border,
                  borderRadius: theme.borderRadius.md,
                },
              ]}
            />

            <View style={[styles.inviteActionsRow, { marginTop: theme.spacing.lg }]}>
              <PrimaryButton
                label="Close"
                variant="secondary"
                onPress={() =>
                  setInviteModal({
                    visible: false,
                    link: '',
                    token: '',
                    syncWarning: null,
                  })
                }
                style={styles.flexOne}
              />
              <PrimaryButton
                label="Share via..."
                onPress={handleNativeShare}
                style={styles.flexOne}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeBox: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  titleCol: {
    flex: 1,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCol: {
    flex: 1,
  },
  groupActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  outlineButton: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareButton: {
    backgroundColor: '#3b82f6',
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  shareButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settleChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  settlementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settlementRight: {
    alignItems: 'flex-end',
  },
  pressed: {
    opacity: 0.75,
  },
  listGap: {
    gap: 10,
  },
  revokeLinkButton: {
    alignItems: 'center',
    paddingVertical: 8,
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  inviteDialog: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderWidth: 1,
  },
  copyFieldRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
    alignItems: 'center',
  },
  copyField: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  copyButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  inviteActionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
});
