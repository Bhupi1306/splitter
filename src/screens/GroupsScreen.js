import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  EmptyState,
  GroupListItem,
  ScreenContainer,
} from '@/components';
import { useTheme } from '@/constants/theme';
import { getGroupSummary, useGroupsStore } from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'owed', label: 'Owed to you' },
  { key: 'owe', label: 'You owe' },
  { key: 'settled', label: 'Settled' },
];

export default function GroupsScreen() {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);
  const groups = useGroupsStore((s) => s.groups);
  const [filter, setFilter] = useState('all');

  const groupSummaries = groups.map(getGroupSummary);
  const filteredGroups = groupSummaries.filter((group) => {
    if (filter === 'owed') return group.balance > 0;
    if (filter === 'owe') return group.balance < 0;
    if (filter === 'settled') return group.balance === 0;
    return true;
  });

  return (
    <ScreenContainer>
      <View style={[styles.header, { marginBottom: theme.spacing.md }]}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xl,
            fontWeight: theme.typography.fontWeight.bold,
          }}
        >
          Groups
        </Text>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/group/join')}
            style={({ pressed }) => [
              styles.newButton,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderWidth: 1,
                borderRadius: theme.borderRadius.lg,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: theme.spacing.sm,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.sm,
                fontWeight: theme.typography.fontWeight.semibold,
              }}
            >
              Join
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/create-group')}
            style={({ pressed }) => [
              styles.newButton,
              {
                backgroundColor: theme.colors.primary,
                borderRadius: theme.borderRadius.lg,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: theme.spacing.sm,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: theme.typography.fontSize.sm,
                fontWeight: theme.typography.fontWeight.semibold,
              }}
            >
              + New
            </Text>
          </Pressable>
        </View>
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
        data={filteredGroups}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          filteredGroups.length === 0 && styles.emptyListContent,
        ]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <GroupListItem
            group={item}
            currencyCode={currencyCode}
            onPress={() => router.push(`/group/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            iconText="◫"
            title="No groups yet"
            description="Create a group to start tracking shared expenses with friends or roommates."
            actionLabel="Create group"
            onActionPress={() => router.push('/create-group')}
          />
        }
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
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
