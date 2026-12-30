/** Block diagrams: `columns 3 a b["B"]:2`. All blocks stand on a grid, in the order of the text. */
import { arrowOf } from '../looks';
import { NO_ARROW, type Line, type Shape } from '../model';
import { BRACKETS } from '../written/flowForms';
import { quoted } from '../written/saying';
import { classes } from '../written/words';
import { boxesOf, groupOf, headOf, rowOf, turned, type Block } from './blockPlaces';
import { apart, HEADER, tokensIn, withText, wordsIn, type Token } from './blockText';
import type { Kind, Statement } from './kind';
import { counted, linesOf } from './lines';
import { sheetFor } from './sheet';
import { labelIn } from './side';

const ARROWS: Readonly<Record<string, string>> = { x: 'doubleArrow', y: 'doubleArrow' };
const TURNS: Readonly<Record<string, number>> = { left: 180, up: 270, down: 90, y: 90 };
const FORMS: Readonly<Record<string, string>> = {
  circle: 'ellipse',
  roundedRectangle: 'rectangle',
};
/** No diagram has more columns. */
const MOST = 1000;
/** A name that a block can get without being read as something else. */
const NAME =
  /^(?!(?:space|end|block|columns|style|class|classDef|default|linkStyle|interpolate|acc\w*)$)[a-z]\w{0,19}$/iu;

type Edge = {
  at: number;
  from: string;
  to: string;
  label: string;
  link: string;
  start: string;
};
const headAt = (sign: string | undefined): Line['end'] => {
  const name = { '>': 'classic', '<': 'classic', x: 'cross', o: 'oval' }[sign ?? ''];
  return name === undefined ? NO_ARROW : arrowOf(name, NO_ARROW);
};
const isMention = (one: Statement | undefined): one is Statement =>
  one?.least === 1 && one.refs?.[0]?.at.join(',') === one.at.join(',');
/** `a --> b` where both stand elsewhere too is one statement. */
function whole(says: Statement[], edge: Edge): Edge {
  const [from, link, to] = says.slice(-3);
  if (link === undefined || !isMention(from) || !isMention(to)) return edge;
  const words = { from: from.at, ...link.words, to: to.at };
  says.splice(-3, 3, { at: [from.at[0], to.at[1]], words });
  return { ...edge, at: says.length - 1 };
}

