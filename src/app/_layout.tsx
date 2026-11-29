import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { useColorScheme } from 'react-native';

import { DATABASE_NAME, migrateDbIfNeeded } from '@/db/migrations';
import { useLiveRateSync } from '@/hooks/use-live-rate-sync';
import { useReminderSync } from '@/hooks/use-reminder-sync';
import { useReminderTap } from '@/hooks/use-reminder-tap';
import { useScheduledPlans } from '@/hooks/use-scheduled-plans';

/** Renders nothing; lives inside the database provider so it can read subscriptions. */
function BackgroundSync() {
  useScheduledPlans();
  useReminderSync();
  useReminderTap();
  useLiveRateSync();
  return null;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
        <BackgroundSync />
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
