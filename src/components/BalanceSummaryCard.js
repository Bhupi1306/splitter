import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/constants/theme';
import { formatCurrency } from '@/utils/formatCurrency';
import Card from './Card';

/**
 * Displays total net balance, "You owe", and "You are owed" in a clean summary card.
 */
export function BalanceSummaryCard({
  totalBalance,
  youOwe,
  youAreOwed,
  currencyCode,
}) {
  const theme = useTheme();
  const isPositive = totalBalance >= 0;

  return (
    <Card style={styles.card}>
      <Text
        style={{
          color: theme.colors.textSecondary,
          fontSize: theme.typography.fontSize.sm,
          fontWeight: theme.typography.fontWeight.medium,
        }}
      >
        Total balance
      </Text>

      <Text
        style={[
          styles.totalAmount,
          {
            color:
              totalBalance === 0
                ? theme.colors.text
                : isPositive
                  ? theme.colors.semantic.income
                  : theme.colors.semantic.expense,
            fontSize: theme.typography.fontSize['2xl'],
            fontWeight: theme.typography.fontWeight.bold,
            marginTop: theme.spacing.xs,
          },
        ]}
      >
        {isPositive && totalBalance > 0 ? '+' : ''}
        {formatCurrency(totalBalance, currencyCode)}
      </Text>

      <View
        style={[
          styles.divider,
          {
            backgroundColor: theme.colors.divider,
            marginVertical: theme.spacing.md,
          },
        ]}
      />

      <View style={styles.splitRow}>
        <View style={styles.statColumn}>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.medium,
            }}
          >
            You owe
          </Text>
          <Text
            style={{
              color: theme.colors.semantic.expense,
              fontSize: theme.typography.fontSize.md,
              fontWeight: theme.typography.fontWeight.semibold,
              marginTop: 2,
            }}
          >
            {formatCurrency(youOwe, currencyCode)}
          </Text>
        </View>

        <View
          style={[
            styles.verticalDivider,
            { backgroundColor: theme.colors.divider },
          ]}
        />

        <View style={styles.statColumn}>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.medium,
            }}
          >
            You are owed
          </Text>
          <Text
            style={{
              color: theme.colors.semantic.income,
              fontSize: theme.typography.fontSize.md,
              fontWeight: theme.typography.fontWeight.semibold,
              marginTop: 2,
            }}
          >
            {formatCurrency(youAreOwed, currencyCode)}
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
  },
  totalAmount: {
    letterSpacing: -0.5,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statColumn: {
    flex: 1,
  },
  verticalDivider: {
    width: 1,
    height: 32,
    marginHorizontal: 16,
  },
});

export default BalanceSummaryCard;
