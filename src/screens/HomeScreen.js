import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import {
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
  const recentGroups = groups
    .map(getGroupSummary)
    .filter((g) => g.totalOutstanding !== 0)
    .slice(0, 3);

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

      <PrimaryButton
        label="+ Create group"
        onPress={() => router.push('/create-group')}
        style={{ marginTop: theme.spacing.lg }}
      />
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
