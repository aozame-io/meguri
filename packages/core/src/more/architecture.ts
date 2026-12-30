/** Architecture diagrams: `service db(database)[Database] in api` and `db:L -- R:server`. */
import type { Box, Point } from '../canvas/geometry';
import { arrowOf } from '../looks';
import { endAt, NO_ARROW, type End, type Line, type Shape } from '../model';
import { quoted } from '../written/saying';
import { labelOf } from '../written/words';
import { hasHome, placesIn, type Pull } from './architecturePlaces';
import type { Kind, Statement } from './kind';
import { counted, foundIn, linesOf, type TextLine } from './lines';
import { sheetFor } from './sheet';
import { labelIn, middleOf, type Side } from './side';

const ID = String.raw`\w(?:[-\w]*\w)?`;
const LABEL = String.raw`(?<label>\[(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^[\]]+)\])?`;
const IN = String.raw`(?<home>\s+in\s+${ID})?`;
const BOX = new RegExp(
  String.raw`^(?<kind>group|service)\s+(?<name>${ID})\s*(?<icon>\([-\w:]+\)|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')?\s*${LABEL}${IN}$`,
  'du',
);
const JUNCTION = new RegExp(String.raw`^junction\s+(?<name>${ID})${IN}$`, 'du');
const EDGE = new RegExp(
  String.raw`^(?<from>${ID})(?:\{group\})?\s*:\s*(?<out>[LRTB])\s*(?<start>[<>]?)\s*(?<label>--|-\s*\[(?:"(?:[^"\\]|\\.)*"|[^[\]]*)\]\s*-)\s*(?<end>[<>]?)\s*(?<into>[LRTB])\s*:\s*(?<to>${ID})(?:\{group\})?$`,
  'du',
);
const ALIGN = /^align\s+(?<way>row|column)\s+(?<names>\S.*)$/du;
/** An id cannot begin with the letter of a side. */
const NAME =
  /^(?!title|in$|row$|column$|align$|group$|service$|junction$)[a-zAC-KM-QSU-Z_]\w{0,24}$/u;
const PLAIN = /^[^[\]"'\n#&<%\\`]+$/u;

const FORMS: Readonly<Record<string, string>> = {
  cloud: 'cloud',
  database: 'cylinder',
  disk: 'netStorage',
  server: 'netServer',
  internet: 'cloudNetwork',
};
const SIDES: Readonly<Record<string, Point>> = {
  L: { x: 0, y: 0.5 },
  R: { x: 1, y: 0.5 },
  T: { x: 0.5, y: 0 },
  B: { x: 0.5, y: 1 },
};
const LOOK = { fill: '#e8eef8', stroke: '#3b5b8c' } as const;
const bare = (text = ''): string => labelOf(text.slice(1, -1));
const bracketed = (label: string): string => `[${PLAIN.test(label) ? label : quoted(label)}]`;

const letterAt = ({ x, y }: Point): string =>
  Math.abs(x - 0.5) >= Math.abs(y - 0.5) ? (x < 0.5 ? 'L' : 'R') : y < 0.5 ? 'T' : 'B';
/** The side that an end of a line is at, or the one that faces the other end. */
function sideAt(end: End, other: End, { family, boxOf }: Side): string {
  if (end.at !== undefined) return letterAt(end.at);
  const [own, far] = [end, other].map(({ thing }): Box | undefined => {
    const shape = thing === undefined ? undefined : family.byId.get(thing);
    return shape?.kind === 'shape' ? boxOf(shape) : undefined;
  });
  if (own === undefined || far === undefined) return 'R';
  const [a, b] = [middleOf(own), middleOf(far)];
  const [x, y] = [b.x - a.x, b.y - a.y];
  return Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'L' : 'R') : y < 0 ? 'T' : 'B';
}
/** Where the name of an icon goes: below it, or where no line leaves it. */
function namedAt(
  used: string,
): NonNullable<Parameters<ReturnType<typeof sheetFor>['draw']>[4]>['text'] {
  const [y, x] = [
    ['B', 'T'],
    ['R', 'L'],
  ].map((sides) => sides.findIndex((side) => !used.includes(side)));
  if (y === 1) return { beside: { x: 0, y: -1 }, valign: 'bottom', wraps: false };
  if (y === -1 && x === 0) return { beside: { x: 1, y: 0 }, align: 'left', wraps: false };
  if (y === -1 && x === 1) return { beside: { x: -1, y: 0 }, align: 'right', wraps: false };
  return {
    beside: { x: 0, y: 1 },
    valign: 'top',
    wraps: false,
    back: used.includes('B') ? '#ffffff' : undefined,
  };
}
const isPointed = ({ head }: Line['end']): boolean => head !== 'none';
const isJunction = (thing: Shape): boolean =>
  thing.shape === 'ellipse' && labelIn(thing) === '' && thing.box.width < 30;

