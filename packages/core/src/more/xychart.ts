/** XY charts: `x-axis [jan, feb]`, `bar [5, 6]`, `line [4, 7]`. The drawing is one chart, with the names of its axes beside it. */
import { CHART, type Chart } from '../chart';
import { freshShape } from '../editor/newShapes';
import { quoted } from '../written/saying';
import { labelOf } from '../written/words';
import { aligned, chartOn, titleRow } from './chartRows';
import type { Kind, Row, Statement } from './kind';
import { drawnAs, foundIn, linesOf, listIn, type Found } from './lines';
import { NO_LOOK, sheetFor } from './sheet';

const HEADER = /^xychart(?:-beta)?(?:\s+(?:vertical|horizontal))?(?!\S)/iu;
const NUMBER = String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)`;
const TITLE = /^title\s+(?<label>\S.*)$/diu;
const AXIS = new RegExp(
  String.raw`^(?<axis>[xy])-axis(?:\s+(?<label>"[^"]*"|[^"[\]]*?))??(?:\s*\[(?<names>[^\]]*)\]|\s+(?<from>${NUMBER})\s*-->\s*(?<to>${NUMBER}))?$`,
  'diu',
);
const PLOT = /^(?<as>bar|line)\b\s*(?<label>"[^"]*"|[^"[\]]*?)\s*\[(?<values>[^\]]*)\]$/diu;
const VALUE = new RegExp(String.raw`^(?<value>${NUMBER})(?<label>\s*"[^"]*")?$`, 'u');
/** What can stand without quotes. */
const PLAIN = /^[\w+=*.&-]+(?: [\w+=*.&-]+)*$/u;
const [WIDE, HIGH, BESIDE] = [560, 340, 26];

const written = (value: string, old: string): string =>
  PLAIN.test(value) && !old.startsWith('"') ? value : quoted(value.replaceAll('\n', ' '));
const numbersIn = (chart: Chart | undefined, i: number): string =>
  (chart?.rows ?? []).map(({ values }) => String(values[i] ?? 0)).join(', ');
const namesIn = (chart: Chart | undefined): string =>
  JSON.stringify((chart?.rows ?? []).map(({ label }) => label));

type Plot = { readonly line: boolean; readonly label: string; readonly values: readonly number[] };

/** The numbers of a plot. What is written beside one of them stays there. */
function newNumbers(value: string, old: string): string {
  const before = listIn(old, [0, old.length]);
  return value
    .split(', ')
    .map((one, i) => {
      const was = VALUE.exec(before[i]?.said ?? '')?.groups;
      return Number(was?.['value']) === Number(one)
        ? (before[i]?.said ?? one)
        : `${one}${was?.['label'] ?? ''}`;
    })
    .join(', ');
}
function newNames(value: string, old: string): string {
  const before = listIn(old, [0, old.length]).map(({ said }) => said);
  const names: unknown = JSON.parse(value);
  return (Array.isArray(names) ? names : [])
    .map((name, i) => {
      const was = before[i] ?? '';
      return labelOf(was) === name ? was : written(String(name), was);
    })
    .join(', ');
}

