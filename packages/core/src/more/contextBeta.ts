/** The newer C4 diagrams: `container api "API" "Serves orders." "Kotlin" :::team {` and `api --> db : "Reads" "SQL"`. */
import { keyOfArrow } from '../looks';
import type { Line, Shape } from '../model';
import {
  BOUNDARY_LOOK,
  calm,
  CONTEXT_KINDS,
  RELATION_LOOK,
  wrapped,
} from '../written/contextKinds';
import { SHAPES } from '../written/flowForms';
import { directionOf, drafting, type SketchEdge, type SketchLook } from '../written/sketch';
import { lookIn } from '../written/words';
import { graphOn } from './graph';
import type { Kind, Range, Statement } from './kind';
import { foundIn, linesOf, type Found } from './lines';
import { labelIn } from './side';

const TEXT = String.raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'`;
const ID = String.raw`\w+(?:-\w+)*`;
const TAGS = String.raw`(?<tags>(?:\s*:::${ID})*)`;
/** What each kind is called in its box, and how it looks. */
const KINDS: Readonly<Record<string, { readonly said: string; readonly look: SketchLook }>> = {
  person: CONTEXT_KINDS.Person,
  softwareSystem: CONTEXT_KINDS.System,
  container: CONTEXT_KINDS.Container,
  component: CONTEXT_KINDS.Component,
  group: { said: '', look: {} },
  deploymentNode: { said: 'Deployment Node', look: {} },
  infrastructureNode: { said: 'Infrastructure Node', look: {} },
};
const ELEMENT = new RegExp(
  String.raw`^(?<kind>${Object.keys(KINDS).join('|')})\s+(?<id>${ID})\s*(?<label>${TEXT})(?:\s*(?<descr>${TEXT}))?(?:\s*(?<made>${TEXT}))?(?:\s*instances\s*(?<many>${TEXT}))?${TAGS}\s*(?<open>\{\s*\}?)?$`,
  'du',
);
const RELATION = new RegExp(
  String.raw`^(?:(?<step>\d+)\s*:\s*)?(?<from>${ID})\s*(?<arrow><-->|-->|<--|---)\s*(?<to>${ID})(?:\s*:\s*(?<label>${TEXT})(?:\s*(?<made>${TEXT}))?)?${TAGS}$`,
  'du',
);
const STYLE = new RegExp(String.raw`^style\s+(?<name>${ID})\s+(?<look>\S.*)$`, 'u');
const ASIDE = /^(?:title|legend)(?:\s|$)/u;
const NAME = /^(?!(?:title|accTitle|accDescr|direction|legend|style)$)[a-z]\w{0,24}$/iu;

const heard = (text = ''): string =>
  text.slice(1, -1).replaceAll(/\\(?<sign>.)/gu, (_, sign: string) => (sign === 'n' ? '\n' : sign));
const spoken = (text: string): string =>
  `"${text.replaceAll(/["\\]/gu, String.raw`\$&`).replaceAll('\n', String.raw`\n`)}"`;

type Box = {
  readonly kind: string;
  readonly label: string;
  readonly descr: string;
  readonly made: string;
  readonly many: string;
};
const KIND_LINE = /^\[(?<said>[^:\]×]+?)(?: ×(?<many>[^:\]]+))?(?: ?: ?(?<made>.*))?\]$/u;
const kindLine = ({ kind, made, many }: Omit<Box, 'label' | 'descr'>): string => {
  const said = KINDS[kind]?.said ?? '';
  return said === ''
    ? ''
    : `[${said}${many === '' ? '' : ` ×${many}`}${made === '' ? '' : `: ${made}`}]`;
};
const joined = (lines: readonly string[]): string => lines.filter((line) => line !== '').join('\n');
const shownIn = (box: Box): string =>
  joined([
    box.label,
    kindLine({ ...box, made: box.made.replaceAll('\n', ' ') }),
    wrapped(box.descr),
  ]);
