import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import {
  ActivityListItem,
  BalanceSummaryCard,
  GroupListItem,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import { useTheme } from '@/constants/theme';
import {
  getGroupSummary,
  getOverallBalanceSummary,
  useGroupsStore,
} from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';

export default function HomeScreen() {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);
  const groups = useGroupsStore((s) => s.groups);

  const balanceSummary = getOverallBalanceSummary(groups);
  const recentGroups = groups.slice(0, 3).map(getGroupSummary);
  const recentExpenses = groups.flatMap((g) => g.expenses).slice(0, 3);

  return (
    <ScreenContainer scrollable>
      <View style={[styles.header, { marginBottom: theme.spacing.lg }]}>
        <View>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize['2xl'],
              fontWeight: theme.typography.fontWeight.bold,
              letterSpacing: theme.typography.letterSpacing.tight,
            }}
          >
            Splitter
          </Text>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
              marginTop: 2,
            }}
          >
            Split expenses effortlessly, offline
          </Text>
        </View>
      </View>

      <BalanceSummaryCard
        totalBalance={balanceSummary.totalBalance}
        youOwe={balanceSummary.youOwe}
        youAreOwed={balanceSummary.youAreOwed}
        currencyCode={currencyCode}
      />

      <PrimaryButton
        label="+ Create group"
        onPress={() => router.push('/create-group')}
        style={{ marginTop: theme.spacing.lg }}
      />

      <View style={{ marginTop: theme.spacing.xl }}>
        <SectionHeader
          title="Recent groups"
          actionLabel="See all"
          onActionPress={() => router.push('/groups')}
        />
        <View style={styles.listGap}>
          {recentGroups.map((group) => (
            <GroupListItem
              key={group.id}
              group={group}
              currencyCode={currencyCode}
              onPress={() => router.push(`/group/${group.id}`)}
            />
          ))}
        </View>
      </View>

      <View style={{ marginTop: theme.spacing.xl }}>
        <SectionHeader
          title="Recent expenses"
          actionLabel="See all"
          onActionPress={() => router.push('/activity')}
        />
        <View style={styles.listGap}>
          {recentExpenses.map((expense) => (
            <ActivityListItem
              key={expense.id}
              item={expense}
              currencyCode={currencyCode}
              onPress={() =>
                router.push(
                  `/expense/${expense.id}?groupId=${expense.groupId}`
                )
              }
            />
          ))}
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listGap: {
    gap: 10,
  },
});
