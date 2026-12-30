/** The scale over a Gantt chart: from which time to which each of its parts goes, and what stands on it. */
import { axisText, DAY, HOUR, MINUTE, SECOND, weekdayOf } from './planDates';

/** A date has to have room on its part. */
const ROOM = 64;
/** A step that the text asks for may be narrower than that, but is still to be told from the next one. */
const LEAST = 12;
type Step = { readonly unit: 'month' | 'time'; readonly count: number };
const long = ({ unit, count }: Step): number => count * (unit === 'month' ? 30 * DAY : 1);
const STEPS: readonly Step[] = [
  ...[1, 10, 100].map((count): Step => ({ unit: 'time', count })),
  ...[1, 5, 15, 30].map((count): Step => ({ unit: 'time', count: count * SECOND })),
  ...[1, 5, 15, 30].map((count): Step => ({ unit: 'time', count: count * MINUTE })),
  ...[1, 3, 6, 12].map((count): Step => ({ unit: 'time', count: count * HOUR })),
  ...[1, 2, 7, 14].map((count): Step => ({ unit: 'time', count: count * DAY })),
  ...[1, 3, 6, 12, 24, 60, 120, 600].map((count): Step => ({ unit: 'month', count })),
];
const UNITS: Readonly<Record<string, Step>> = {
  millisecond: { unit: 'time', count: 1 },
  second: { unit: 'time', count: SECOND },
  minute: { unit: 'time', count: MINUTE },
  hour: { unit: 'time', count: HOUR },
  day: { unit: 'time', count: DAY },
  week: { unit: 'time', count: 7 * DAY },
  month: { unit: 'month', count: 1 },
};
const asked = (every: string | undefined): Step | undefined => {
  const { count = '', unit = '' } =
    /^(?<count>[1-9]\d*)(?<unit>millisecond|second|minute|hour|day|week|month)$/u.exec(every ?? '')
      ?.groups ?? {};
  const step = UNITS[unit];
  return step && { ...step, count: step.count * Number(count) };
};

/** The first beginning of such a step at that time or later. Weeks begin on Sunday. */
function firstOf({ unit, count }: Step, time: number): number {
  if (unit === 'month') {
    const date = new Date(time);
    const all = date.getUTCFullYear() * 12 + date.getUTCMonth();
    const at = Math.ceil(all / count) * count;
    const found = Date.UTC(2000, at - 2000 * 12);
    return found >= time ? found : Date.UTC(2000, at + count - 2000 * 12);
  }
  if (count % (7 * DAY) === 0) {
    const day = Math.ceil(time / DAY) * DAY;
    return day + ((7 - weekdayOf(day)) % 7) * DAY;
  }
  return Math.ceil(time / count) * count;
}
const after = ({ unit, count }: Step, time: number): number => {
  if (unit === 'time') return time + count;
  const date = new Date(time);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count);
};

export type Tick = { readonly from: number; readonly to: number; readonly label: string };
/** `wide` is how many pixels a millisecond has. */
export function ticksFor(
  { from, to }: { from: number; to: number },
  wide: number,
  { axis, every }: { axis: string | undefined; every: string | undefined },
): Tick[] {
  const own = asked(every);
  const step =
    (own !== undefined && long(own) * wide >= LEAST ? own : undefined) ??
    STEPS.find((one) => long(one) * wide >= ROOM) ??
    STEPS.at(-1);
  if (step === undefined) return [];
  const edges = [from];
  let next = firstOf(step, from);
  // oxlint-disable-next-line no-restricted-syntax -- months are not all as long as each other, so each comes from the one before
  while (next < to) {
    if (next > from) edges.push(next);
    next = after(step, next);
  }
  const isInDay = step.unit === 'time' && step.count % DAY !== 0;
  const format = axis ?? (isInDay ? (to - from > DAY ? '%m/%d %H:%M' : '%H:%M') : '%Y-%m-%d');
  return edges.map((edge, i) => ({
    from: edge,
    to: edges[i + 1] ?? to,
    label: axisText(format, edge),
  }));
}
