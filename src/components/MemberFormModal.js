import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from '@/constants/theme';
import { MEMBER_NAME_MAX_LENGTH } from '@/utils/groupValidation';
import FormInput from './FormInput';
import PrimaryButton from './PrimaryButton';

/**
 * Reusable modal for adding or editing a group member's name.
 */
export function MemberFormModal({
  visible,
  initialName = '',
  title = 'Add member',
  submitLabel = 'Save',
  onSubmit,
  onClose,
}) {
  const theme = useTheme();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (visible) {
      setName(initialName);
      setError(null);
    }
  }, [visible, initialName]);

  const handleSave = () => {
    const result = onSubmit(name);
    if (result && !result.ok) {
      setError(result.error || 'Invalid member name.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.borderRadius.xl,
              padding: theme.spacing.xl,
            },
            theme.shadow.lg,
          ]}
        >
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.lg,
              fontWeight: theme.typography.fontWeight.bold,
              marginBottom: theme.spacing.md,
            }}
          >
            {title}
          </Text>

          <FormInput
            label="Member name"
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (error) setError(null);
            }}
            placeholder="e.g., Aarav"
            maxLength={MEMBER_NAME_MAX_LENGTH}
            error={error}
            autoFocus
          />

          <View style={[styles.actions, { marginTop: theme.spacing.xl }]}>
            <PrimaryButton
              label="Cancel"
              variant="secondary"
              onPress={onClose}
              style={styles.actionButton}
            />
            <PrimaryButton
              label={submitLabel}
              onPress={handleSave}
              style={styles.actionButton}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    borderWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
});

export default MemberFormModal;
