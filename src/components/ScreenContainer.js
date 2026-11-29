import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/constants/theme';

/**
 * Responsive screen wrapper with safe-area insets and optional scrolling.
 * Constrains content width on larger Android tablets for clean readability.
 */
export function ScreenContainer({
  children,
  scrollable = false,
  contentContainerStyle,
  style,
}) {
  const theme = useTheme();

  const inner = scrollable ? (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingHorizontal: theme.spacing.lg,
          paddingBottom: theme.spacing['2xl'],
        },
        contentContainerStyle,
      ]}
    >
      <View style={styles.maxWidthWrapper}>{children}</View>
    </ScrollView>
  ) : (
    <View
      style={[
        styles.fixedContent,
        { paddingHorizontal: theme.spacing.lg },
        contentContainerStyle,
      ]}
    >
      <View style={[styles.maxWidthWrapper, styles.flexOne]}>{children}</View>
    </View>
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.colors.background }, style]}
    >
      {inner}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 12,
  },
  fixedContent: {
    flex: 1,
    paddingTop: 12,
  },
  maxWidthWrapper: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  flexOne: {
    flex: 1,
  },
});

export default ScreenContainer;
