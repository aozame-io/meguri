/** The numbers beside a chart: how far they go, and how they are written. */
import type { Chart } from '../chart';

const WRITTEN = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });
/** The same in every country, as the rest of a drawing is. */
export const numberText = (value: number): string => WRITTEN.format(value);

const sum = (some: readonly number[]): number => some.reduce((all, one) => all + one, 0);
/** How far the numbers of a chart go. 0 is always among them, so that lengths can be compared, unless the chart says it. */
export function rangeOf({ rows, stacked, as, range }: Chart): readonly [number, number] {
  if (range !== undefined) return range;
  const isStacked = stacked === true && as !== 'line';
  const ends = rows.flatMap(({ values }) => {
    const known = values.filter((value) => value !== undefined);
    if (!isStacked) return known;
    return [sum(known.filter((one) => one > 0)), sum(known.filter((one) => one < 0))];
  });
  return ends.reduce<[number, number]>(
    ([low, high], end) => [Math.min(low, end), Math.max(high, end)],
    [0, 0],
  );
}

/** About how many steps there are. */
const STEPS = 5;
/** Round numbers from the least to the most. */
export function ticksOf([low, high]: readonly [number, number]): number[] {
  const far = high - low;
  // Less than that is no difference that a drawing can show
  if (far < 1e-12) return [0, 1];
  const rough = far / STEPS;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5].find((one) => one * power >= rough * 0.999) ?? 10) * power;
  const [first, last] = [Math.floor(low / step + 1e-9), Math.ceil(high / step - 1e-9)];
  return Array.from({ length: last - first + 1 }, (_, i) =>
    // Not 0.30000000000000004
    Number(((first + i) * step).toPrecision(12)),
  );
}
