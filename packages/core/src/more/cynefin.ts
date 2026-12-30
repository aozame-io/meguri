/** Cynefin diagrams: five domains, and what lies in each of them. */
import type { Box, Point } from '../canvas/geometry';
import { arrowOf } from '../looks';
import { endAt, NO_ARROW, type Shape } from '../model';
import { quoted } from '../written/saying';
import { cardHigh, GAP, orderBy } from './board';
import type { Kind, Range, Statement } from './kind';
import { counted, foundIn, linesOf } from './lines';
import { sheetFor, titled } from './sheet';
import { labelIn } from './side';
import { shows, titleIn, titleSaid, unquoted, type Title } from './titles';

const DOMAINS = {
  complex: {
    name: 'Complex',
    about: 'Probe → Sense → Respond',
    fill: '#e6defa',
    stroke: '#6b3fc4',
  },
  complicated: {
    name: 'Complicated',
    about: 'Sense → Analyze → Respond',
    fill: '#d6e8fb',
    stroke: '#1f5fbf',
  },
  chaotic: { name: 'Chaotic', about: 'Act → Sense → Respond', fill: '#fadcdf', stroke: '#c0303d' },
  clear: {
    name: 'Clear',
    about: 'Sense → Categorize → Respond',
    fill: '#d8f0dc',
    stroke: '#1e7a3c',
  },
  confusion: { name: 'Confusion', about: '', fill: '#f1f5f9', stroke: '#64748b' },
} as const;
type Domain = keyof typeof DOMAINS;
const CORNERS = {
  complex: { x: 0, y: 0 },
  complicated: { x: 1, y: 0 },
  chaotic: { x: 0, y: 1 },
  clear: { x: 1, y: 1 },
} as const;
const NAMES = Object.keys(DOMAINS).join('|');
const isDomain = (name: string): name is Domain => name in DOMAINS;
const TEXT = String.raw`"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'`;
const WAY = new RegExp(
  String.raw`^(?<from>${NAMES})\s*-->\s*(?<to>${NAMES})(?:\s*:\s*(?<label>${TEXT}))?$`,
  'du',
);
const DOMAIN = new RegExp(String.raw`^(?<name>${NAMES})(?:(?!\w)|(?=${NAMES}))`, 'u');
const ITEM = new RegExp(String.raw`\s*(?<item>${TEXT})\s*`, 'duy');
const inner = (own: Point, x: number, y: number): Point => ({
  x: own.x === 0 ? x : 1 - x,
  y: own.y === 0 ? y : 1 - y,
});
/** Where a line leaves one of the four or gets there: beside the things in it, and not behind the middle one. */
function spotsOf(from: Domain, to: Domain): { from?: Point; to?: Point } {
  if (from === 'confusion' || to === 'confusion') return {};
  const [a, b] = [CORNERS[from], CORNERS[to]];
  const isBack = a.x > b.x || a.y > b.y;
  if (a.y === b.y) {
    const y = isBack ? 0.42 : 0.28;
    return { from: { x: a.x === 0 ? 0.82 : 0.18, y }, to: { x: b.x === 0 ? 0.82 : 0.18, y } };
  }
  const x = isBack ? 0.67 : 0.6;
  if (a.x === b.x) return { from: inner(a, x, 0.82), to: inner(b, x, 0.82) };
  return { from: inner(a, 0.7, 0.55), to: inner(b, 0.7, 0.55) };
}
const [WIDE, CARD, HEAD, PAD, CENTER] = [380, 200, 46, 14, 200];

type Item = { readonly at: number; readonly label: string };
type Block = { readonly at: number; items: Item[] };

