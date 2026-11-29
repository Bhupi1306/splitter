import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { getGroupSummary, useGroupsStore } from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';
import { formatCurrency } from '@/utils/formatCurrency';

export default function GroupDetailsScreen({ groupId }) {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);

  const group = useGroupsStore((s) =>
    s.groups.find((item) => item.id === groupId)
  );
  const updateGroup = useGroupsStore((s) => s.updateGroup);
  const deleteGroup = useGroupsStore((s) => s.deleteGroup);
  const addMember = useGroupsStore((s) => s.addMember);
  const updateMember = useGroupsStore((s) => s.updateMember);
  const removeMember = useGroupsStore((s) => s.removeMember);

  const [editGroupVisible, setEditGroupVisible] = useState(false);
  const [memberModalState, setMemberModalState] = useState({
    visible: false,
    member: null,
  });

  if (!group) {
    return (
      <ScreenContainer>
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

  const summary = getGroupSummary(group);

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

  return (
    <ScreenContainer scrollable>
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
              Total group expenses
            </Text>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.lg,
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
              Members
            </Text>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.lg,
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
      </Card>

      <PrimaryButton
        label="+ Add expense"
        onPress={() => router.push(`/expense/form?groupId=${group.id}`)}
        style={{ marginTop: theme.spacing.lg }}
      />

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
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
    gap: 16,
  },
  statCol: {
    flex: 1,
  },
  groupActionsRow: {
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
  pressed: {
    opacity: 0.75,
  },
  listGap: {
    gap: 10,
  },
});
