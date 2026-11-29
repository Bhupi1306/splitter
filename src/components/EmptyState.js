import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/constants/theme';
import PrimaryButton from './PrimaryButton';

/**
 * Reusable empty state display with badge, title, subtitle, and optional CTA.
 */
export function EmptyState({
  iconText = '○',
  title,
  description,
  actionLabel,
  onActionPress,
  style,
}) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          paddingVertical: theme.spacing['2xl'],
          paddingHorizontal: theme.spacing.xl,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Text style={[styles.iconText, { color: theme.colors.primary }]}>
          {iconText}
        </Text>
      </View>

      <Text
        style={[
          styles.title,
          {
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.md,
            fontWeight: theme.typography.fontWeight.semibold,
            marginTop: theme.spacing.md,
          },
        ]}
      >
        {title}
      </Text>

      {description ? (
        <Text
          style={[
            styles.description,
            {
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
              lineHeight: theme.typography.lineHeight.sm,
              marginTop: theme.spacing.xs,
            },
          ]}
        >
          {description}
        </Text>
      ) : null}

      {actionLabel && onActionPress ? (
        <PrimaryButton
          label={actionLabel}
          onPress={onActionPress}
          style={{ marginTop: theme.spacing.lg, minWidth: 160 }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 22,
    fontWeight: '700',
  },
  title: {
    textAlign: 'center',
  },
  description: {
    textAlign: 'center',
    maxWidth: 280,
  },
});

export default EmptyState;
