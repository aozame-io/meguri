/** Treemaps: names within names, and how large each of them is. */
import type { Box } from '../canvas/geometry';
import { quoted } from '../written/saying';
import { classes } from '../written/words';
import type { Kind, Statement } from './kind';
import { counted, foundIn, linesOf } from './lines';
import { colorsAt, sheetFor, titled } from './sheet';
import { labelIn } from './side';
import { shows, titleIn, titleSaid, unquoted, type Title } from './titles';

const ROW =
  /^(?<label>"[^"]*"|'[^']*')(?:\s*[:,]\s*(?<value>[\d.,_]*\d[\d.,_]*))?\s*(?::::\s*(?<worn>\w+))?$/du;
const CLASS = /^classDef\s/u;
const [WIDE, HIGH, HEAD, PAD] = [640, 420, 24, 4];
const NUMBER = /^\d+(?:[.,]\d+)*$/u;

type Item = {
  readonly at: number;
  readonly key: string;
  readonly label: string;
  /** As it is written. Nothing for a section. */
  readonly value: string | undefined;
  readonly indent: number;
  readonly inner: Item[];
};
const numberOf = (value: string): number => {
  const number = Number.parseFloat(value.replaceAll(',', ''));
  return Number.isFinite(number) ? number : 0;
};
const sizeOf = ({ value, inner }: Item): number =>
  value === undefined ? inner.reduce((sum, one) => sum + sizeOf(one), 0) : numberOf(value);

/** Boxes with the areas of the sizes, as square as they get. */
function boxesIn(box: Box, sizes: readonly number[]): Box[] {
  const [first] = sizes;
  if (first === undefined) return [];
  const sum = sizes.reduce((all, one) => all + one, 0);
  const isWide = box.width >= box.height;
  const [long, short] = isWide ? [box.width, box.height] : [box.height, box.width];
  /** How far from a square the worst of the first ones gets when they share a row. */
  const worst = (count: number): number => {
    const row = sizes.slice(0, count);
    const own = row.reduce((all, one) => all + one, 0);
    const deep = (long * own) / sum;
    return Math.max(
      ...row.map((one) => {
        const high = (short * one) / own;
        return Math.max(deep / high, high / deep);
      }),
    );
  };
  const counts = sizes.map((_, i) => i + 1);
  const count = counts.find((one) => one === sizes.length || worst(one + 1) > worst(one)) ?? 1;
  const row = sizes.slice(0, count);
  const own = row.reduce((all, one) => all + one, 0);
  const deep = count === sizes.length ? long : (long * own) / sum;
  let from = 0;
  const boxes = row.map((one) => {
    const high = (short * one) / own;
    const place = isWide
      ? { x: box.x, y: box.y + from, width: deep, height: high }
      : { x: box.x + from, y: box.y, width: high, height: deep };
    from += high;
    return place;
  });
  const rest = isWide
    ? { ...box, x: box.x + deep, width: box.width - deep }
    : { ...box, y: box.y + deep, height: box.height - deep };
  return [...boxes, ...boxesIn(rest, sizes.slice(count))];
}
/** The name, and the number in the last line. */
function partsOf(label: string): { label: string; value: string | undefined } {
  const lines = label.split('\n');
  const last = lines.at(-1)?.replaceAll(/\s/gu, '') ?? '';
  return lines.length > 1 && NUMBER.test(last)
    ? { label: lines.slice(0, -1).join('\n'), value: last }
    : { label, value: undefined };
}

/** A small one has small letters, so that both lines are in it. */
const sizeIn = ({ width, height }: Box): number =>
  Math.max(5, Math.min(width < 60 ? 9 : 12, Math.floor(height / 2.6)));

export const TREEMAP: Kind = {
  header: /^treemap(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^treemap(?:-beta)?(?!\S)/iu);
    const sheet = sheetFor(home);
    const { draw, things } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const root: Item = { at: -1, key: '', label: '', value: undefined, indent: -1, inner: [] };
    const above: Item[] = [root];
    const worn = classes();
    const all = new Set<string>();
    const nameOf = counted();
    let title: Title | undefined;
    lines.forEach((line) => {
      const named = titleIn(line, says);
      if (named !== undefined) {
        title = named;
        return;
      }
      if (CLASS.test(line.said) && worn.read(line.said)) {
        says.push({ at: line.at });
        return;
      }
      const row = foundIn(line, ROW);
      if (row === undefined) throw wrong(line);
      const { words, at } = row;
      const label = unquoted(words['label'] ?? '');
      const own = {
        at: says.length,
        key: nameOf(label),
        label,
        value: words['value'],
        indent: line.indent ?? 0,
        inner: [],
      };
      const outer =
        above.findLast(({ indent, value }) => indent < own.indent && value === undefined) ?? root;
      above.splice(above.indexOf(outer) + 1);
      outer.inner.push(own);
      above.push(own);
      all.add(own.key);
      worn.wear(own.key, words['worn'] ?? '');
      says.push({
        at: line.at,
        isNode: true,
        words: { label: at('label'), ...(own.value === undefined ? {} : { value: at('value') }) },
      });
    });
    const looks = worn.looksOf(all);
    const { top, shape } = titled(sheet, title?.label, WIDE);
    if (shape !== undefined) shows(says, title?.at, shape.id);
    const lay = (
      { inner }: Item,
      box: Box,
      parent: ReturnType<typeof draw> | undefined,
      color: number,
    ): void => {
      const sum = inner.reduce((sizes, one) => sizes + sizeOf(one), 0);
      // What is nothing yet can still be seen
      const least = sum === 0 ? 1 : sum / 60;
      const sorted = inner
        .map((one) => ({ one, size: Math.max(least, sizeOf(one)) }))
        .toSorted((a, b) => b.size - a.size);
      const boxes = boxesIn(
        box,
        sorted.map(({ size }) => size),
      );
      sorted.forEach(({ one }, i) => {
        const own = parent === undefined ? inner.indexOf(one) : color;
        const { fill, stroke } = colorsAt(own);
        const place = boxes[i] ?? box;
        const isSection = one.value === undefined;
        const drawn = draw(
          one.key,
          isSection ? 'swimlane' : 'rectangle',
          place,
          isSection ? one.label : `${one.label}\n${one.value}`,
          {
            look: { fill, stroke: isSection ? stroke : '#ffffff', ...looks.get(one.key) },
            parent,
            text: { bold: isSection, size: isSection ? 12 : sizeIn(place) },
            ...(isSection ? { change: { params: { startSize: HEAD }, foldable: false } } : {}),
          },
        );
        shows(says, one.at, drawn.id, parent?.id);
        if (!isSection) return;
        const room = {
          x: place.x + PAD,
          y: place.y + HEAD,
          width: Math.max(8, place.width - 2 * PAD),
          height: Math.max(8, place.height - HEAD - PAD),
        };
        lay(one, room, drawn, own);
      });
    };
    lay(root, { x: 0, y: top, width: WIDE, height: HIGH }, undefined, 0);
    return { things, says };
  },
  valuesOf(thing) {
    const { label, value } = partsOf(labelIn(thing));
    return { title: labelIn(thing), label, ...(value === undefined ? {} : { value }) };
  },
  write(field, value) {
    if (field === 'title') return titleSaid(value);
    return field === 'label' ? quoted(value) : value;
  },
  anew({ thing, label }) {
    if (thing.kind !== 'shape' || thing.shape === 'text') return undefined;
    if (thing.container) return quoted(label);
    const own = partsOf(label);
    return `${quoted(own.label)}: ${own.value ?? '10'}`;
  },
  isIndented: true,
  isPlotted: true,
};
