import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { notifyChanged } from '@/db/changes';
import { useQuery, type Query } from '@/hooks/use-query';

const db = {};
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => db }));

function Show({ query, id }: { query: Query<string>; id: string }) {
  return <Text testID={id}>{useQuery(query) ?? 'loading'}</Text>;
}

function counter(key: string, topics: Query<string>['topics']) {
  let reads = 0;
  const query: Query<string> = {
    key,
    topics,
    load: async () => `${key} ${(reads += 1)}`,
  };
  return { query, reads: () => reads };
}

const text = (id: string) => screen.getByTestId(id).props.children;

describe('useQuery', () => {
  it('reads once for every screen showing the same query', async () => {
    const { query, reads } = counter('shared', ['subscriptions']);
    await render(
      <>
        <Show query={query} id="a" />
        <Show query={query} id="b" />
      </>,
    );
    expect(text('a')).toBe('shared 1');
    expect(text('b')).toBe('shared 1');
    expect(reads()).toBe(1);
  });

  it('reads again only after a write to one of its topics', async () => {
    const subs = counter('subs', ['subscriptions']);
    const rates = counter('rates', ['rates']);
    await render(
      <>
        <Show query={subs.query} id="subs" />
        <Show query={rates.query} id="rates" />
      </>,
    );
    await act(async () => notifyChanged('rates'));
    expect(text('subs')).toBe('subs 1');
    expect(text('rates')).toBe('rates 2');

    // No topics means everything changed, as after restoring a backup.
    await act(async () => notifyChanged());
    expect(text('subs')).toBe('subs 2');
    expect(text('rates')).toBe('rates 3');
  });

  it('stops reading once no screen shows it, and starts fresh for the next one', async () => {
    const { query, reads } = counter('gone', ['settings']);
    const first = await render(<Show query={query} id="a" />);
    await first.unmount();
    await act(async () => notifyChanged('settings'));
    expect(reads()).toBe(1);

    await render(<Show query={query} id="b" />);
    expect(text('b')).toBe('gone 2');
  });
});
