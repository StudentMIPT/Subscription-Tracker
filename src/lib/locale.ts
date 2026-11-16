/**
 * Dates and numbers in the phone's format. The words stay English (the UI is English for now), but
 * the order of day and month, the decimal and thousands separators and the 12- or 24-hour clock
 * follow the phone's Language & Region settings.
 */
import { getCalendars, getLocales } from 'expo-localization';

export type FormatPrefs = {
  /** 16 Nov 2026 rather than Nov 16, 2026. */
  dayFirst: boolean;
  /** The decimal separator, like "." or ",". */
  decimal: string;
  /** The thousands separator, like ",", "." or a space. */
  group: string;
  /** 9:00 PM rather than 21:00. */
  hour12: boolean;
};

/** US-style formats: what the app showed before it followed the phone, and what tests expect. */
export const US_FORMAT: FormatPrefs = { dayFirst: false, decimal: '.', group: ',', hour12: true };

/** Regions that write the month before the day. Everywhere else the day comes first. */
const MONTH_FIRST_REGIONS = new Set([
  'US',
  'CA',
  'PH',
  'FM',
  'MH',
  'PW',
  'GU',
  'AS',
  'MP',
  'PR',
  'VI',
  'UM',
]);

/** Reads the phone's settings; anything it doesn't say stays US style. */
export function devicePrefs(): FormatPrefs {
  try {
    const locale = getLocales()[0];
    const calendar = getCalendars()[0];
    const region = (locale?.regionCode ?? locale?.languageRegionCode ?? 'US').toUpperCase();
    const decimal = locale?.decimalSeparator || US_FORMAT.decimal;
    let group = locale?.digitGroupingSeparator ?? US_FORMAT.group;
    // A thousands separator equal to the decimal one would make numbers unreadable.
    if (group === decimal) group = decimal === ',' ? '.' : ',';
    return {
      dayFirst: !MONTH_FIRST_REGIONS.has(region),
      decimal,
      group,
      hour12: calendar?.uses24hourClock == null ? US_FORMAT.hour12 : !calendar.uses24hourClock,
    };
  } catch {
    return US_FORMAT;
  }
}

let prefs: FormatPrefs = devicePrefs();

/** The formats in use. */
export function formatPrefs(): FormatPrefs {
  return prefs;
}

/** Overrides the formats, for tests. */
export function setFormatPrefs(next: FormatPrefs): void {
  prefs = next;
}

/**
 * A number formatted US style (1,234.56) rewritten with the phone's separators (1 234,56 or
 * 1.234,56). Other characters, like a currency sign or code, are left as they are.
 */
export function localizeNumber(text: string): string {
  const { decimal, group } = prefs;
  if (decimal === '.' && group === ',') return text;
  return text.replace(/[.,]/g, (char) => (char === '.' ? decimal : group));
}

export type DateParts = {
  weekday?: 'short' | 'narrow';
  /** Show the day of the month. Default true when there is no weekday-only format. */
  day?: boolean;
  month?: 'short' | 'long';
  year?: boolean;
};

function englishPart(date: Date, options: Intl.DateTimeFormatOptions): string {
  return date.toLocaleDateString('en-US', options);
}

/**
 * The date in English words, in the phone's order: "Mon, Nov 16, 2026" or "Mon 16 Nov 2026".
 * Leave out a part by leaving out its option.
 */
export function formatDate(date: Date, parts: DateParts): string {
  const weekday = parts.weekday ? englishPart(date, { weekday: parts.weekday }) : null;
  const month = parts.month ? englishPart(date, { month: parts.month }) : null;
  const day = parts.day ? String(date.getDate()) : null;
  const year = parts.year ? String(date.getFullYear()) : null;

  if (prefs.dayFirst) {
    return [weekday, day, month, year].filter(Boolean).join(' ');
  }
  const monthDay = [month, day].filter(Boolean).join(' ');
  const main = [monthDay || null, year].filter(Boolean).join(day && year ? ', ' : ' ');
  return [weekday, main || null].filter(Boolean).join(', ');
}

/** The time of day, like 9:00 AM or 09:00. */
export function formatTime(hour: number, minute: number): string {
  const mm = String(minute).padStart(2, '0');
  if (!prefs.hour12) return `${String(hour).padStart(2, '0')}:${mm}`;
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${mm} ${hour < 12 ? 'AM' : 'PM'}`;
}
