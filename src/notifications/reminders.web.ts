import type { Subscription } from '@/lib/subscription';

/** Local notifications are phone-only; the web preview skips them. */
export function syncReminders(_subs: Subscription[]): Promise<void> {
  return Promise.resolve();
}
