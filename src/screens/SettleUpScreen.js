import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  Card,
  EmptyState,
  FormInput,
  PrimaryButton,
  ScreenContainer,
} from '@/components';
import { getCurrencyByCode } from '@/constants/currency';
import { useTheme } from '@/constants/theme';
import { useGroupsStore } from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';
import { SETTLEMENT_NOTES_MAX_LENGTH } from '@/utils/settlementValidation';
import { minorUnitsToInput } from '@/utils/splitCalculations';

function formatDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export default function SettleUpScreen({
  groupId,
  initialFromId,
  initialToId,
  initialAmount,
}) {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);
  const currency = getCurrencyByCode(currencyCode);

  const group = useGroupsStore((s) => s.groups.find((g) => g.id === groupId));
  const recordSettlement = useGroupsStore((s) => s.recordSettlement);

  const defaultFromId =
    initialFromId ||
    group?.members.find((m) => m.balance < 0)?.id ||
    group?.members[0]?.id ||
    '';

  const defaultToId =
    initialToId ||
    group?.members.find((m) => m.balance > 0 && m.id !== defaultFromId)?.id ||
    group?.members.find((m) => m.id !== defaultFromId)?.id ||
    '';

  const parsedInitialAmount = initialAmount
    ? parseInt(String(initialAmount), 10)
    : 0;

  const [fromMemberId, setFromMemberId] = useState(defaultFromId);
  const [toMemberId, setToMemberId] = useState(defaultToId);
  const [amountInput, setAmountInput] = useState(
    parsedInitialAmount > 0 ? minorUnitsToInput(parsedInitialAmount) : ''
  );
  const [date, setDate] = useState(formatDateDaysAgo(0));
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  if (!group) {
    return (
      <ScreenContainer keyboardAware>
        <Stack.Screen options={{ title: 'Settle Up' }} />
        <EmptyState
          iconText="?"
          title="Group not found"
          description="Cannot record a settlement because this group does not exist."
          actionLabel="Go back"
          onActionPress={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const handleSave = () => {
    const result = recordSettlement(group.id, {
      fromMemberId,
      toMemberId,
      amountInput,
      date,
      notes,
    });

    if (!result.ok) {
      setErrors(result.errors || {});
      return;
    }

    router.back();
  };

  const todayStr = formatDateDaysAgo(0);
  const yesterdayStr = formatDateDaysAgo(1);

  return (
    <ScreenContainer scrollable keyboardAware>
      <Stack.Screen options={{ title: 'Record Settlement' }} />

      <Card>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.base,
            fontWeight: theme.typography.fontWeight.semibold,
            marginBottom: theme.spacing.sm,
          }}
        >
          Paid by (Sender)
        </Text>
        <View style={styles.chipRow}>
          {group.members.map((member) => {
            const active = fromMemberId === member.id;
            return (
              <Pressable
                key={member.id}
                onPress={() => {
                  setFromMemberId(member.id);
                  if (errors.fromMemberId || errors.duplicate) {
                    setErrors((p) => ({
                      ...p,
                      fromMemberId: undefined,
                      duplicate: undefined,
                    }));
                  }
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? theme.colors.primary
                      : theme.colors.background,
                    borderColor: active
                      ? theme.colors.primary
                      : theme.colors.border,
                    borderRadius: theme.borderRadius.full,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#FFFFFF' : theme.colors.text,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.semibold,
                  }}
                >
                  {member.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {errors.fromMemberId ? (
          <Text
            style={{
              color: theme.colors.error,
              fontSize: theme.typography.fontSize.xs,
              marginTop: theme.spacing.xs,
            }}
          >
            {errors.fromMemberId}
          </Text>
        ) : null}

        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.base,
            fontWeight: theme.typography.fontWeight.semibold,
            marginTop: theme.spacing.lg,
            marginBottom: theme.spacing.sm,
          }}
        >
          Paid to (Receiver)
        </Text>
        <View style={styles.chipRow}>
          {group.members.map((member) => {
            const active = toMemberId === member.id;
            return (
              <Pressable
                key={member.id}
                onPress={() => {
                  setToMemberId(member.id);
                  if (errors.toMemberId || errors.duplicate) {
                    setErrors((p) => ({
                      ...p,
                      toMemberId: undefined,
                      duplicate: undefined,
                    }));
                  }
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? theme.colors.primary
                      : theme.colors.background,
                    borderColor: active
                      ? theme.colors.primary
                      : theme.colors.border,
                    borderRadius: theme.borderRadius.full,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#FFFFFF' : theme.colors.text,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.semibold,
                  }}
                >
                  {member.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {errors.toMemberId ? (
          <Text
            style={{
              color: theme.colors.error,
              fontSize: theme.typography.fontSize.xs,
              marginTop: theme.spacing.xs,
            }}
          >
            {errors.toMemberId}
          </Text>
        ) : null}

        <View style={{ marginTop: theme.spacing.lg }}>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.medium,
              marginBottom: theme.spacing.xs,
            }}
          >
            Amount ({currency.code})
          </Text>
          <View
            style={[
              styles.amountBox,
              {
                backgroundColor: theme.colors.background,
                borderColor: errors.amount
                  ? theme.colors.error
                  : theme.colors.border,
                borderRadius: theme.borderRadius.lg,
              },
            ]}
          >
            <Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.lg,
                fontWeight: theme.typography.fontWeight.bold,
                marginRight: 8,
              }}
            >
              {currency.symbol}
            </Text>
            <TextInput
              value={amountInput}
              onChangeText={(text) => {
                setAmountInput(text);
                if (errors.amount || errors.duplicate) {
                  setErrors((p) => ({
                    ...p,
                    amount: undefined,
                    duplicate: undefined,
                  }));
                }
              }}
              placeholder="0.00"
              placeholderTextColor={theme.colors.textDisabled}
              keyboardType="decimal-pad"
              style={[
                styles.amountInput,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.fontSize.lg,
                  fontWeight: theme.typography.fontWeight.bold,
                },
              ]}
            />
          </View>
          {errors.amount ? (
            <Text
              style={{
                color: theme.colors.error,
                fontSize: theme.typography.fontSize.xs,
                marginTop: theme.spacing.xs,
              }}
            >
              {errors.amount}
            </Text>
          ) : null}
        </View>

        <View style={{ marginTop: theme.spacing.md }}>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.medium,
              marginBottom: theme.spacing.xs,
            }}
          >
            Date
          </Text>
          <View style={styles.chipRow}>
            {[
              { label: 'Today', value: todayStr },
              { label: 'Yesterday', value: yesterdayStr },
            ].map((preset) => {
              const active = date === preset.value;
              return (
                <Pressable
                  key={preset.label}
                  onPress={() => {
                    setDate(preset.value);
                    if (errors.date) setErrors((p) => ({ ...p, date: undefined }));
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active
                        ? theme.colors.primary
                        : theme.colors.surface,
                      borderColor: active
                        ? theme.colors.primary
                        : theme.colors.border,
                      borderRadius: theme.borderRadius.full,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : theme.colors.textSecondary,
                      fontSize: theme.typography.fontSize.xs,
                      fontWeight: theme.typography.fontWeight.semibold,
                    }}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <FormInput
            value={date}
            onChangeText={(text) => {
              setDate(text);
              if (errors.date) setErrors((p) => ({ ...p, date: undefined }));
            }}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            error={errors.date}
            style={{ marginTop: theme.spacing.sm }}
          />
        </View>

        <FormInput
          label="Notes (optional)"
          value={notes}
          onChangeText={(text) => {
            setNotes(text);
            if (errors.notes) setErrors((p) => ({ ...p, notes: undefined }));
          }}
          placeholder="e.g., Paid via UPI"
          maxLength={SETTLEMENT_NOTES_MAX_LENGTH}
          multiline
          error={errors.notes}
          style={{ marginTop: theme.spacing.md }}
        />

        {errors.duplicate ? (
          <Text
            style={{
              color: theme.colors.error,
              fontSize: theme.typography.fontSize.xs,
              marginTop: theme.spacing.sm,
            }}
          >
            {errors.duplicate}
          </Text>
        ) : null}

        <View style={[styles.actions, { marginTop: theme.spacing.xl }]}>
          <PrimaryButton
            label="Cancel"
            variant="secondary"
            onPress={() => router.back()}
            style={styles.actionButton}
          />
          <PrimaryButton
            label="Record payment"
            onPress={handleSave}
            style={styles.actionButton}
          />
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  amountInput: {
    flex: 1,
    padding: 0,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
});
