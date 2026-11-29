import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '@/constants/theme';

/**
 * Reusable labeled text input with inline validation error display.
 */
export function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  multiline = false,
  maxLength,
  autoFocus = false,
  style,
}) {
  const theme = useTheme();

  return (
    <View style={style}>
      {label ? (
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.sm,
            fontWeight: theme.typography.fontWeight.medium,
            marginBottom: theme.spacing.xs,
          }}
        >
          {label}
        </Text>
      ) : null}

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textDisabled}
        multiline={multiline}
        maxLength={maxLength}
        autoFocus={autoFocus}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && styles.multilineInput,
          {
            color: theme.colors.text,
            backgroundColor: theme.colors.background,
            borderColor: error ? theme.colors.error : theme.colors.border,
            borderRadius: theme.borderRadius.lg,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.md,
            fontSize: theme.typography.fontSize.base,
          },
        ]}
      />

      {error ? (
        <Text
          style={{
            color: theme.colors.error,
            fontSize: theme.typography.fontSize.xs,
            marginTop: theme.spacing.xs,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
  },
  multilineInput: {
    minHeight: 84,
  },
});

export default FormInput;
