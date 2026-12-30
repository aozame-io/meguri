/** Git graphs: commits from left to right, each on the line of its branch. */
import type { Point } from '../canvas/geometry';
import { endAt, NO_ARROW, TEXT_LOOK, type Shape } from '../model';
import { quoted } from '../written/saying';
import { graphIn, OF_COMMIT, PLAIN } from './gitText';
import type { Kind } from './kind';
import { counted } from './lines';
import { colorsAt, NO_LOOK, sheetFor, titled } from './sheet';
import { labelIn } from './side';

const SMALL = { ...TEXT_LOOK, size: 11 };
const [LANE, DOT, STEP] = [84, 20, 56];

export const GIT_GRAPH: Kind = {
  header: /^gitGraph\b/iu,
  tell(text, home) {
    const { way, says, commits, branches, title } = graphIn(text);
    const sheet = sheetFor(home);
    const { draw, join, rule, things, measure } = sheet;

    const order = [...branches].toSorted(([, a], [, b]) => a.order - b.order);
    const isAcross = way === 'LR';
    const numbers = new Map(order.map(([name], i) => [name, i]));
    const widths = commits.map(({ label, tags }) =>
      Math.max(STEP, ...[label, ...tags].map((one) => Math.ceil(measure(one, SMALL)) + 14)),
    );
    const longest =
      Math.max(...order.map(([name]) => Math.ceil(measure(name, { ...SMALL, size: 12 })))) + 24;
    /** How far along each commit stands. */
    const along: number[] = [];
    let far = longest + 30;
    widths.forEach((width) => {
      const step = isAcross ? width : STEP;
      along.push(far + step / 2);
      far += step;
    });
    const long = far + 20;
    const { top, shape } = titled(sheet, title?.label, isAcross ? long : order.length * LANE * 1.6);
    const wide = isAcross ? LANE : LANE * 1.6;
    const placeAt = (branch: string, by: number): Point => {
      const lane = (numbers.get(branch) ?? 0) * wide + wide / 2;
      if (isAcross) return { x: by, y: top + lane };
      return { x: lane, y: top + (way === 'BT' ? long - by : by) };
    };
    const put = (at: number | undefined, id: string): void => {
      const own = says[at ?? -1];
      if (at !== undefined && own !== undefined) says[at] = { ...own, id };
    };
    if (shape !== undefined) put(title?.at, shape.id);
    order.forEach(([name, { at }], i) => {
      const { stroke } = colorsAt(i);
      const [from, to] = [placeAt(name, longest), placeAt(name, long)];
      rule(`lane ${name}`, [from, to], { stroke: '#c3cbd6', dash: [3, 4] });
      const middle = placeAt(name, isAcross ? longest / 2 : longest - 16);
      const box = { x: middle.x - longest / 2, y: middle.y - 13, width: longest, height: 26 };
      const own = draw(`branch ${name}`, 'rectangle', box, name, {
        look: { fill: stroke, stroke, color: '#ffffff' },
        text: { size: 12, bold: true, wraps: false },
        rounded: true,
      });
      put(at, own.id);
    });
    const keyOf = counted();
    const dots: Shape[] = [];
    commits.forEach((one, i) => {
      const { fill, stroke } = colorsAt(numbers.get(one.branch) ?? 0);
      const { x, y } = placeAt(one.branch, along[i] ?? 0);
      const box = { x: x - DOT / 2, y: y - DOT / 2, width: DOT, height: DOT };
      const isMerge = one.type.startsWith('MERGE');
      const form = one.type.endsWith('HIGHLIGHT')
        ? 'rectangle'
        : one.type.endsWith('REVERSE')
          ? 'sumEllipse'
          : isMerge
            ? 'doubleEllipse'
            : 'ellipse';
      const key = keyOf(one.id === undefined ? `commit on ${one.branch}` : `commit ${one.id}`);
      const beside = isAcross
        ? ({ beside: { x: 0, y: 1 }, valign: 'top' } as const)
        : ({ beside: { x: 1, y: 0 }, align: 'left' } as const);
      const dot = draw(key, form, box, one.label, {
        look: {
          fill: isMerge || form === 'sumEllipse' || one.type === 'PICK' ? fill : stroke,
          stroke,
        },
        text: { ...beside, wraps: false, size: 11 },
      });
      dots.push(dot);
      put(one.at, dot.id);
      if (one.tags.length > 0)
        draw(
          `tag ${key}`,
          'text',
          isAcross
            ? { x: x - 60, y: y - 34, width: 120, height: 18 }
            : { x: x - 130, y: y - 9, width: 116, height: 18 },
          one.tags.join(', '),
          {
            look: NO_LOOK,
            text: {
              size: 10,
              wraps: false,
              align: isAcross ? 'center' : 'right',
              valign: 'middle',
              back: '#fff3bf',
            },
          },
        );
    });
    const lineOf = counted();
    commits.forEach(({ parents, branch }, i) => {
      parents.forEach((parent, j) => {
        const [from, to] = [dots[parent], dots[i]];
        if (from === undefined || to === undefined) return;
        const lane = j === 0 ? branch : (commits[parent]?.branch ?? branch);
        const { stroke } = colorsAt(numbers.get(lane) ?? 0);
        const change = {
          from: endAt(from.id),
          to: endAt(to.id),
          route: 'straight',
          start: NO_ARROW,
          end: NO_ARROW,
        } as const;
        join(lineOf(`way ${String(parent)} ${String(i)}`), from, to, '', change, {
          stroke,
          strokeWidth: 3,
        });
      });
    });
    const isBack = (one: (typeof things)[number]): number => (one.kind === 'line' ? 0 : 1);
    return { things: [...things].toSorted((a, b) => isBack(a) - isBack(b)), says };
  },
  valuesOf(thing, side) {
    const key = thing.told?.key ?? '';
    const tag = side.named(`tag ${key}`);
    // What a picked commit says by itself is not in the text
    const own = tag === undefined ? '' : labelIn(tag).replace(/^cherry-pick:.*/u, '');
    return {
      label: labelIn(thing),
      ...(key.startsWith('commit ') ? { tag: own } : {}),
    };
  },
  nameIn(thing) {
    const [label, key] = [labelIn(thing), thing.told?.key ?? ''];
    if (label === '') return undefined;
    if (key.startsWith('branch ')) return label;
    return thing.shape === 'text' ? undefined : `${OF_COMMIT}${label}`;
  },
  write(field, value, old) {
    const name = value.startsWith(OF_COMMIT) ? value.slice(OF_COMMIT.length) : undefined;
    if (field === 'name' || field === 'ref') {
      if (name !== undefined) return quoted(name);
      return PLAIN.test(value) && !/^["']/u.test(old) ? value : quoted(value);
    }
    if (field === 'tag') {
      // What a tag that is gone leaves behind is an empty one
      if (value === '') return '""';
      return old === '' ? ` tag: ${quoted(value)}` : quoted(value);
    }
    if (value === '') return undefined;
    return old === '' ? ` id: ${quoted(value)}` : quoted(value);
  },
  order: () => 0,
  /** A new circle is the next commit on the branch that the text ends with. */
  anew: ({ thing, label }) =>
    thing.kind === 'shape' && thing.shape === 'ellipse'
      ? `commit${label === '' ? '' : ` id: ${quoted(label)}`}`
      : undefined,
  isPlotted: true,
};
