import { fireEvent, render, screen } from '@testing-library/react-native';

import { DateField } from '@/components/date-field';

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => {
    const { Text: MockText } = jest.requireActual('react-native');
    return <MockText>calendar</MockText>;
  },
  DateTimePickerAndroid: { open: jest.fn() },
}));

describe('DateField', () => {
  it('shows the date and opens the calendar when tapped', async () => {
    await render(
      <DateField value="2026-10-20" onChange={jest.fn()} accessibilityLabel="Next charge" />,
    );

    expect(screen.getByText('Tue, Oct 20, 2026')).toBeOnTheScreen();
    expect(screen.queryByText('calendar')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Next charge'));
    expect(screen.getByText('calendar')).toBeOnTheScreen();
    expect(screen.getByText('Done')).toBeOnTheScreen();
  });
});
