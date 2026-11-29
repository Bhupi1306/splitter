import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/constants/theme';

/**
 * Primary or secondary action button with Android-friendly touch target.
 */
export function PrimaryButton({
  label,
  onPress,
  variant = 'primary', // 'primary' | 'secondary'
  style,
}) {
  const theme = useTheme();
  const isSecondary = variant === 'secondary';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: isSecondary
            ? theme.colors.surface
            : theme.colors.primary,
          borderColor: isSecondary ? theme.colors.border : theme.colors.primary,
          borderRadius: theme.borderRadius.lg,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          {
            color: isSecondary ? theme.colors.text : '#FFFFFF',
            fontSize: theme.typography.fontSize.base,
            fontWeight: theme.typography.fontWeight.semibold,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  label: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
});

export default PrimaryButton;
