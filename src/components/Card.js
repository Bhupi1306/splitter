import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/constants/theme';

/**
 * Reusable surface card with consistent border, radius, and subtle elevation.
 */
export function Card({ children, style, padded = true }) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
          borderRadius: theme.borderRadius.xl,
          padding: padded ? theme.spacing.lg : 0,
        },
        theme.shadow.sm,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
});

export default Card;
