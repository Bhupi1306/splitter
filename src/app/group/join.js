import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Card,
  FormInput,
  PrimaryButton,
  ScreenContainer,
} from '@/components';
import { useTheme } from '@/constants/theme';
import { useAuth } from '@/firebase';
import { useGroupsStore } from '@/services/groupsStore';
import { extractTokenFromInput } from '@/utils/invitationUtils';

export default function JoinGroupScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams();
  const uid = useAuth();
  const joinGroup = useGroupsStore((s) => s.joinGroup);

  const initialToken = extractTokenFromInput(params) || '';
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const extracted = extractTokenFromInput(params);
    if (extracted) {
      setTokenInput(extracted);
      setError('');
    } else if (params?.token) {
      setError('Invalid or malformed invitation link.');
    }
  }, [params?.token]);

  const handleJoin = async () => {
    setError('');
    const extracted = extractTokenFromInput(tokenInput);
    if (!extracted) {
      setError('Please enter a valid invitation link or token.');
      return;
    }

    setLoading(true);
    try {
      const result = await joinGroup(
        extracted,
        displayName.trim() || 'Member',
        { uidOverride: uid }
      );

      if (result.ok && result.group) {
        router.replace(`/group/${result.group.id}`);
      } else {
        setError(result.error || 'Could not join this group.');
      }
    } catch (err) {
      setError(err?.message || 'Network error while joining group.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer scrollable>
      <Stack.Screen options={{ title: 'Join Group' }} />

      <Card>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.lg,
            fontWeight: theme.typography.fontWeight.bold,
          }}
        >
          Join a shared group
        </Text>
        <Text
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.sm,
            marginTop: theme.spacing.xs,
            marginBottom: theme.spacing.lg,
          }}
        >
          Enter your name and the invitation link or token shared by the group creator.
        </Text>

        {error ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: theme.colors.status.errorLight,
                borderColor: theme.colors.error,
                borderRadius: theme.borderRadius.md,
                marginBottom: theme.spacing.md,
              },
            ]}
          >
            <Text
              style={{
                color: theme.colors.error,
                fontSize: theme.typography.fontSize.sm,
              }}
            >
              {error}
            </Text>
          </View>
        ) : null}

        <FormInput
          label="Your display name"
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="e.g., Rohan"
          maxLength={40}
        />

        <FormInput
          label="Invitation link or token"
          value={tokenInput}
          onChangeText={(text) => {
            setTokenInput(text);
            if (error) setError('');
          }}
          placeholder="splitter://group/join?token=... or token"
          style={{ marginTop: theme.spacing.md }}
        />

        <View style={[styles.actions, { marginTop: theme.spacing.xl }]}>
          <PrimaryButton
            label="Cancel"
            variant="secondary"
            onPress={() => router.back()}
            style={styles.flexOne}
          />
          <PrimaryButton
            label={loading ? 'Joining...' : 'Join Group'}
            onPress={handleJoin}
            style={styles.flexOne}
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
  errorBanner: {
    borderWidth: 1,
    padding: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
});
