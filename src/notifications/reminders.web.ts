import type { ReminderSettings } from '@/lib/reminders';
import type { Subscription } from '@/lib/subscription';

/** Local notifications are phone-only; the web preview skips them. */
export function syncReminders(
  _subs: Subscription[],
  _settings: ReminderSettings,
  _done: string[] = [],
): Promise<void> {
  return Promise.resolve();
}

export function tidyShownReminders(_done: ReadonlySet<string>): Promise<void> {
  return Promise.resolve();
}
