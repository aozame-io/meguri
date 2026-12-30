/** Days of the calendar, as `2027-01-31`: they can be compared as they are, and no time zone moves them. */
import { narrow } from './wide';

const DAY = 86_400_000;

/** A day as a person or Excel writes it. Nothing for one that is not in the calendar. */
export function dayIn(text: string): string | undefined {
  const { y, m, d } =
    /^(?<y>\d{4})[-/.年](?<m>\d{1,2})[-/.月](?<d>\d{1,2})日?$/u.exec(narrow(text).trim())?.groups ??
    {};
  if (y === undefined || m === undefined || d === undefined) return undefined;
  const day = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const time = Date.parse(day);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(day) ? day : undefined;
}
/** How many days there are from one to the other, with both of them. */
export const daysFrom = (from: string, to: string): number =>
  Math.max(Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1, 0);

/** The day that it is where the reader is. */
export function today(now = new Date()): string {
  const [y, m, d] = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(String);
  return `${y ?? ''}-${m?.padStart(2, '0') ?? ''}-${d?.padStart(2, '0') ?? ''}`;
}
