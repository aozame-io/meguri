/** Pie charts: `"Dogs" : 386`. The drawing is one chart, whose table can be changed. */
import { CHART, numberIn, type Chart } from '../chart';
import { freshShape } from '../editor/newShapes';
import { quoted, spelledOpen } from '../written/saying';
import { labelOf } from '../written/words';
import { aligned, chartOn, titleRow } from './chartRows';
import type { Kind, Row, Statement } from './kind';
import { foundIn, linesOf } from './lines';
import { sheetFor } from './sheet';

const HEADER = /^pie(?:[^\S\n]+showData)?(?!\S)/u;
const SLICE = /^(?<label>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*:\s*(?<value>\d+(?:\.\d+)?)$/du;
const TITLE = /^title(?:\s+(?<label>.*))?$/du;
const titleOf = (label: string): string => spelledOpen(label, /(?!)/gu);
const [WIDE, HIGH] = [420, 320];

const saidIn = (label: string): string =>
  labelOf(`"${label.slice(1, -1).replaceAll(/\\(?<sign>.)/gu, '$<sign>')}"`);
const rowsOf = (chart: Chart | undefined) =>
  (chart?.rows ?? []).map(({ label, values: [value] }) => ({
    label,
    value: value === undefined || value < 0 ? undefined : String(value),
  }));

export const PIE: Kind = {
  header: /^pie\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, HEADER);
    const { draw, things } = sheetFor(home);
    const says: Statement[] = [{ at: head.at }];
    const rows = new Map<string, number>();
    const sizes: { at: number; label: string }[] = [];
    let title = '';
    lines.forEach((line) => {
      const named = foundIn(line, TITLE);
      if (named !== undefined) {
        title = labelOf(named.words['label'] ?? '');
        says.push({ id: 'title', at: line.at, words: { title: named.at('label') } });
        return;
      }
      const slice = foundIn(line, SLICE);
      if (slice === undefined) throw wrong(line);
      const label = saidIn(slice.words['label'] ?? '');
      // One that is there twice counts once
      if (rows.has(label)) says.push({ at: line.at });
      else {
        rows.set(label, Number(slice.words['value']));
        sizes.push({ at: says.length, label });
        says.push({
          id: `slice ${label}`,
          at: line.at,
          isNode: true,
          words: { label: slice.at('label'), value: slice.at('value') },
        });
      }
    });
    if (rows.size === 0) return { things, says };
    const shape = draw(CHART, CHART, { x: 0, y: 0, width: WIDE, height: HIGH }, title, {
      change: {},
    });
    const { look, textLook } = freshShape(CHART, shape.id, shape.box);
    things[0] = {
      ...shape,
      look,
      textLook: { ...textLook, size: 14 },
      chart: {
        as: 'pie',
        series: [''],
        rows: [...rows].map(([label, value]) => ({ label, values: [value] })),
        numbers: true,
      },
    };
    return { things, says };
  },
  write(field, value) {
    if (field === 'value') return value;
    return field === 'label' ? quoted(value) : titleOf(value);
  },
  rows(was, now) {
    const [old, own] = [rowsOf(chartOn(was)), rowsOf(chartOn(now))];
    const like = aligned(
      old.map(({ label }) => label),
      own.map(({ label }) => label),
    );
    return [
      ...titleRow(was, now, titleOf),
      ...own.flatMap(({ label, value }, i): Row[] => {
        const before = old[like[i] ?? -1];
        const values = { label, ...(value === undefined ? {} : { value }) };
        if (before !== undefined)
          return [
            {
              id: `slice ${String(i)}`,
              like: `slice ${before.label}`,
              was: { label: before.label, value: before.value ?? '' },
              values,
            },
          ];
        return value === undefined || numberIn(value) === undefined
          ? []
          : [{ id: `slice ${String(i)}`, values, raw: `${quoted(label)} : ${value}` }];
      }),
    ];
  },
  isPlotted: true,
};
