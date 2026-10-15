import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { parseDateString, toDateString } from '@/lib/subscription';

type DateFieldProps = {
  /** `YYYY-MM-DD` */
  value: string;
  onChange: (value: string) => void;
  accessibilityLabel?: string;
};

/** Native compact date picker (SwiftUI on iOS, Compose on Android). */
export function DateField({ value, onChange }: DateFieldProps) {
  return (
    <DateTimePicker
      value={parseDateString(value) ?? new Date()}
      mode="date"
      display="compact"
      onValueChange={(_event, date) => onChange(toDateString(date))}
    />
  );
}