export const XYCHART: Kind = {
  header: /^xychart(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, HEADER);
    const { draw, things } = sheetFor(home);
    const says: Statement[] = [{ at: head.at }];
    const plots: Plot[] = [];
    const labels = new Map<string, string>();
    let names: string[] | undefined;
    let range: readonly [number, number] | undefined;
    let first: number | undefined;
    const named = (id: string, found: Found): Statement[] => {
      const label = labelOf(found.words['label'] ?? '');
      if (label === '') return [];
      labels.set(id, label);
      const at = found.at('label');
      return [{ id, at, words: { label: at }, stays: '' }];
    };
    lines.forEach((line) => {
      const title = foundIn(line, TITLE);
      if (title !== undefined) {
        labels.set('title', labelOf(title.words['label'] ?? ''));
        says.push({ id: 'title', at: line.at, words: { title: title.at('label') } });
        return;
      }
      const axis = foundIn(line, AXIS);
      if (axis !== undefined) {
        const { words, at } = axis;
        const isAcross = words['axis']?.toLowerCase() === 'x';
        const own = named(`${isAcross ? 'x' : 'y'} axis`, axis);
        if (words['names'] !== undefined) {
          if (!isAcross) throw wrong(line);
          names = listIn(words['names'], [0, 0]).map(({ said }) => labelOf(said));
          own.push({ id: 'names', at: at('names'), words: { names: at('names') }, stays: '' });
        } else if (words['from'] !== undefined) {
          const ends = [Number(words['from']), Number(words['to'])] as const;
          if (isAcross) first = ends[0];
          else range = ends;
          if (isAcross) labels.set('last', String(ends[1]));
        }
        says.push(...own);
        return;
      }
      const plot = foundIn(line, PLOT);
      if (plot === undefined) throw wrong(line);
      const { words, at } = plot;
      const values = listIn(words['values'] ?? '', [0, 0]).map(({ said }) => {
        const value = VALUE.exec(said)?.groups?.['value'];
        if (value === undefined) throw wrong(line);
        return Number(value);
      });
      says.push({
        id: `plot ${String(plots.length)}`,
        at: line.at,
        isNode: true,
        words: { values: at('values'), ...(words['label'] === '' ? {} : { label: at('label') }) },
      });
      plots.push({
        line: words['as']?.toLowerCase() === 'line',
        label: labelOf(words['label'] ?? ''),
        values,
      });
    });
    if (plots.length === 0) return { things, says };
    const count = names?.length ?? Math.max(...plots.map(({ values }) => values.length));
    const last = Number(labels.get('last') ?? count);
    const step = first === undefined ? 1 : (last - first) / Math.max(1, count - 1);
    const lies = /horizontal/iu.test(head.said);
    const isLines = plots.every(({ line }) => line);
    const series = plots.map(({ label }) => label);
    const left = labels.has(lies ? 'x axis' : 'y axis') ? BESIDE : 0;
    const box = { x: left, y: 0, width: WIDE, height: HIGH };
    const shape = draw(CHART, CHART, box, labels.get('title') ?? '');
    const { look, textLook } = freshShape(CHART, shape.id, box);
    const mixed = plots.flatMap(({ line }, i) => (line ? [i] : []));
    things[0] = {
      ...shape,
      look,
      textLook: { ...textLook, size: 13 },
      chart: {
        as: lies ? 'bar' : isLines ? 'line' : 'column',
        series,
        rows: Array.from({ length: count }, (_, row) => ({
          label: names?.[row] ?? String(Number(((first ?? 1) + row * step).toPrecision(6))),
          values: plots.map(({ values }) => values[row]),
        })),
        ...(mixed.length === 0 || (isLines && !lies) ? {} : { lines: mixed }),
        ...(range === undefined ? {} : { range }),
      },
    };
    const ids = new Map<string, string>();
    const beside = (id: string, isLeft: boolean): void => {
      const label = labels.get(id);
      if (label === undefined) return;
      const place = isLeft
        ? { x: 0, y: 0, width: BESIDE, height: HIGH }
        : { x: left, y: HIGH, width: WIDE, height: BESIDE };
      const sideText = {
        align: 'center',
        valign: 'middle',
        wraps: false,
        sideways: isLeft,
      } as const;
      ids.set(id, draw(id, 'text', place, label, { look: NO_LOOK, text: sideText }).id);
    };
    beside('x axis', lies);
    beside('y axis', !lies);
    return {
      things,
      says: drawnAs(says, ids),
    };
  },
  write(field, value, old) {
    if (field === 'values') return newNumbers(value, old);
    if (field === 'names') return newNames(value, old);
    return value === '' ? undefined : written(value, old);
  },
  rows(was, now) {
    const [old, own] = [chartOn(was), chartOn(now)];
    if (old === undefined || own === undefined) return [];
    const like = aligned(old.series, own.series);
    const [names, next] = [namesIn(old), namesIn(own)];
    return [
      ...titleRow(was, now, (title) => written(title, '')),
      {
        id: 'names',
        like: 'names',
        was: { names },
        values: { names: next },
        raw: names === next ? undefined : `x-axis [${newNames(next, '')}]`,
      },
      ...own.series.map((label, i): Row => {
        const id = `plot ${String(i)}`;
        const [before, values] = [like[i], { label, values: numbersIn(own, i) }];
        if (before === undefined) {
          const word = own.as === 'line' || own.lines?.includes(i) === true ? 'line' : 'bar';
          const name = label === '' ? '' : `${written(label, '')} `;
          return { id, values, raw: `${word} ${name}[${values.values}]` };
        }
        const said = { label: old.series[before] ?? '', values: numbersIn(old, before) };
        return { id, like: `plot ${String(before)}`, was: said, values };
      }),
    ];
  },
  isPlotted: true,
};
