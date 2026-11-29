import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/constants/theme';
import { formatCurrency } from '@/utils/formatCurrency';

/**
 * Reusable row item for displaying an expense or settlement activity entry.
 */
export function ActivityListItem({ item, currencyCode, onPress, style }) {
  const theme = useTheme();
  const isSettlement = item.type === 'settlement';

  const amountColor = isSettlement
    ? theme.colors.textSecondary
    : item.direction === 'owed'
      ? theme.colors.semantic.income
      : theme.colors.semantic.expense;

  const badgeBg = isSettlement
    ? theme.isDark
      ? '#1E293B'
      : '#F1F5F9'
    : item.direction === 'owed'
      ? theme.isDark
        ? '#143322'
        : '#DCFCE7'
      : theme.isDark
        ? '#3B181C'
        : '#FEE2E2';

  const badgeSymbol = isSettlement ? '⇄' : item.direction === 'owed' ? '↗' : '↙';

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
          borderRadius: theme.borderRadius.lg,
          padding: theme.spacing.md,
        },
        pressed && onPress && styles.pressed,
        style,
      ]}
    >
      <View
        style={[
          styles.iconBox,
          {
            backgroundColor: badgeBg,
            borderRadius: theme.borderRadius.md,
          },
        ]}
      >
        <Text style={[styles.iconSymbol, { color: amountColor }]}>
          {badgeSymbol}
        </Text>
      </View>

      <View style={styles.info}>
        <Text
          numberOfLines={1}
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.base,
            fontWeight: theme.typography.fontWeight.medium,
          }}
        >
          {item.title}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.xs,
            marginTop: 2,
          }}
        >
          {item.groupName} · {item.dateLabel}
        </Text>
      </View>

      <View style={styles.amountCol}>
        <Text
          style={{
            color: amountColor,
            fontSize: theme.typography.fontSize.sm,
            fontWeight: theme.typography.fontWeight.semibold,
          }}
        >
          {item.direction === 'owed' ? '+' : item.direction === 'owe' ? '-' : ''}
          {formatCurrency(item.amount, currencyCode)}
        </Text>
        <Text
          style={{
            color: theme.colors.textDisabled,
            fontSize: theme.typography.fontSize.xs,
            marginTop: 1,
          }}
        >
          {isSettlement ? 'Settled' : `Paid by ${item.paidBy}`}
        </Text>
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
  iconBox: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  iconSymbol: {
    fontSize: 16,
    fontWeight: '700',
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  pressed: {
    opacity: 0.78,
  },
});

export default ActivityListItem;
