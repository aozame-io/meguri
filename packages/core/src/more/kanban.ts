/** Boards: columns, and cards further in below them. A card that is dragged to another column gets another place in the text. */
import type { Color } from '../brands';
import { quoted } from '../written/saying';
import { labelOf } from '../written/words';
import { cardHigh, COLUMN, columnOn, GAP, headHigh, orderBy, PAD } from './board';
import type { Kind, Statement } from './kind';
import { counted, foundIn, linesOf } from './lines';
import { colorsAt, NO_LOOK, sheetFor } from './sheet';
import { labelIn } from './side';

const ITEM =
  /^(?<name>[^()[\]{}@"]+)?(?:(?:\[|\(\(|\(-|\(|\{\{|\)\)|-\)|\))(?<label>\s*"[^"]*"\s*|[^)\](}"]+)(?:\]|\)\)|\)|\}\}|\(\(|\(-|-\)|\())?\s*(?<more>(?:@\{[\s\S]*\})*)$/du;
/** What can stand without brackets, or without quotes in them. */
const PLAIN = /^[\p{L}\p{N}](?:[\p{L}\p{N} .,!?'/:;+*=-]*[\p{L}\p{N}.,!?'/+*=])?$/u;
const META = 18;
const PRIORITIES: Readonly<Record<string, Color>> = {
  'very high': '#c0303d',
  high: '#d97706',
  low: '#1f5fbf',
  'very low': '#7b8794',
};
/** `@{ assigned: 'knsv', ticket: MC-2037 }`, over one line or several. */
const saidIn = (more: string): Map<string, string> =>
  new Map(
    [
      ...more.matchAll(
        /(?<name>[\w-]+)\s*:\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)'|(?<plain>[^,}\n]*))/gu,
      ),
    ].map(({ groups = {} }) => [
      (groups['name'] ?? '').toLowerCase(),
      (groups['double'] ?? groups['single'] ?? groups['plain'] ?? '').trim(),
    ]),
  );

const metaOf = (more: ReadonlyMap<string, string>): string =>
  ['ticket', 'assigned', 'priority'].flatMap((name) => more.get(name) ?? []).join(' · ');

type Card = {
  readonly at: number;
  readonly key: string;
  readonly label: string;
  more: Map<string, string>;
};
type Column = Card & { readonly cards: Card[] };

export const KANBAN: Kind = {
  header: /^kanban\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^kanban\b/iu, { block: ['@{', '}'] });
    const sheet = sheetFor(home);
    const { draw, things } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const columns: Column[] = [];
    const nameOf = counted();
    const first = lines[0]?.indent ?? 0;
    lines.forEach((line) => {
      const last = says.at(-1);
      // It says more about the one above it, and goes where that goes
      if (line.said.startsWith('::')) {
        if (columns.length === 0 || last === undefined) throw wrong(line);
        says[says.length - 1] = { ...last, at: [last.at[0], line.at[1]] };
        return;
      }
      const item = foundIn(line, ITEM);
      const { name = '', label, more = '' } = item?.words ?? {};
      if (item === undefined || (name === '' && label === undefined)) throw wrong(line);
      const said = saidIn(more);
      const card = {
        at: says.length,
        key: nameOf(name === '' ? labelOf(label ?? '') : name),
        label: said.get('label') ?? labelOf(label ?? name),
        more: said,
      };
      const isColumn = (line.indent ?? first) === first;
      if (!isColumn && (line.indent ?? 0) < first) throw wrong(line);
      if (isColumn) columns.push({ ...card, cards: [] });
      else columns.at(-1)?.cards.push(card);
      const words = label === undefined ? { name: item.at('name') } : { label: item.at('label') };
      // One that is said in the data stays as it is
      says.push({ at: line.at, isNode: true, words: said.has('label') ? {} : words });
    });
    const heads = Math.max(0, ...columns.map(({ label }) => headHigh(sheet, label, COLUMN)));
    const highOf = ({ label, more }: Card): number =>
      cardHigh(sheet, label, COLUMN - 2 * PAD) + (metaOf(more) === '' ? 0 : META);
    const high = Math.max(
      60,
      ...columns.map(({ cards }) => cards.reduce((sum, card) => sum + highOf(card) + GAP, PAD * 2)),
    );
    const tell = (at: number, id: string, parent?: string): void => {
      const said = says[at];
      if (said !== undefined) says[at] = { ...said, id, parent };
    };
    columns.forEach(({ at, key, label, cards }, i) => {
      const { fill, stroke } = colorsAt(i);
      const box = { x: i * (COLUMN + PAD), y: 0, width: COLUMN, height: heads + high };
      const column = columnOn(sheet, key, box, label, {
        head: heads,
        look: { fill, stroke },
        body: '#f8fafc',
      });
      tell(at, column.id);
      let y = heads + PAD;
      cards.forEach((card) => {
        const height = highOf(card);
        const meta = metaOf(card.more);
        const place = { x: box.x + PAD, y, width: COLUMN - 2 * PAD, height };
        const shape = draw(card.key, 'rectangle', place, card.label, {
          look: {
            fill: '#ffffff',
            stroke: PRIORITIES[(card.more.get('priority') ?? '').toLowerCase()] ?? '#b9c6d8',
          },
          parent: column,
          rounded: true,
          text: {
            align: 'left',
            valign: meta === '' ? 'middle' : 'top',
            inset: { top: 6, right: 8, bottom: 6, left: 8 },
          },
        });
        tell(card.at, shape.id, column.id);
        if (meta !== '')
          draw(
            `data of ${card.key}`,
            'text',
            { ...place, y: y + height - META - 2, height: META },
            meta,
            {
              look: NO_LOOK,
              parent: shape,
              text: {
                size: 10,
                color: '#5b6776',
                align: 'left',
                valign: 'middle',
                wraps: false,
                inset: { top: 0, right: 8, bottom: 0, left: 8 },
              },
            },
          );
        y += height + GAP;
      });
    });
    return { things, says };
  },
  valuesOf: (thing) => ({ label: labelIn(thing), name: labelIn(thing) }),
  write(field, value, old) {
    if (PLAIN.test(value) && !old.startsWith('"')) return value;
    if (field === 'label') return quoted(value);
    return `[${quoted(value)}]`;
  },
  order: (thing, side) =>
    thing.kind === 'shape' ? orderBy(thing.container ? 'x' : 'y')(thing, side) : 0,
  anew({ thing, label, depth }) {
    const isColumn = thing.kind === 'shape' && thing.container;
    if (depth > 1 || isColumn !== (depth === 0)) return undefined;
    return PLAIN.test(label) ? label : `[${quoted(label)}]`;
  },
  isIndented: true,
  fits: (thing) => !thing.container,
  isPlotted: true,
};
