import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/constants/theme';

/**
 * Section title row with an optional right-side action link.
 */
export function SectionHeader({ title, actionLabel, onActionPress, style }) {
  const theme = useTheme();

  return (
    <View style={[styles.row, style]}>
      <Text
        style={[
          styles.title,
          {
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.md,
            fontWeight: theme.typography.fontWeight.semibold,
          },
        ]}
      >
        {title}
      </Text>
      {actionLabel && onActionPress ? (
        <Pressable
          onPress={onActionPress}
          hitSlop={8}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <Text
            style={{
              color: theme.colors.primary,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.65,
  },
});

export default SectionHeader;
