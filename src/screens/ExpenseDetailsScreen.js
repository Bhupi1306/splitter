import { router, Stack } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';
import {
  Card,
  EmptyState,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import { useTheme } from '@/constants/theme';
import { useGroupsStore } from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';
import { formatCurrency } from '@/utils/formatCurrency';

const SPLIT_LABELS = {
  equal: 'Split equally',
  exact: 'Exact amounts',
  percentage: 'By percentage',
};

export default function ExpenseDetailsScreen({ groupId, expenseId }) {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);

  const group = useGroupsStore((s) => s.groups.find((g) => g.id === groupId));
  const deleteExpense = useGroupsStore((s) => s.deleteExpense);

  const expense = group?.expenses.find((e) => e.id === expenseId);

  if (!group || !expense) {
    return (
      <ScreenContainer>
        <Stack.Screen options={{ title: 'Expense' }} />
        <EmptyState
          iconText="?"
          title="Expense not found"
          description="This expense may have been deleted."
          actionLabel="Go back"
          onActionPress={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const handleDelete = () => {
    Alert.alert(
      'Delete expense',
      `Are you sure you want to delete "${expense.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteExpense(group.id, expense.id);
            router.back();
          },
        },
      ]
    );
  };

  return (
    <ScreenContainer scrollable>
      <Stack.Screen options={{ title: 'Expense Details' }} />

      <Card>
        <Text
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.xs,
            fontWeight: theme.typography.fontWeight.semibold,
          }}
        >
          {group.name} · {expense.dateLabel}
        </Text>

        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xl,
            fontWeight: theme.typography.fontWeight.bold,
            marginTop: theme.spacing.xs,
          }}
        >
          {expense.title}
        </Text>

        <Text
          style={{
            color: theme.colors.primary,
            fontSize: theme.typography.fontSize['2xl'],
            fontWeight: theme.typography.fontWeight.bold,
            marginTop: theme.spacing.sm,
          }}
        >
          {formatCurrency(expense.amount, currencyCode)}
        </Text>

        {expense.description ? (
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
              marginTop: theme.spacing.sm,
            }}
          >
            {expense.description}
          </Text>
        ) : null}

        <View
          style={[
            styles.divider,
            {
              backgroundColor: theme.colors.divider,
              marginVertical: theme.spacing.md,
            },
          ]}
        />

        <View style={styles.metaRow}>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            Paid by
          </Text>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            {expense.paidBy}
          </Text>
        </View>

        <View style={[styles.metaRow, { marginTop: theme.spacing.xs }]}>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            Split method
          </Text>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            {SPLIT_LABELS[expense.splitType] || expense.splitType}
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: theme.spacing.xl }}>
        <SectionHeader title="Split breakdown" />
        <Card padded={false}>
          {(expense.splits || []).map((split, index) => {
            const member = group.members.find((m) => m.id === split.memberId);
            const isLast = index === expense.splits.length - 1;
            return (
              <View
                key={split.memberId}
                style={[
                  styles.splitRow,
                  {
                    padding: theme.spacing.md,
                    borderBottomColor: theme.colors.divider,
                    borderBottomWidth: isLast ? 0 : 1,
                  },
                ]}
              >
                <View>
                  <Text
                    style={{
                      color: theme.colors.text,
                      fontSize: theme.typography.fontSize.base,
                      fontWeight: theme.typography.fontWeight.medium,
                    }}
                  >
                    {member ? member.name : 'Removed member'}
                  </Text>
                  {split.bps !== undefined ? (
                    <Text
                      style={{
                        color: theme.colors.textSecondary,
                        fontSize: theme.typography.fontSize.xs,
                      }}
                    >
                      {(split.bps / 100).toFixed(2)}%
                    </Text>
                  ) : null}
                </View>

                <Text
                  style={{
                    color: theme.colors.text,
                    fontSize: theme.typography.fontSize.base,
                    fontWeight: theme.typography.fontWeight.semibold,
                  }}
                >
                  {formatCurrency(split.amount, currencyCode)}
                </Text>
              </View>
            );
          })}
        </Card>
      </View>

      <View style={[styles.actions, { marginTop: theme.spacing.xl }]}>
        <PrimaryButton
          label="Edit expense"
          variant="secondary"
          onPress={() =>
            router.push(
              `/expense/form?groupId=${group.id}&expenseId=${expense.id}`
            )
          }
          style={styles.actionButton}
        />
        <PrimaryButton
          label="Delete"
          onPress={handleDelete}
          style={[
            styles.actionButton,
            {
              backgroundColor: theme.colors.error,
              borderColor: theme.colors.error,
            },
          ]}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
    width: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
});
