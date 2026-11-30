import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeContext, createTheme } from '@/constants/theme';
import { useSettingsStore } from '@/services/settingsStore';
import { hydrateAppFromStorage } from '@/database/appHydration';
import { ensureAnonymousAuth } from '@/firebase';

export default function RootLayout() {
  const systemScheme = useColorScheme();
  const themeMode = useSettingsStore((s) => s.themeMode);

  const isDark =
    themeMode === 'dark' ||
    (themeMode === 'system' && systemScheme === 'dark');
  const theme = createTheme(isDark);

  useEffect(() => {
    hydrateAppFromStorage().catch((err) => {
      console.warn('[RootLayout] Failed to hydrate from storage:', err);
    });
    ensureAnonymousAuth().catch(() => {});
  }, []);

  return (
    <ThemeContext.Provider value={theme}>
      <SafeAreaProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: theme.colors.surface },
            headerTintColor: theme.colors.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="group/[id]"
            options={{
              title: 'Group Details',
            }}
          />
          <Stack.Screen
            name="group/join"
            options={{
              title: 'Join Group',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="expense/form"
            options={{
              title: 'Add Expense',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="expense/[id]"
            options={{
              title: 'Expense Details',
            }}
          />
          <Stack.Screen
            name="settlement/new"
            options={{
              title: 'Record Settlement',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="create-group"
            options={{
              title: 'New Group',
              presentation: 'modal',
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </ThemeContext.Provider>
  );
}
