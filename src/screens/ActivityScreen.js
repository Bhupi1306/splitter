import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ActivityListItem,
  EmptyState,
  ScreenContainer,
} from '@/components';
import { useTheme } from '@/constants/theme';
import { useGroupsStore } from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'expense', label: 'Expenses' },
  { key: 'settlement', label: 'Settlements' },
];

export default function ActivityScreen() {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);
  const groups = useGroupsStore((s) => s.groups);
  const [filter, setFilter] = useState('all');

  const liveExpenses = groups.flatMap((g) => g.expenses || []);
  const liveSettlements = groups.flatMap((g) => g.settlements || []);
  const allActivity = [...liveSettlements, ...liveExpenses];

  const filteredActivity = allActivity.filter((item) => {
    if (filter === 'all') return true;
    return item.type === filter;
  });

  return (
    <ScreenContainer>
      <View style={{ marginBottom: theme.spacing.md }}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xl,
            fontWeight: theme.typography.fontWeight.bold,
          }}
        >
          Activity
        </Text>
        <Text
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.sm,
            marginTop: 2,
          }}
        >
          Recent expenses and settlements
        </Text>
      </View>

      <View style={[styles.filterRow, { marginBottom: theme.spacing.md }]}>
        {FILTERS.map((item) => {
          const isActive = filter === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setFilter(item.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: isActive
                    ? theme.colors.primary
                    : theme.colors.surface,
                  borderColor: isActive
                    ? theme.colors.primary
                    : theme.colors.border,
                  borderRadius: theme.borderRadius.full,
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: 6,
                },
              ]}
            >
              <Text
                style={{
                  color: isActive ? '#FFFFFF' : theme.colors.textSecondary,
                  fontSize: theme.typography.fontSize.xs,
                  fontWeight: theme.typography.fontWeight.semibold,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={filteredActivity}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          filteredActivity.length === 0 && styles.emptyListContent,
        ]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <ActivityListItem
            item={item}
            currencyCode={currencyCode}
            onPress={
              item.type === 'expense' && item.groupId
                ? () =>
                    router.push(
                      `/expense/${item.id}?groupId=${item.groupId}`
                    )
                : item.groupId
                  ? () => router.push(`/group/${item.groupId}`)
                  : undefined
            }
          />
        )}
        ListEmptyComponent={
          <EmptyState
            iconText="☰"
            title="No activity yet"
            description="Expenses and settlements across your groups will appear here."
          />
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  separator: {
    height: 10,
  },
});
