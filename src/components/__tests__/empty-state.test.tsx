import { render, screen } from '@testing-library/react-native';

import { EmptyState } from '@/components/empty-state';

describe('EmptyState', () => {
  it('shows the title and message', async () => {
    await render(<EmptyState title="Subscriptions" message="No subscriptions yet." />);

    expect(screen.getByText('Subscriptions')).toBeOnTheScreen();
    expect(screen.getByText('No subscriptions yet.')).toBeOnTheScreen();
  });
});
