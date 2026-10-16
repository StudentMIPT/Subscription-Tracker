import { EmptyState } from '@/components/empty-state';
import { strings } from '@/i18n/en';

export default function AnalyticsScreen() {
  return <EmptyState title={strings.analytics.title} message={strings.analytics.message} />;
}