export const CYNEFIN: Kind = {
  header: /^cynefin(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^cynefin(?:-beta)?(?::|(?!\S))/iu);
    const sheet = sheetFor(home);
    const { draw, join, things } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const blocks = new Map<Domain, Block>();
    const ways: { at: number; from: string; to: string; label: string }[] = [];
    let title: Title | undefined;
    let inside: Block | undefined;
    lines.forEach((line) => {
      const named = titleIn(line, says);
      if (named !== undefined) {
        [title, inside] = [named, undefined];
        return;
      }
      const way = foundIn(line, WAY);
      if (way !== undefined) {
        const { from = '', to = '', label } = way.words;
        ways.push({ at: says.length, from, to, label: label === undefined ? '' : unquoted(label) });
        const place: Range = label === undefined ? [line.at[1], line.at[1]] : way.at('label');
        says.push({ at: line.at, words: { from: way.at('from'), to: way.at('to'), label: place } });
        inside = undefined;
        return;
      }
      const name = DOMAIN.exec(line.said)?.groups?.['name'] ?? '';
      if (isDomain(name)) {
        const at = [line.at[0], line.at[0] + name.length] as const;
        inside = { at: says.length, items: [] };
        // Only what is said last about a domain counts
        blocks.set(name, inside);
        says.push({ at, name, isNode: true });
      }
      if (inside === undefined) throw wrong(line);
      let from = name.length;
      // oxlint-disable-next-line no-restricted-syntax -- each one begins where the one before it ends
      while (from < line.said.length) {
        ITEM.lastIndex = from;
        const [start = 0, end = 0] = ITEM.exec(line.said)?.indices?.groups?.['item'] ?? [];
        if (end === 0) throw wrong(line);
        const at = [line.at[0] + start, line.at[0] + end] as const;
        inside.items.push({ at: says.length, label: unquoted(line.said.slice(start, end)) });
        says.push({ at, isNode: true, words: { label: at } });
        from = ITEM.lastIndex;
      }
    });
    const highOf = (name: Domain): number =>
      (blocks.get(name)?.items ?? []).reduce(
        (sum, { label }) => sum + cardHigh(sheet, label, CARD) + GAP,
        HEAD + PAD,
      );
    const middle = Math.max(90, highOf('confusion'));
    const least = Math.max(170, middle / 2 + HEAD + 10);
    const [above, below] = [
      Math.max(least, highOf('complex'), highOf('complicated')),
      Math.max(least, highOf('chaotic'), highOf('clear')),
    ];
    const { top, shape } = titled(sheet, title?.label, 2 * WIDE);
    if (shape !== undefined) shows(says, title?.at, shape.id);
    const boxes: Readonly<Record<Domain, Box>> = {
      complex: { x: 0, y: top, width: WIDE, height: above },
      complicated: { x: WIDE, y: top, width: WIDE, height: above },
      chaotic: { x: 0, y: top + above, width: WIDE, height: below },
      clear: { x: WIDE, y: top + above, width: WIDE, height: below },
      confusion: {
        x: WIDE - CENTER / 2,
        y: top + above - middle / 2,
        width: CENTER,
        height: middle,
      },
    };
    const shapes = new Map<string, Shape>();
    const nameOf = counted();
    Object.keys(DOMAINS)
      .filter(isDomain)
      .forEach((name) => {
        const { name: label, about, fill, stroke } = DOMAINS[name];
        const box = boxes[name];
        const isRight = box.x === WIDE;
        const drawn = draw(name, 'swimlane', box, about === '' ? label : `${label}\n${about}`, {
          look: { fill, stroke },
          body: fill,
          rounded: name === 'confusion',
          text: {
            bold: true,
            align: name === 'confusion' ? 'center' : isRight ? 'right' : 'left',
            inset: { top: 4, right: 14, bottom: 4, left: 14 },
          },
          change: {
            params: { startSize: name === 'confusion' ? 28 : HEAD, swimlaneLine: 0 },
            foldable: false,
          },
        });
        shapes.set(name, drawn);
        const block = blocks.get(name);
        shows(says, block?.at, drawn.id);
        let y = box.y + (name === 'confusion' ? 32 : HEAD);
        block?.items.forEach((item) => {
          const high = cardHigh(sheet, item.label, CARD);
          // In the outer corner, where the middle one does not cover it
          const wide = name === 'confusion' ? CENTER - 2 * PAD : CARD;
          const x = isRight ? box.x + box.width - PAD - wide : box.x + PAD;
          const card = draw(
            nameOf(`${name}: ${item.label}`),
            'rectangle',
            { x, y, width: wide, height: high },
            item.label,
            {
              look: { fill: '#ffffff', stroke },
              parent: drawn,
              rounded: true,
            },
          );
          shows(says, item.at, card.id, drawn.id);
          y += high + GAP;
        });
      });
    const keyOf = counted();
    ways.forEach(({ at, from, to, label }) => {
      const [a, b] = [shapes.get(from), shapes.get(to)];
      if (a === undefined || b === undefined || a === b) return;
      const spots = isDomain(from) && isDomain(to) ? spotsOf(from, to) : {};
      const change = {
        from: endAt(a.id, spots.from),
        to: endAt(b.id, spots.to),
        route: 'straight',
        end: arrowOf('classic', NO_ARROW),
        start: NO_ARROW,
      } as const;
      const line = join(keyOf(`${from} > ${to}`), a, b, label, change, {
        strokeWidth: 2,
        stroke: '#475569',
      });
      shows(says, at, line.id);
    });
    return { things, says };
  },
  valuesOf: (thing) => ({ title: labelIn(thing), label: labelIn(thing) }),
  write(field, value, old) {
    if (field === 'title') return titleSaid(value);
    if (field !== 'label') return isDomain(value) ? value : undefined;
    if (old === '') return ` : ${quoted(value)}`;
    return quoted(value);
  },
  order: (thing, side) =>
    thing.kind === 'shape' && !thing.container ? orderBy('y')(thing, side) : 0,
  anew: ({ thing, label, depth }) =>
    thing.kind === 'shape' && !thing.container && depth === 1 ? quoted(label) : undefined,
  fits: (thing) => !thing.container,
  edge: (from, to, label) =>
    isDomain(from) && isDomain(to) && from !== to
      ? `${from} --> ${to}${label === '' ? '' : ` : ${quoted(label)}`}`
      : undefined,
  isPlotted: true,
};