/** What stands in a box on the page. The line for its kind is missing in one that somebody has drawn. */
function boxIn(shown: string): Box | undefined {
  const lines = shown.split('\n');
  const found = lines.map((line) => KIND_LINE.exec(line)?.groups);
  const at = found.findIndex((one) =>
    Object.values(KINDS).some(({ said }) => said === one?.['said']),
  );
  if (at === -1) return undefined;
  const { said, made = '', many = '' } = found[at] ?? {};
  const [kind = ''] = Object.entries(KINDS).find(([, one]) => one.said === said) ?? [];
  return {
    kind,
    label: lines.slice(0, at).join('\n'),
    descr: calm(lines.slice(at + 1).join('\n')),
    made: made.trim(),
    many: many.trim(),
  };
}
const PARTS = '\u0000';
/** What stands behind a name, as one value. */
const packed = (descr: string, made: string): string =>
  descr === '' && made === '' ? '' : `${descr}${PARTS}${made}`;
const spelled = (value: string): string => {
  const [descr = '', made = ''] = value.split(PARTS);
  return (made === '' ? [descr] : [descr, made]).map(spoken).join(' ');
};
/** From the end of one part to the end of the last one that is there. */
const behind = ({ words, at }: Found, first: string, others: readonly string[]): Range => {
  const last = others.findLast((name) => words[name] !== undefined);
  const [, from] = at(first);
  return [from, last === undefined ? from : at(last)[1]];
};
const saidOn = (line: Line): { label: string; made: string; step: string } => {
  const {
    step = '',
    label = '',
    made = '',
  } = /^(?:(?<step>\d+): ?)?(?<label>[\s\S]*?)(?:(?:^|\n)\[(?<made>[^\n]*)\])?$/u.exec(
    labelIn(line),
  )?.groups ?? {};
  return { step, label: calm(label), made };
};
const tagsIn = (tags = ''): string[] =>
  tags.split(':::').flatMap((tag) => (tag.trim() === '' ? [] : [tag.trim()]));

const isPerson = ({ shape }: Shape): boolean => /actor|person|user/iu.test(shape);

