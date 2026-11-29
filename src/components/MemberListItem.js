import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/constants/theme';
import { formatCurrency } from '@/utils/formatCurrency';

/**
 * Displays a group member, their balance, and edit/remove actions.
 */
export function MemberListItem({
  member,
  currencyCode,
  onEdit,
  onRemove,
  style,
}) {
  const theme = useTheme();

  const balanceColor =
    member.balance === 0
      ? theme.colors.textSecondary
      : member.balance > 0
        ? theme.colors.semantic.income
        : theme.colors.semantic.expense;

  const balanceText =
    member.balance === 0
      ? 'Settled'
      : `${member.balance > 0 ? '+' : ''}${formatCurrency(member.balance, currencyCode)}`;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
          borderRadius: theme.borderRadius.lg,
          padding: theme.spacing.md,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.avatar,
          {
            backgroundColor: theme.isDark ? '#2D2654' : '#EEF0FF',
            borderRadius: theme.borderRadius.full,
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
          {member.name.slice(0, 1).toUpperCase()}
        </Text>
      </View>

      <View style={styles.info}>
        <View style={styles.nameRow}>
          <Text
            numberOfLines={1}
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.base,
              fontWeight: theme.typography.fontWeight.medium,
            }}
          >
            {member.name}
          </Text>
          {member.isCurrentUser ? (
            <View
              style={[
                styles.youBadge,
                {
                  backgroundColor: theme.isDark ? '#2D2654' : '#EEF0FF',
                  borderRadius: theme.borderRadius.sm,
                },
              ]}
            >
              <Text
                style={{
                  color: theme.colors.primary,
                  fontSize: 10,
                  fontWeight: theme.typography.fontWeight.semibold,
                }}
              >
                YOU
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={{
            color: balanceColor,
            fontSize: theme.typography.fontSize.xs,
            fontWeight: theme.typography.fontWeight.semibold,
            marginTop: 2,
          }}
        >
          {balanceText}
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => onEdit(member)}
          hitSlop={6}
          style={({ pressed }) => [
            styles.actionChip,
            {
              borderColor: theme.colors.border,
              borderRadius: theme.borderRadius.md,
            },
            pressed && styles.pressed,
          ]}
        >
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.medium,
            }}
          >
            Edit
          </Text>
        </Pressable>

        {onRemove ? (
          <Pressable
            onPress={() => onRemove(member)}
            hitSlop={6}
            style={({ pressed }) => [
              styles.actionChip,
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
                fontWeight: theme.typography.fontWeight.medium,
              }}
            >
              Remove
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  avatar: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  youBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pressed: {
    opacity: 0.7,
  },
});

export default MemberListItem;
