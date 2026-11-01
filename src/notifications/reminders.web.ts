import type { ReminderSettings } from '@/lib/reminders';
import type { Subscription } from '@/lib/subscription';

/** Local notifications are phone-only; the web preview skips them. */
export function syncReminders(_subs: Subscription[], _settings: ReminderSettings): Promise<void> {
  return Promise.resolve();
}
