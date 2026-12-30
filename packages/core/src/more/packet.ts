/** Packets: `0-15: "Source Port"`. A field that is dragged or made wider gets other bits, and so do those behind it. */
import { quoted } from '../written/saying';
import { rowOf } from './blockPlaces';
import type { Kind, Statement } from './kind';
import { foundIn, linesOf } from './lines';
import { NO_LOOK, sheetFor, titled } from './sheet';
import { labelIn, type Side } from './side';
import { shows, titleIn, titleSaid, unquoted, type Title } from './titles';

const FIELD =
  /^(?<bits>\+\s*\d+|\d+(?:\s*-\s*\d+)?)\s*:\s*(?<label>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')$/dsu;
const [BIT, HIGH, ABOVE, MOST] = [26, 40, 16, 4096];
/** The bits that a field has are in its key, and the first part of one that goes on in the next row has the plain one. */
const KEY = /^field (?<first>\d+)-(?<last>\d+)$/u;
const settingIn = (text: string, name: string): string | undefined =>
  new RegExp(String.raw`\b${name}["']?\s*:\s*["']?(?<value>\w+)`, 'u').exec(text)?.groups?.[
    'value'
  ];

type Field = {
  readonly at: number;
  readonly first: number;
  readonly last: number;
  readonly label: string;
};
const isField = (key = ''): boolean => KEY.test(key);
/** How many bits each field has now: its width, but for one that fills more than a row. */
function bitsOn(side: Side): Map<string, string> {
  const fields = side.things
    .filter((one) => one.kind === 'shape' && one.shape === 'rectangle')
    .flatMap((one) => {
      if (one.kind !== 'shape') return [];
      const key = one.told?.key;
      if (key !== undefined && !isField(key)) return [];
      const { first, last } = KEY.exec(key ?? '')?.groups ?? {};
      const drawn = Math.max(1, Math.round(side.boxOf(one).width / BIT));
      const isWhole = key === undefined || side.named(`part 2 of ${key}`) === undefined;
      return [
        {
          id: one.id,
          order: rowOf(one, side),
          size: isWhole ? drawn : Number(last) - Number(first) + 1,
        },
      ];
    })
    .toSorted((a, b) => a.order - b.order);
  let bit = 0;
  return new Map(
    fields.map(({ id, size }) => {
      const from = bit;
      bit += size;
      return [id, size === 1 ? String(from) : `${String(from)}-${String(bit - 1)}`];
    }),
  );
}

export const PACKET: Kind = {
  header: /^packet(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^packet(?:-beta)?(?!\S)/iu);
    const sheet = sheetFor(home);
    const { draw, things } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const fields: Field[] = [];
    let title: Title | undefined;
    lines.forEach((line) => {
      const named = titleIn(line, says);
      if (named !== undefined) {
        title = named;
        return;
      }
      const field = foundIn(line, FIELD);
      const bits = field?.words['bits'] ?? '';
      const next = (fields.at(-1)?.last ?? -1) + 1;
      const [from = 0, to] = bits.startsWith('+')
        ? [next, next + Number(bits.slice(1)) - 1]
        : bits.split('-').map(Number);
      // Each one begins where the one before it ends
      if (field === undefined || from !== next || (to ?? from) < from || (to ?? from) > MOST)
        throw wrong(line);
      const label = unquoted(field.words['label'] ?? '');
      fields.push({ at: says.length, first: from, last: to ?? from, label });
      says.push({
        at: line.at,
        isNode: true,
        words: { bits: field.at('bits'), label: field.at('label') },
      });
    });
    const settings = text.slice(0, head.at[0]);
    const wide = Math.min(MOST, Math.max(1, Number(settingIn(settings, 'bitsPerRow') ?? 32) || 32));
    const above = settingIn(settings, 'showBits') === 'false' ? 0 : ABOVE;
    const { top, shape } = titled(sheet, title?.label, wide * BIT);
    if (shape !== undefined) shows(says, title?.at, shape.id);
    const mark = (key: string, bit: number, x: number, y: number, align: 'left' | 'right') => {
      const box = { x: align === 'left' ? x : x - BIT, y, width: BIT, height: above };
      const inset = { top: 0, right: 2, bottom: 0, left: 2 };
      draw(key, 'text', box, String(bit), {
        look: NO_LOOK,
        text: { size: 9, align, valign: 'bottom', wraps: false, inset, color: '#5b6776' },
      });
    };
    fields.forEach(({ at, first, last, label }) => {
      const key = `field ${String(first)}-${String(last)}`;
      const rows = Math.floor(last / wide) - Math.floor(first / wide) + 1;
      Array.from({ length: rows }).forEach((_, i) => {
        const row = Math.floor(first / wide) + i;
        const [from, to] = [Math.max(first, row * wide), Math.min(last, row * wide + wide - 1)];
        const box = {
          x: (from % wide) * BIT,
          y: top + row * (HIGH + above + 6) + above,
          width: (to - from + 1) * BIT,
          height: HIGH,
        };
        const part = i === 0 ? key : `part ${String(i + 1)} of ${key}`;
        const drawn = draw(part, 'rectangle', box, label, {
          look: { fill: '#eef3fa', stroke: '#3b5b8c' },
          text: {
            size: label.length * 6 > box.width ? 9 : 12,
            inset: { top: 0, right: 1, bottom: 0, left: 1 },
          },
        });
        if (i === 0) shows(says, at, drawn.id);
        if (above === 0) return;
        mark(`first of ${part}`, from, box.x, box.y - above, 'left');
        if (to > from) mark(`last of ${part}`, to, box.x + box.width, box.y - above, 'right');
      });
    });
    return { things, says };
  },
  valuesOf(thing, side) {
    const bits = bitsOn(side).get(thing.id);
    return {
      label: labelIn(thing),
      title: labelIn(thing),
      ...(bits === undefined ? {} : { bits }),
    };
  },
  write(field, value, old) {
    if (field === 'title') return titleSaid(value);
    if (field !== 'bits' || !old.startsWith('+')) return field === 'bits' ? value : quoted(value);
    const [from = 0, to = from] = value.split('-').map(Number);
    return `+${String(to - from + 1)}`;
  },
  order: (thing, side) => (thing.kind === 'shape' ? rowOf(thing, side) : 0),
  anew({ thing, label, side }) {
    const bits =
      thing.kind === 'shape' && !thing.container ? bitsOn(side).get(thing.id) : undefined;
    return bits === undefined ? undefined : `${bits}: ${quoted(label)}`;
  },
  isPlotted: true,
};
