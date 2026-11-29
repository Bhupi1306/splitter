import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/constants/theme';
import { formatCurrency } from '@/utils/formatCurrency';

/**
 * Reusable row item for displaying a group with member count and net balance.
 */
export function GroupListItem({ group, currencyCode, onPress, style }) {
  const theme = useTheme();
  const memberLabel =
    group.memberCount === 1 ? '1 member' : `${group.memberCount} members`;

  const balanceColor =
    group.balance === 0
      ? theme.colors.textSecondary
      : group.balance > 0
        ? theme.colors.semantic.income
        : theme.colors.semantic.expense;

  const balancePrefix = group.balance > 0 ? '+' : '';
  const balanceStatus =
    group.balance === 0
      ? 'Settled'
      : group.balance > 0
        ? 'owed to you'
        : 'you owe';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
          borderRadius: theme.borderRadius.lg,
          padding: theme.spacing.md,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      <View
        style={[
          styles.avatar,
          {
            backgroundColor: theme.isDark ? '#2D2654' : '#EEF0FF',
            borderRadius: theme.borderRadius.md,
          },
        ]}
      >
        <Text
          style={{
            color: theme.colors.primary,
            fontSize: theme.typography.fontSize.sm,
            fontWeight: theme.typography.fontWeight.bold,
          }}
        >
          {group.badge || group.name.slice(0, 2).toUpperCase()}
        </Text>
      </View>

      <View style={styles.info}>
        <Text
          numberOfLines={1}
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.base,
            fontWeight: theme.typography.fontWeight.semibold,
          }}
        >
          {group.name}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.xs,
            marginTop: 2,
          }}
        >
          {memberLabel}
          {group.lastActivity ? ` · ${group.lastActivity}` : ''}
        </Text>
      </View>

      <View style={styles.balanceCol}>
        <Text
          style={{
            color: balanceColor,
            fontSize: theme.typography.fontSize.sm,
            fontWeight: theme.typography.fontWeight.semibold,
          }}
        >
          {group.balance === 0
            ? 'Settled'
            : `${balancePrefix}${formatCurrency(group.balance, currencyCode)}`}
        </Text>
        {group.balance !== 0 ? (
          <Text
            style={{
              color: theme.colors.textDisabled,
              fontSize: theme.typography.fontSize.xs,
              marginTop: 1,
            }}
          >
            {balanceStatus}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  balanceCol: {
    alignItems: 'flex-end',
  },
  pressed: {
    opacity: 0.78,
  },
});

export default GroupListItem;
