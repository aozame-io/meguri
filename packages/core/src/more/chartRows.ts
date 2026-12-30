/** The rows and the series of a chart, told apart from those that it had before. */
import { CHART, type Chart } from '../chart';
import type { Row } from './kind';
import { labelIn, type Side } from './side';

export const chartOn = (side: Side): Chart | undefined => side.named(CHART)?.chart;

/** The title of the chart. Without words it has no statement. */
export function titleRow(was: Side, now: Side, write: (title: string) => string): Row[] {
  const [before, title] = [was, now].map((side) => {
    const shape = side.named(CHART);
    return shape === undefined ? '' : labelIn(shape);
  });
  if (title === undefined || title === '') return [];
  return [
    {
      id: 'title',
      like: 'title',
      was: { title: before ?? '' },
      values: { title },
      raw: `title ${write(title)}`,
    },
  ];
}

/** Which of the old ones each of the new ones was: the one with its name, or else the one in its place. */
export function aligned(old: readonly string[], now: readonly string[]): (number | undefined)[] {
  const left = new Set(old.keys());
  const byName = now.map((name) => {
    const found = [...left].find((i) => old[i] === name);
    if (found !== undefined) left.delete(found);
    return found;
  });
  return byName.map((found, i) => {
    if (found !== undefined) return found;
    const isSame = old.length === now.length && left.has(i);
    if (isSame) left.delete(i);
    return isSame ? i : undefined;
  });
}
