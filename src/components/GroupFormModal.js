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
import {
  GROUP_DESCRIPTION_MAX_LENGTH,
  GROUP_NAME_MAX_LENGTH,
} from '@/utils/groupValidation';
import FormInput from './FormInput';
import PrimaryButton from './PrimaryButton';

/**
 * Reusable modal for editing group details (name & optional description).
 */
export function GroupFormModal({
  visible,
  initialName = '',
  initialDescription = '',
  title = 'Edit group',
  submitLabel = 'Save changes',
  onSubmit,
  onClose,
}) {
  const theme = useTheme();
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (visible) {
      setName(initialName);
      setDescription(initialDescription);
      setErrors({});
    }
  }, [visible, initialName, initialDescription]);

  const handleSave = () => {
    const result = onSubmit({ name, description });
    if (result && !result.ok) {
      setErrors(result.errors || {});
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
            placeholder="What is this group for?"
            maxLength={GROUP_DESCRIPTION_MAX_LENGTH}
            multiline
            error={errors.description}
            style={{ marginTop: theme.spacing.md }}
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
    maxWidth: 480,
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

export default GroupFormModal;