export const BLOCK: Kind = {
  header: /^block(?:-beta)?(?![\w:-])/iu,
  tell(text, home) {
    const sheet = sheetFor(home);
    const { draw, join, things, measure } = sheet;
    const { from: first, tokens } = tokensIn(text);
    const { head, wrong } = linesOf(text, HEADER);
    const says: Statement[] = [{ at: [head.at[0], first] }];
    const root = groupOf({ at: undefined, id: '', home: undefined, size: 1 });
    const blocks = new Map<string, Block>();
    const worn = classes();
    const edges: Edge[] = [];
    const open: Block[] = [root];
    let last: string | undefined;
    let waiting: Edge | undefined;
    const nameOf = counted();
    const fail = (token: Token): Error =>
      wrong({ said: text.slice(...token.at), at: token.at, indent: undefined });
    tokens.forEach((token) => {
      const { groups, at, placeOf } = token;
      const inside = open.at(-1) ?? root;
      const isLink = groups['link'] !== undefined || groups['stop'] !== undefined;
      if (
        waiting !== undefined &&
        (isLink || groups['id'] === undefined || groups['group'] !== undefined)
      )
        throw fail(token);
      if (groups['look'] !== undefined) {
        const said = groups['look'].trimEnd();
        if (!worn.read(said)) throw fail(token);
        const { names = '' } =
          /^(?:class|style)\s+(?<names>\w+(?:\s*,\s*\w+)*)/u.exec(said)?.groups ?? {};
        const start = at[0] + said.indexOf(names, said.indexOf(' '));
        const refs = [...names.matchAll(/\w+/gu)].map(
          ({ 0: name, index }) =>
            ({ name, at: [start + index, start + index + name.length] }) as const,
        );
        says.push({ at, refs, least: Math.min(1, refs.length) });
      } else if (groups['columns'] !== undefined) {
        inside.columns =
          groups['columns'] === 'auto'
            ? undefined
            : Math.min(MOST, Math.max(1, Number(groups['columns'])));
        says.push({ at });
      } else if (groups['space'] !== undefined) {
        inside.inner.push(Math.min(MOST, Number(groups['spaces'] ?? 1)));
        says.push({ at });
      } else if (groups['end'] !== undefined) {
        if (inside === root) throw fail(token);
        open.pop();
        says.push({ at, closes: inside.id });
      } else if (isLink) {
        if (last === undefined) throw fail(token);
        const label = groups['text'] === undefined ? '' : wordsIn(groups['text']);
        waiting = {
          at: says.length,
          from: last,
          to: '',
          label,
          link: groups['link'] ?? groups['stop'] ?? '',
          start: groups['start'] ?? groups['link'] ?? '',
        };
        says.push({ at, words: { label: groups['text'] === undefined ? at : placeOf('text') } });
        return;
      } else {
        const id = groups['open'] === undefined ? (groups['id'] ?? '') : nameOf('block\n');
        const isGroup = groups['open'] !== undefined || groups['group'] !== undefined;
        const words = groups['label'] ?? groups['arrow'];
        const known = blocks.get(id);
        if (known !== undefined && isGroup) throw fail(token);
        const size = Math.min(MOST, Number(groups['size'] ?? 1));
        const own = { at: says.length, id, home: inside, size };
        const block =
          known ??
          (isGroup
            ? groupOf(own)
            : { ...groupOf(own), label: id, form: 'rectangle', isGroup: false });
        if (words !== undefined) block.label = wordsIn(words);
        const bracket = BRACKETS.find(
          ({ open: a, close: b }) => a === groups['left'] && b === groups['right'],
        );
        if (bracket !== undefined && !isGroup)
          [block.form, block.flipped] = [bracket.shape, bracket.flipped];
        if (groups['ways'] !== undefined) {
          const [way = 'right'] = /[a-z]+/u.exec(groups['ways']) ?? [];
          [block.form, block.turn] = [ARROWS[way] ?? 'singleArrow', TURNS[way] ?? 0];
        }
        const [, end] = groups['id'] === undefined ? at : placeOf('id');
        const label =
          words === undefined
            ? ([end, end] as const)
            : placeOf(groups['label'] === undefined ? 'arrow' : 'label');
        if (known === undefined) {
          blocks.set(id, block);
          inside.inner.push(block);
          says.push({
            id,
            name: id,
            parent: inside === root ? undefined : inside.id,
            at,
            isNode: true,
            words: groups['open'] === undefined ? { label } : {},
          });
        } else
          says.push({
            at,
            refs: [{ name: id, at: groups['id'] === undefined ? at : placeOf('id') }],
            least: 1,
          });
        if (waiting !== undefined) edges.push(whole(says, { ...waiting, to: id }));
        waiting = undefined;
        last = id;
        if (isGroup) open.push(block);
      }
      if (groups['id'] === undefined || groups['group'] !== undefined) last = undefined;
    });
    if (waiting !== undefined || open.length > 1)
      throw fail(tokens.at(-1) ?? { at: head.at, groups: {}, placeOf: () => head.at });

    const looks = worn.looksOf(blocks.keys());
    const shapes = new Map<string, Shape>();
    boxesOf(root, measure).forEach((box, one) => {
      const { id, at, turn, form, flipped, label, home: outer } = one;
      const parent = shapes.get(outer?.id ?? '');
      const look = looks.get(id);
      const shape = one.isGroup
        ? draw(id, 'swimlane', box, label, {
            parent,
            look: { fill: '#f1f5fb', stroke: '#8aa0c0', ...look },
            change: { params: { startSize: headOf(one) }, foldable: false },
          })
        : draw(id, FORMS[form] ?? form, turned(box, turn), label, {
            parent,
            look,
            rounded: form === 'roundedRectangle' ? true : undefined,
            change: { flipX: flipped, ...(turn === 0 ? {} : { rotation: turn }) },
          });
      shapes.set(id, shape);
      const said = says[at ?? -1];
      if (at !== undefined && said !== undefined)
        says[at] = { ...said, id: shape.id, parent: parent?.id };
    });
    const keyOf = counted();
    edges.forEach(({ at, from, to, label, link, start }) => {
      const [a, b] = [shapes.get(from), shapes.get(to)];
      if (a === undefined || b === undefined) return;
      const change = { start: headAt(start[0]), end: headAt(link.at(-1)) };
      const look = {
        ...(link.includes('=') ? { strokeWidth: 3 } : {}),
        ...(link.includes('.') ? { dash: [3, 3] } : {}),
      };
      const line = join(keyOf(`${from} > ${to}`), a, b, label, change, look);
      const said = says[at];
      if (said !== undefined) says[at] = { ...said, id: line.id };
    });
    says.forEach((one, i) => {
      if (one.closes !== undefined)
        says[i] = { ...one, closes: shapes.get(one.closes)?.id ?? one.closes };
    });
    return { things, says };
  },
  valuesOf: (thing) => ({ label: labelIn(thing) }),
  write(field, value, old) {
    if (field !== 'label') return value;
    if (old === '') return `["${quoted(value).slice(1, -1)}"]`;
    // A line that had no text
    if (!old.startsWith('"')) return value === '' ? undefined : withText(old, value);
    return quoted(value);
  },
  isName: (name) => NAME.test(name),
  order: (thing, side) => (thing.kind === 'shape' ? rowOf(thing, side) : 0),
  anew({ thing, label, name }) {
    if (thing.kind !== 'shape' || thing.container || thing.shape === 'text') return undefined;
    const rounded = thing.shape === 'rectangle' && thing.look.rounded;
    const form = rounded ? 'roundedRectangle' : thing.shape === 'ellipse' ? 'circle' : thing.shape;
    const { open, close } = BRACKETS.find(({ shape, flipped }) => shape === form && !flipped) ?? {
      open: '[',
      close: ']',
    };
    return label === name && open === '[' ? name : `${name}${open}${quoted(label)}${close}`;
  },
  edge(from, to, label, line) {
    const link = `${line.look.strokeWidth >= 3 ? '==' : '--'}${line.end.head === 'none' ? (line.look.strokeWidth >= 3 ? '=' : '-') : '>'}`;
    return `${from} ${label === '' ? link : withText(link, label)} ${to}`;
  },
  plainer: apart,
  isPlotted: true,
};