export const CONTEXT_BETA: Kind = {
  header: /^c4-beta(?![\w-])/u,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(
      text,
      /^c4-beta(?:[^\S\n]+(?:context|container|component|dynamic|deployment)(?![\w-]))?(?!\S)/u,
    );
    const says: Statement[] = [{ at: head.at }];
    const draft = drafting();
    const styles = new Map<string, SketchLook & { shape?: string | undefined }>();
    lines.forEach(({ said }) => {
      const { name = '', look = '' } = STYLE.exec(said)?.groups ?? {};
      if (name === '') return;
      const shape = SHAPES.get(
        /(?:^|,)\s*shape\s*:\s*(?<form>[\w-]+)/u.exec(look)?.groups?.['form'] ?? '',
      );
      styles.set(name, {
        ...styles.get(name),
        ...lookIn(look),
        ...(shape === undefined ? {} : { shape }),
      });
    });
    const lookFor = (names: readonly string[]) => {
      const all: SketchLook & { shape?: string | undefined } = {};
      names.forEach((name) => {
        Object.assign(all, styles.get(name));
      });
      return all;
    };
    const edges: { at: number; edge: SketchEdge }[] = [];
    const open: string[] = [];
    const known = new Set<string>();
    lines.forEach((line) => {
      const element = foundIn(line, ELEMENT);
      if (element !== undefined) {
        const { words, at } = element;
        const { id = '', kind = '', open: brace = '' } = words;
        if (known.has(id)) throw wrong(line);
        known.add(id);
        const [label, descr, made, many] = ['label', 'descr', 'made', 'many'].map((part) =>
          heard(words[part]),
        );
        const box = {
          kind,
          label: label ?? '',
          descr: descr ?? '',
          made: made ?? '',
          many: many ?? '',
        };
        const { shape = kind === 'person' ? 'roundedRectangle' : 'rectangle', ...look } = lookFor([
          kind,
          ...tagsIn(words['tags']),
        ]);
        const parent = open.at(-1);
        const more = behind(element, 'label', ['descr', 'made']);
        const place = { label: at('label'), kind: at('kind') };
        if (brace === '{') {
          const title = [box.label.replaceAll('\n', ' '), kindLine({ ...box, made: '' })];
          draft.openGroup(id, title.filter((part) => part !== '').join(' '), {
            look: { ...BOUNDARY_LOOK, ...look },
          });
          open.push(id);
        } else
          draft.node(id, { label: shownIn(box), shape, look: { ...KINDS[kind]?.look, ...look } });
        says.push({
          id,
          name: id,
          at: line.at,
          isNode: true,
          parent,
          words: brace === '{' ? { title: at('label') } : { ...place, more },
        });
        return;
      }
      const relation = foundIn(line, RELATION);
      if (relation !== undefined) {
        const { words, at } = relation;
        const { from = '', to = '', arrow = '', step } = words;
        const isBack = arrow === '<--';
        const made = heard(words['made']);
        const edge: SketchEdge = {
          from: isBack ? to : from,
          to: isBack ? from : to,
          label: joined([
            `${step === undefined ? '' : `${step}: `}${wrapped(heard(words['label']))}`.trim(),
            made === '' ? '' : `[${made}]`,
          ]),
          start: arrow === '<-->' ? 'classic' : 'none',
          end: arrow === '---' ? 'none' : 'classic',
          look: { ...RELATION_LOOK, ...lookFor(tagsIn(words['tags'])) },
        };
        draft.edges.push(edge);
        edges.push({ at: says.length, edge });
        says.push({
          at: line.at,
          words: {
            ...(step === undefined ? {} : { step: at('step') }),
            from: at(isBack ? 'to' : 'from'),
            to: at(isBack ? 'from' : 'to'),
            said: behind(relation, 'to', ['label', 'made']),
          },
        });
        return;
      }
      if (line.said === '}' && open.length > 0) {
        draft.closeGroup();
        says.push({ at: line.at, closes: open.pop() });
        return;
      }
      const turn = /^direction\s+(?<to>TB|BT|LR|RL)$/u.exec(line.said)?.groups?.['to'];
      if (turn !== undefined && open.length === 0) draft.turn(directionOf(turn) ?? 'down');
      else if (!ASIDE.test(line.said) && !STYLE.test(line.said)) throw wrong(line);
      says.push({ at: line.at });
    });
    return graphOn(draft.finish(), home, says, edges);
  },
  valuesOf(thing) {
    if (thing.kind === 'line') {
      const { step, label, made } = saidOn(thing);
      return { step, said: packed(label, made) };
    }
    const shown = labelIn(thing);
    const title = shown.replaceAll('\n', ' ').replace(/ ?\[[^\]]*\]$/u, '');
    const box = boxIn(shown);
    return box === undefined
      ? { title, label: shown, more: '', kind: '' }
      : { title, label: box.label, kind: box.kind, more: packed(box.descr, box.made) };
  },
  write(field, value) {
    if (field === 'label' || field === 'title') return spoken(value);
    if (field === 'more') return value === '' ? '' : ` ${spelled(value)}`;
    if (field === 'said') return value === '' ? '' : ` : ${spelled(value)}`;
    return value === '' ? undefined : value;
  },
  closing: '}',
  anew({ thing, label, name, parent }) {
    if (thing.kind !== 'shape' || thing.shape === 'text') return undefined;
    if (thing.container) return `group ${name} ${spoken(label.replaceAll('\n', ' '))} {`;
    const box = boxIn(label);
    const usual = isPerson(thing)
      ? 'person'
      : parent === undefined
        ? 'softwareSystem'
        : 'container';
    const { kind, label: said, descr, made } = box ?? { kind: usual, label, descr: '', made: '' };
    const more = packed(descr, made);
    return `${kind} ${name} ${spoken(said)}${more === '' ? '' : ` ${spelled(more)}`}`;
  },
  edge(from, to, _, line) {
    const { step, label, made } = saidOn(line);
    const [start, end] = [line.start, line.end].map((head) => keyOfArrow(head) !== 'none');
    const arrow =
      start === end ? (start === true ? '<-->' : '---') : start === true ? '<--' : '-->';
    const said = packed(label, made);
    return `${step === '' ? '' : `${step}: `}${from} ${arrow} ${to}${said === '' ? '' : ` : ${spelled(said)}`}`;
  },
  isName: (name) => NAME.test(name),
};
