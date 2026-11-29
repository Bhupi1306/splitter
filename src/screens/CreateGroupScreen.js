import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, FormInput, PrimaryButton, ScreenContainer } from '@/components';
import { useTheme } from '@/constants/theme';
import { useGroupsStore } from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';
import {
  GROUP_DESCRIPTION_MAX_LENGTH,
  GROUP_NAME_MAX_LENGTH,
  MEMBER_NAME_MAX_LENGTH,
  validateMemberName,
} from '@/utils/groupValidation';

export default function CreateGroupScreen() {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);
  const createGroup = useGroupsStore((s) => s.createGroup);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [memberInput, setMemberInput] = useState('');
  const [memberError, setMemberError] = useState(null);
  const [initialMembers, setInitialMembers] = useState([]);
  const [errors, setErrors] = useState({});

  const handleAddInitialMember = () => {
    const existingList = [
      { id: 'you', name: 'You' },
      ...initialMembers.map((m, idx) => ({ id: `init-${idx}`, name: m })),
    ];
    const check = validateMemberName(memberInput, existingList);
    if (!check.valid) {
      setMemberError(check.error);
      return;
    }
    setInitialMembers((prev) => [...prev, check.value]);
    setMemberInput('');
    setMemberError(null);
  };

  const handleRemoveInitialMember = (memberName) => {
    setInitialMembers((prev) => prev.filter((m) => m !== memberName));
  };

  const handleCreate = () => {
    const result = createGroup({ name, description, initialMembers });
    if (!result.ok) {
      setErrors(result.errors || {});
      return;
    }
    router.replace(`/group/${result.group.id}`);
  };

  return (
    <ScreenContainer scrollable>
      <Card>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.lg,
            fontWeight: theme.typography.fontWeight.bold,
            marginBottom: theme.spacing.xs,
          }}
        >
          Create a new group
        </Text>
        <Text
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.sm,
            marginBottom: theme.spacing.lg,
          }}
        >
          Organize shared expenses for trips, roommates, or events.
        </Text>

        <FormInput
          label="Group name"
          value={name}
          onChangeText={(text) => {
            setName(text);
            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
          }}
          placeholder="e.g., Goa Weekend Trip"
          maxLength={GROUP_NAME_MAX_LENGTH}
          error={errors.name}
          autoFocus
        />

        <FormInput
          label="Description (optional)"
          value={description}
          onChangeText={(text) => {
            setDescription(text);
            if (errors.description) {
              setErrors((prev) => ({ ...prev, description: undefined }));
            }
          }}
          placeholder="e.g., Beach villa, scooters & dinners"
          maxLength={GROUP_DESCRIPTION_MAX_LENGTH}
          multiline
          error={errors.description}
          style={{ marginTop: theme.spacing.md }}
        />

        <View style={{ marginTop: theme.spacing.lg }}>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.medium,
              marginBottom: theme.spacing.xs,
            }}
          >
            Members (optional)
          </Text>

          <View style={styles.memberInputRow}>
            <View style={styles.flexOne}>
              <FormInput
                value={memberInput}
                onChangeText={(text) => {
                  setMemberInput(text);
                  if (memberError) setMemberError(null);
                }}
                placeholder="Add member name"
                maxLength={MEMBER_NAME_MAX_LENGTH}
                error={memberError}
              />
            </View>
            <PrimaryButton
              label="Add"
              variant="secondary"
              onPress={handleAddInitialMember}
              style={styles.addMemberButton}
            />
          </View>

          <View style={[styles.chipRow, { marginTop: theme.spacing.sm }]}>
            <View
              style={[
                styles.memberChip,
                {
                  backgroundColor: theme.isDark ? '#2D2654' : '#EEF0FF',
                  borderColor: theme.colors.primary,
                  borderRadius: theme.borderRadius.full,
                },
              ]}
            >
              <Text
                style={{
                  color: theme.colors.primary,
                  fontSize: theme.typography.fontSize.xs,
                  fontWeight: theme.typography.fontWeight.semibold,
                }}
              >
                You
              </Text>
            </View>

            {initialMembers.map((member) => (
              <Pressable
                key={member}
                onPress={() => handleRemoveInitialMember(member)}
                style={[
                  styles.memberChip,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    borderRadius: theme.borderRadius.full,
                  },
                ]}
              >
                <Text
                  style={{
                    color: theme.colors.text,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.medium,
                  }}
                >
                  {member} ✕
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Text
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.xs,
            marginTop: theme.spacing.md,
          }}
        >
          Currency: {currencyCode}
        </Text>

        <View style={[styles.actions, { marginTop: theme.spacing.xl }]}>
          <PrimaryButton
            label="Cancel"
            variant="secondary"
            onPress={() => router.back()}
            style={styles.actionButton}
          />
          <PrimaryButton
            label="Create group"
            onPress={handleCreate}
            style={styles.actionButton}
          />
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  memberInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  addMemberButton: {
    minWidth: 72,
    paddingHorizontal: 14,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  memberChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
});
