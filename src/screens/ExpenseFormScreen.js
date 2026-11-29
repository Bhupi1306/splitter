import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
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
import {
  EXPENSE_DESCRIPTION_MAX_LENGTH,
  EXPENSE_TITLE_MAX_LENGTH,
} from '@/utils/expenseValidation';
import { formatCurrency } from '@/utils/formatCurrency';
import {
  SPLIT_TYPES,
  calculateEqualSplit,
  calculatePercentageSplit,
  minorUnitsToInput,
  parseCurrencyToMinorUnits,
  parsePercentageToBps,
} from '@/utils/splitCalculations';

const SPLIT_METHOD_TABS = [
  { key: SPLIT_TYPES.EQUAL, label: 'Equal' },
  { key: SPLIT_TYPES.EXACT, label: 'Exact' },
  { key: SPLIT_TYPES.PERCENTAGE, label: 'Percent' },
];

function formatDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export default function ExpenseFormScreen({ groupId, expenseId }) {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);
  const currency = getCurrencyByCode(currencyCode);

  const group = useGroupsStore((s) => s.groups.find((g) => g.id === groupId));
  const addExpense = useGroupsStore((s) => s.addExpense);
  const updateExpense = useGroupsStore((s) => s.updateExpense);

  const existingExpense = useMemo(
    () => group?.expenses.find((e) => e.id === expenseId) || null,
    [group, expenseId]
  );

  const isEditing = Boolean(existingExpense);

  const defaultPayerId =
    existingExpense?.paidByMemberId ||
    group?.members.find((m) => m.isCurrentUser)?.id ||
    group?.members[0]?.id ||
    '';

  const defaultParticipants =
    existingExpense?.splits?.map((s) => s.memberId) ||
    group?.members.map((m) => m.id) ||
    [];

  const initialExactInputs = {};
  const initialPctInputs = {};

  if (group) {
    for (const member of group.members) {
      const existingSplit = existingExpense?.splits?.find(
        (s) => s.memberId === member.id
      );
      initialExactInputs[member.id] = existingSplit
        ? minorUnitsToInput(existingSplit.amount)
        : '';
      initialPctInputs[member.id] =
        existingSplit?.bps !== undefined
          ? (existingSplit.bps / 100).toString()
          : '';
    }
  }

  const [title, setTitle] = useState(existingExpense?.title || '');
  const [amountInput, setAmountInput] = useState(
    existingExpense ? minorUnitsToInput(existingExpense.amount) : ''
  );
  const [description, setDescription] = useState(
    existingExpense?.description || ''
  );
  const [date, setDate] = useState(
    existingExpense?.date || formatDateDaysAgo(0)
  );
  const [paidByMemberId, setPaidByMemberId] = useState(defaultPayerId);
  const [participantIds, setParticipantIds] = useState(defaultParticipants);
  const [payments, setPayments] = useState(
    existingExpense?.payments || []
  );
  const [splitType, setSplitType] = useState(
    existingExpense?.splitType || SPLIT_TYPES.EQUAL
  );
  const [exactInputs, setExactInputs] = useState(initialExactInputs);
  const [percentageInputs, setPercentageInputs] = useState(initialPctInputs);
  const [errors, setErrors] = useState({});

  const parsedAmount = useMemo(
    () => parseCurrencyToMinorUnits(amountInput),
    [amountInput]
  );

  // Live preview of calculated splits per participant
  const previewMap = useMemo(() => {
    const map = {};
    if (!parsedAmount.valid || participantIds.length === 0) return map;

    if (splitType === SPLIT_TYPES.EQUAL) {
      const res = calculateEqualSplit(parsedAmount.amount, participantIds);
      if (res.valid) {
        res.splits.forEach((s) => {
          map[s.memberId] = s.amount;
        });
      }
    } else if (splitType === SPLIT_TYPES.PERCENTAGE) {
      const allocations = participantIds.map((memberId) => {
        const p = parsePercentageToBps(percentageInputs[memberId] || '0');
        return { memberId, bps: p.valid ? p.bps : 0 };
      });
      const res = calculatePercentageSplit(parsedAmount.amount, allocations);
      if (res.valid) {
        res.splits.forEach((s) => {
          map[s.memberId] = s.amount;
        });
      }
    }
    return map;
  }, [parsedAmount, participantIds, splitType, percentageInputs]);

  if (!group) {
    return (
      <ScreenContainer keyboardAware>
        <Stack.Screen options={{ title: 'Expense' }} />
        <EmptyState
          iconText="?"
          title="Group not found"
          description="Cannot add an expense because this group no longer exists."
          actionLabel="Go back"
          onActionPress={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const toggleParticipant = (memberId) => {
    setParticipantIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
    if (errors.participants || errors.splits) {
      setErrors((prev) => ({
        ...prev,
        participants: undefined,
        splits: undefined,
      }));
    }
  };

  const handleSave = () => {
    // Prevent duplicate expense titles within the same group
    const titleExists = isEditing
      ? group.expenses.some(
          (e) => e.title.toLowerCase() === title.toLowerCase() && e.id !== existingExpense.id
        )
      : group.expenses.some((e) => e.title.toLowerCase() === title.toLowerCase());

    if (titleExists) {
      setErrors((prev) => ({ ...prev, title: 'An expense with this title already exists.' }));
      return;
    }

    const payload = {
      title,
      amountInput,
      description,
      date,
      paidByMemberId,
      participantIds,
      splitType,
      exactInputs,
      percentageInputs,
    };

    const result = isEditing
      ? updateExpense(group.id, existingExpense.id, payload)
      : addExpense(group.id, payload);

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
      <Stack.Screen
        options={{ title: isEditing ? 'Edit Expense' : 'Add Expense' }}

      />

      <Card>
        <FormInput
          label="Expense title"
          value={title}
          onChangeText={(text) => {
            setTitle(text);
            if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
          }}
          placeholder="e.g., Dinner at Beach Shack"
          maxLength={EXPENSE_TITLE_MAX_LENGTH}
          error={errors.title}
          autoFocus={!isEditing}
        />

        <View style={{ marginTop: theme.spacing.md }}>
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
                if (errors.amount || errors.splits) {
                  setErrors((p) => ({
                    ...p,
                    amount: undefined,
                    splits: undefined,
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
          label="Description (optional)"
          value={description}
          onChangeText={(text) => {
            setDescription(text);
            if (errors.description) {
              setErrors((p) => ({ ...p, description: undefined }));
            }
          }}
          placeholder="Add notes or receipt details"
          maxLength={EXPENSE_DESCRIPTION_MAX_LENGTH}
          multiline
          error={errors.description}
          style={{ marginTop: theme.spacing.md }}
        />
      </Card>

      <Card style={{ marginTop: theme.spacing.lg }}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.base,
            fontWeight: theme.typography.fontWeight.semibold,
            marginBottom: theme.spacing.sm,
          }}
        >
          Paid by
        </Text>
        <View style={styles.chipRow}>
          {group.members.map((member) => {
            const active = paidByMemberId === member.id;
            return (
              <Pressable
                key={member.id}
                onPress={() => {
                  setPaidByMemberId(member.id);
                  if (errors.paidBy) {
                    setErrors((p) => ({ ...p, paidBy: undefined }));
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
        {errors.paidBy ? (
          <Text
            style={{
              color: theme.colors.error,
              fontSize: theme.typography.fontSize.xs,
              marginTop: theme.spacing.xs,
            }}
          >
            {errors.paidBy}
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
          Participants ({participantIds.length})
        </Text>
        <View style={styles.chipRow}>
          {group.members.map((member) => {
            const selected = participantIds.includes(member.id);
            return (
              <Pressable
                key={member.id}
                onPress={() => toggleParticipant(member.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected
                      ? theme.isDark
                        ? '#2D2654'
                        : '#EEF0FF'
                      : theme.colors.background,
                    borderColor: selected
                      ? theme.colors.primary
                      : theme.colors.border,
                    borderRadius: theme.borderRadius.full,
                  },
                ]}
              >
                <Text
                  style={{
                    color: selected
                      ? theme.colors.primary
                      : theme.colors.textSecondary,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.semibold,
                  }}
                >
                  {selected ? '✓ ' : ''}
                  {member.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {errors.participants ? (
          <Text
            style={{
              color: theme.colors.error,
              fontSize: theme.typography.fontSize.xs,
              marginTop: theme.spacing.xs,
            }}
          >
            {errors.participants}
          </Text>
        ) : null}
      </Card>

      <Card style={{ marginTop: theme.spacing.lg }}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.base,
            fontWeight: theme.typography.fontWeight.semibold,
            marginBottom: theme.spacing.sm,
          }}
        >
          Split method
        </Text>

        <View
          style={[
            styles.segmentedRow,
            {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.border,
              borderRadius: theme.borderRadius.lg,
            },
          ]}
        >
          {SPLIT_METHOD_TABS.map((tab) => {
            const active = splitType === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  setSplitType(tab.key);
                  if (errors.splits) {
                    setErrors((p) => ({ ...p, splits: undefined }));
                  }
                }}
                style={[
                  styles.segmentTab,
                  {
                    backgroundColor: active
                      ? theme.colors.surface
                      : 'transparent',
                    borderRadius: theme.borderRadius.md,
                  },
                  active && theme.shadow.sm,
                ]}
              >
                <Text
                  style={{
                    color: active
                      ? theme.colors.primary
                      : theme.colors.textSecondary,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: active
                      ? theme.typography.fontWeight.bold
                      : theme.typography.fontWeight.medium,
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ marginTop: theme.spacing.md, gap: 10 }}>
          {participantIds.map((memberId) => {
            const member = group.members.find((m) => m.id === memberId);
            if (!member) return null;

            return (
              <View
                key={member.id}
                style={[
                  styles.splitRow,
                  {
                    borderColor: theme.colors.divider,
                  },
                ]}
              >
                <Text
                  style={{
                    flex: 1,
                    color: theme.colors.text,
                    fontSize: theme.typography.fontSize.sm,
                    fontWeight: theme.typography.fontWeight.medium,
                  }}
                >
                  {member.name}
                </Text>

                {splitType === SPLIT_TYPES.EQUAL ? (
                  <Text
                    style={{
                      color: theme.colors.textSecondary,
                      fontSize: theme.typography.fontSize.sm,
                      fontWeight: theme.typography.fontWeight.semibold,
                    }}
                  >
                    {previewMap[member.id] !== undefined
                      ? formatCurrency(previewMap[member.id], currencyCode)
                      : '--'}
                  </Text>
                ) : null}

                {splitType === SPLIT_TYPES.EXACT ? (
                  <View style={styles.splitInputWrapper}>
                    <Text
                      style={{
                        color: theme.colors.textSecondary,
                        marginRight: 4,
                      }}
                    >
                      {currency.symbol}
                    </Text>
                    <TextInput
                      value={exactInputs[member.id] ?? ''}
                      onChangeText={(text) => {
                        setExactInputs((p) => ({ ...p, [member.id]: text }));
                        if (errors.splits) {
                          setErrors((p) => ({ ...p, splits: undefined }));
                        }
                      }}
                      placeholder="0.00"
                      placeholderTextColor={theme.colors.textDisabled}
                      keyboardType="decimal-pad"
                      style={[
                        styles.smallInput,
                        {
                          color: theme.colors.text,
                          backgroundColor: theme.colors.background,
                          borderColor: theme.colors.border,
                          borderRadius: theme.borderRadius.md,
                        },
                      ]}
                    />
                  </View>
                ) : null}

                {splitType === SPLIT_TYPES.PERCENTAGE ? (
                  <View style={styles.splitInputWrapper}>
                    {previewMap[member.id] !== undefined ? (
                      <Text
                        style={{
                          color: theme.colors.textSecondary,
                          fontSize: theme.typography.fontSize.xs,
                          marginRight: 8,
                        }}
                      >
                        {formatCurrency(previewMap[member.id], currencyCode)}
                      </Text>
                    ) : null}
                    <TextInput
                      value={percentageInputs[member.id] ?? ''}
                      onChangeText={(text) => {
                        setPercentageInputs((p) => ({
                          ...p,
                          [member.id]: text,
                        }));
                        if (errors.splits) {
                          setErrors((p) => ({ ...p, splits: undefined }));
                        }
                      }}
                      placeholder="0"
                      placeholderTextColor={theme.colors.textDisabled}
                      keyboardType="decimal-pad"
                      style={[
                        styles.smallInput,
                        {
                          color: theme.colors.text,
                          backgroundColor: theme.colors.background,
                          borderColor: theme.colors.border,
                          borderRadius: theme.borderRadius.md,
                        },
                      ]}
                    />
                    <Text
                      style={{
                        color: theme.colors.textSecondary,
                        marginLeft: 4,
                      }}
                    >
                      %
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {errors.splits ? (
          <Text
            style={{
              color: theme.colors.error,
              fontSize: theme.typography.fontSize.xs,
              marginTop: theme.spacing.sm,
            }}
          >
            {errors.splits}
          </Text>
        ) : null}
      </Card>

      <View style={[styles.actions, { marginTop: theme.spacing.xl }]}>
        <PrimaryButton
          label="Cancel"
          variant="secondary"
          onPress={() => router.back()}
          style={styles.actionButton}
        />
        <PrimaryButton
          label={isEditing ? 'Save changes' : 'Add expense'}
          onPress={handleSave}
          style={styles.actionButton}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
  segmentedRow: {
    flexDirection: 'row',
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  splitInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  smallInput: {
    width: 78,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
    textAlign: 'right',
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
});