const homeOf = (words: Readonly<Record<string, string>>): string | undefined =>
  words['home']?.replace(/^in\s+/u, '');
const endOf = (line: { at: readonly [number, number] }) => [line.at[1], line.at[1]] as const;
type Item = {
  readonly at: number;
  readonly name: string;
  readonly form: string;
  readonly label: string;
  readonly home: string | undefined;
  readonly line: TextLine;
};
export const ARCHITECTURE: Kind = {
  header: /^architecture(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^architecture(?:-beta)?(?![\w-])/iu);
    const { draw, join, things } = sheetFor(home);
    const says: Statement[] = [{ at: head.at }];
    const items = new Map<string, Item>();
    const pulls: Pull[] = [];
    const edges: { at: number; words: Readonly<Record<string, string>> }[] = [];
    lines.forEach((line) => {
      const box = foundIn(line, BOX);
      const point = box === undefined ? foundIn(line, JUNCTION) : undefined;
      const { words, at } = box ?? point ?? { words: undefined, at: () => endOf(line) };
      if (words !== undefined) {
        const [name = '', parent] = [words['name'], homeOf(words)];
        if (items.has(name)) throw wrong(line);
        const icon = /^\((?<name>.*)\)$/u.exec(words['icon'] ?? '')?.groups?.['name'];
        const form =
          point === undefined
            ? words['kind'] === 'group'
              ? 'group'
              : (FORMS[icon ?? ''] ?? 'rectangle')
            : 'junction';
        items.set(name, {
          at: says.length,
          name,
          form,
          label: bare(words['label']),
          home: parent,
          line,
        });
        const before = words['icon'] === undefined ? at('name')[1] : at('icon')[1];
        const label = words['label'] === undefined ? ([before, before] as const) : at('label');
        const inside = words['home'] === undefined ? endOf(line) : at('home');
        // With the space before it, so that nothing is left when it goes
        const spaced =
          words['home'] === undefined
            ? inside
            : ([text.slice(0, inside[0]).trimEnd().length, inside[1]] as const);
        says.push({
          id: name,
          name,
          parent,
          at: line.at,
          isNode: true,
          words: { ...(form === 'junction' ? {} : { label }), home: spaced },
        });
        return;
      }
      const edge = foundIn(line, EDGE);
      if (edge !== undefined) {
        const { from = '', to = '', out = '', into = '' } = edge.words;
        // A line cannot end at a group
        if ([from, to].some((name) => items.get(name)?.form === 'group')) throw wrong(line);
        pulls.push({ from, to, out, into });
        edges.push({ at: says.length, words: edge.words });
        says.push({
          at: line.at,
          words: Object.fromEntries(
            ['from', 'out', 'start', 'label', 'end', 'into', 'to'].map((name) => [
              name,
              edge.at(name),
            ]),
          ),
        });
        return;
      }
      const align = foundIn(line, ALIGN);
      if (align !== undefined) {
        const [start] = align.at('names');
        const refs = [...(align.words['names'] ?? '').matchAll(/\S+/gu)].map(
          ({ 0: name, index }) =>
            ({ name, at: [start + index, start + index + name.length] }) as const,
        );
        const isRow = align.words['way'] === 'row';
        refs.slice(1).forEach(({ name }, i) => {
          const from = refs[i]?.name ?? '';
          pulls.push({
            from,
            to: name,
            out: isRow ? 'R' : 'B',
            into: isRow ? 'L' : 'T',
            isLoose: true,
          });
        });
        says.push({ at: line.at, refs, least: 2 });
        return;
      }
      if (!/^title(?:\s|$)/u.test(line.said)) throw wrong(line);
      says.push({ at: line.at });
    });
    const all = [...items.values()];
    const lost = all.find((one) => !hasHome(one, items));
    if (lost !== undefined) throw wrong(lost.line);
    const boxes = placesIn(
      all.map(({ name, form, home: parent }) => ({ name, form, home: parent })),
      pulls,
    );
    const sidesOf = (name: string): string =>
      edges
        .map(({ words }) =>
          [
            words['from'] === name ? words['out'] : '',
            words['to'] === name ? words['into'] : '',
          ].join(''),
        )
        .join('');
    const shapes = new Map<string, Shape>();
    const show = ({ at, name, form, label, home: parent }: Item): void => {
      if (shapes.has(name)) return;
      // A group can be told after what lies in it, and is drawn before
      const outer = items.get(parent ?? '');
      if (outer !== undefined) show(outer);
      const box = boxes.get(name) ?? { x: 0, y: 0, width: 60, height: 60 };
      const own = { parent: shapes.get(parent ?? '') } as const;
      const beside = form === 'rectangle' ? {} : namedAt(sidesOf(name));
      const shape =
        form === 'group'
          ? draw(name, 'swimlane', box, label, {
              ...own,
              look: { fill: '#f1f5fb', stroke: '#8aa0c0', dash: [6, 4] },
              text: { bold: true },
              change: { params: { startSize: 28 } },
            })
          : form === 'junction'
            ? draw(name, 'ellipse', box, '', {
                ...own,
                look: { fill: '#3b5b8c', stroke: '#3b5b8c' },
              })
            : draw(name, form, box, label, { ...own, look: LOOK, text: beside });
      shapes.set(name, shape);
      const said = says[at];
      if (said !== undefined)
        says[at] = { ...said, id: shape.id, parent: shapes.get(parent ?? '')?.id };
    };
    all.forEach(show);
    const keyOf = counted();
    edges.forEach(({ at, words }) => {
      const [from, to] = [shapes.get(words['from'] ?? ''), shapes.get(words['to'] ?? '')];
      if (from === undefined || to === undefined) return;
      const label = labelOf(
        /\[(?<label>.*)\]/u.exec(words['label'] ?? '')?.groups?.['label'] ?? '',
      );
      const headAt = (name: string) =>
        words[name] === '' ? NO_ARROW : arrowOf('classic', NO_ARROW);
      const line = join(keyOf(`${words['from'] ?? ''} > ${words['to'] ?? ''}`), from, to, label, {
        from: endAt(from.id, SIDES[words['out'] ?? '']),
        to: endAt(to.id, SIDES[words['into'] ?? '']),
        start: headAt('start'),
        end: headAt('end'),
      });
      const said = says[at];
      if (said !== undefined) says[at] = { ...said, id: line.id };
    });
    return { things, says };
  },
  valuesOf(thing, side) {
    const label = { label: labelIn(thing) };
    if (thing.kind !== 'line') return label;
    return {
      ...label,
      out: sideAt(thing.from, thing.to, side),
      into: sideAt(thing.to, thing.from, side),
      start: isPointed(thing.start) ? 'yes' : '',
      end: isPointed(thing.end) ? 'yes' : '',
    };
  },
  write(field, value, old) {
    if (field === 'home') return value === '' ? '' : ` in ${value}`;
    if (field === 'start') return value === '' ? '' : '<';
    if (field === 'end') return value === '' ? '' : '>';
    if (field !== 'label') return value;
    if (old.startsWith('-')) return value === '' ? '--' : `-${bracketed(value)}-`;
    return value === '' ? '' : bracketed(value);
  },
  isName: (name) => NAME.test(name),
  anew({ thing, label, name, home }) {
    if (thing.kind !== 'shape' || thing.shape === 'text') return undefined;
    const inside = home === '' ? '' : ` in ${home}`;
    if (isJunction(thing)) return `junction ${name}${inside}`;
    const own = label === '' ? '' : bracketed(label);
    if (thing.container) return `group ${name}${own}${inside}`;
    const icon = Object.entries(FORMS).find(([, form]) => form === thing.shape)?.[0];
    return `service ${name}${icon === undefined ? '' : `(${icon})`}${own}${inside}`;
  },
  isFlat: true,
  edge(from, to, label, line, side) {
    const isGroup = [line.from, line.to].some(({ thing }) => {
      const shape = thing === undefined ? undefined : side.family.byId.get(thing);
      return shape?.kind === 'shape' && shape.container;
    });
    if (isGroup) return undefined;
    const [out, into] = [sideAt(line.from, line.to, side), sideAt(line.to, line.from, side)];
    const [start, end] = [isPointed(line.start) ? '<' : '', isPointed(line.end) ? '>' : ''];
    return `${from}:${out} ${start}${label === '' ? '--' : `-${bracketed(label)}-`}${end} ${into}:${to}`;
  },
};
