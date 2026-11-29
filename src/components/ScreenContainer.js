import {
  ScrollView,
  KeyboardAvoidingView,
  StyleSheet,
  View,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/constants/theme';

/**
 * Responsive screen wrapper with safe-area insets and optional scrolling.
 * Constrains content width on larger Android tablets for clean readability.
 * Supports keyboard avoidance when keyboardAware prop is true.
 */
export function ScreenContainer({
  children,
  scrollable = false,
  contentContainerStyle,
  style,
  keyboardAware = false,
}) {
  const theme = useTheme();
  const isAndroid = Platform.OS === 'android';

  const adjustInset = isAndroid ? 16 : 0;

  const inner = scrollable ? (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={adjustInset}
      style={{ flex: 1 }}
    >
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
    </KeyboardAvoidingView>
  ) : (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={adjustInset}
      style={{ flex: 1 }}
    >
      <View
        style={[
          styles.fixedContent,
          { paddingHorizontal: theme.spacing.lg },
          contentContainerStyle,
        ]}
      >
        <View style={[styles.maxWidthWrapper, styles.flexOne]}>{children}</View>
      </View>
    </KeyboardAvoidingView>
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
