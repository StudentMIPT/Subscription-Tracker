import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { useColorScheme } from 'react-native';

import { DATABASE_NAME, migrateDbIfNeeded } from '@/db/migrations';
import { useReminderSync } from '@/hooks/use-reminder-sync';

/** Renders nothing; lives inside the database provider so it can read subscriptions. */
function ReminderSync() {
  useReminderSync();
  return null;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
        <ReminderSync />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="subscription/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="subscription/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="subscription/change-plan" options={{ presentation: 'modal' }} />
        </Stack>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
