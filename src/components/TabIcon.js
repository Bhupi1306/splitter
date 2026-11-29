import { StyleSheet, Text, View } from 'react-native';

const TAB_SYMBOLS = {
  home: '⌂',
  groups: '◫',
  activity: '☰',
  settings: '⚙',
};

/**
 * Minimal, dependency-free tab icon for Expo Router bottom tabs.
 */
export function TabIcon({ name, color, focused }) {
  return (
    <View style={styles.wrapper}>
      <Text
        style={[
          styles.symbol,
          { color, opacity: focused ? 1 : 0.75 },
        ]}
      >
        {TAB_SYMBOLS[name] ?? '•'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
  },
  symbol: {
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 22,
  },
});

export default TabIcon;
