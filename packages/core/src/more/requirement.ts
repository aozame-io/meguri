/** Requirement diagrams: `requirement a { id: 1 }`, `element b { … }` and `b - satisfies -> a`. */
import type { Line } from '../model';
import { quoted } from '../written/saying';
import { directionOf, drafting, type SketchEdge } from '../written/sketch';
import { classes, labelOf } from '../written/words';
import { graphOn } from './graph';
import type { Kind, Range, Statement, Values } from './kind';
import { foundIn, linesOf } from './lines';
import { labelIn } from './side';

const KINDS = [
  'requirement',
  'functionalRequirement',
  'interfaceRequirement',
  'performanceRequirement',
  'physicalRequirement',
  'designConstraint',
  'element',
] as const;
const NAME = String.raw`"[^"]*"|\w[^:,{}<>\-="\n]*?`;
const BOX = new RegExp(
  String.raw`^(?<kind>${KINDS.join('|')})\s+(?<name>${NAME})\s*(?::::\s*(?<worn>[\w\s,]+?)\s*)?\{(?<body>[\s\S]*)\}$`,
  'diu',
);
const RELATIONS = 'contains|copies|derives|satisfies|verifies|refines|traces';
const RIGHT = new RegExp(
  String.raw`^(?<from>${NAME})\s*-\s*(?<label>${RELATIONS})\s*->\s*(?<to>${NAME})$`,
  'diu',
);
const LEFT = new RegExp(
  String.raw`^(?<to>${NAME})\s*<-\s*(?<label>${RELATIONS})\s*-\s*(?<from>${NAME})$`,
  'diu',
);
const TURN = /^direction\s+(?<to>TB|BT|LR|RL)$/iu;
const WORN = new RegExp(String.raw`^(?<name>${NAME})\s*:::\s*(?<worn>[\w\s,]+)$`, 'u');
const FIELD =
  /^[^\S\n]*(?<key>id|text|risk|verifyMethod|type|docRef)\s*:\s*(?<value>\S.*?)\s*$/gimu;
/** The fields by their names in the text, and as they stand in a box. */
const SHOWN: Readonly<Record<string, string>> = {
  id: 'ID',
  text: 'Text',
  risk: 'Risk',
  verifymethod: 'Verification',
  type: 'Type',
  docref: 'Doc ref',
};
const WORDS: Readonly<Record<string, RegExp>> = {
  risk: /^(?:low|medium|high)$/iu,
  verifymethod: /^(?:analysis|demonstration|inspection|test)$/iu,
};
const SPELLED: Readonly<Record<string, string>> = {
  verifymethod: 'verifymethod',
  docref: 'docRef',
};
/** A name that begins with a word of the language needs quotes. */
const PLAIN =
  /^(?!(?:id|text|risk|verifymethod|low|medium|high|analysis|demonstration|inspection|test|element|type|docref|style|class|classdef|direction|title|(?:functional|interface|performance|physical)?requirement|designconstraint|contains|copies|derives|satisfies|verifies|refines|traces|acc(?:title|descr))\b)[a-z][\w ./]*$/iu;
const spell = (value: string): string => (PLAIN.test(value) ? value : quoted(value));

const spaced = (kind: string): string =>
  kind
    .replaceAll(/(?<=[a-z])[A-Z]/gu, (letter) => ` ${letter}`)
    .replace(/^./u, (one) => one.toUpperCase());
const kindBy = new Map(KINDS.map((kind) => [kind.toLowerCase(), kind]));

type Box = { readonly kind: string; readonly name: string; readonly fields: Values };
const shownIn = ({ kind, name, fields }: Box): string =>
  [
    `«${spaced(kind)}»`,
    name,
    ...Object.entries(SHOWN).flatMap(([key, shown]) => {
      const value = fields[key] ?? '';
      return value === '' ? [] : [`${shown}: ${value}`];
    }),
  ].join('\n');
/** What stands in a box on the page. */
function boxIn(label: string): Box {
  const lines = label.split('\n').filter((line) => line !== '');
  const title = /^(?:«|<<)(?<kind>.*)(?:»|>>)$/u.exec(lines[0] ?? '')?.groups?.['kind'];
  const kind = kindBy.get((title ?? '').replaceAll(/\s/gu, '').toLowerCase()) ?? '';
  const [name = '', ...rest] = title === undefined ? lines : lines.slice(1);
  const fields = new Map<string, string>(Object.keys(SHOWN).map((key) => [key, '']));
  let last: string | undefined;
  rest.forEach((line) => {
    const found = Object.entries(SHOWN).find(([, shown]) =>
      line.toLowerCase().startsWith(`${shown.toLowerCase()}:`),
    );
    if (found !== undefined) {
      last = found[0];
      fields.set(last, line.slice(found[1].length + 1).trim());
    } else if (last !== undefined) fields.set(last, `${fields.get(last) ?? ''} ${line}`.trim());
  });
  return { kind, name, fields: Object.fromEntries(fields) };
}
const relationIn = (line: Line): string =>
  labelIn(line)
    .replaceAll(/[«»<>\s]/gu, '')
    .toLowerCase();
const isRelation = (word: string): boolean => new RegExp(`^(?:${RELATIONS})$`, 'u').test(word);

export const REQUIREMENT: Kind = {
  header: /^requirementDiagram\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^requirementDiagram\b/iu, { block: ['{', '}'] });
    const says: Statement[] = [{ at: head.at }];
    const draft = drafting();
    const worn = classes();
    const edges: { at: number; edge: SketchEdge }[] = [];
    lines.forEach((line) => {
      const box = foundIn(line, BOX);
      if (box !== undefined) {
        const { words, at } = box;
        const name = labelOf(words['name'] ?? '');
        const [from, to] = at('body');
        const end = line.at[1] - 1;
        const last = text.lastIndexOf('\n', end - 1) + 1;
        const empty: Range = last > line.at[0] ? [last, last] : [end, end];
        const places = new Map<string, Range>();
        const fields = new Map<string, string>();
        [...text.slice(from, to).matchAll(FIELD)].forEach(({ 0: part, index, groups }) => {
          const key = groups?.['key']?.toLowerCase() ?? '';
          if (fields.has(key)) return;
          const first = from + index + part.length - part.trimStart().length;
          places.set(key, [first, first + part.trim().length]);
          fields.set(key, labelOf(groups?.['value'] ?? ''));
        });
        const kind = kindBy.get((words['kind'] ?? '').toLowerCase()) ?? 'requirement';
        const own =
          kind === 'element' ? ['type', 'docref'] : ['id', 'text', 'risk', 'verifymethod'];
        const known = own.map((key) => [key, places.get(key) ?? empty] as const);
        draft.node(name, {
          label: shownIn({ kind, name, fields: Object.fromEntries(fields) }),
        });
        worn.wear(name, words['worn'] ?? '');
        says.push({
          id: name,
          name,
          at: line.at,
          isNode: true,
          words: { kind: at('kind'), name: at('name'), ...Object.fromEntries(known) },
        });
        return;
      }
      const relation = foundIn(line, RIGHT) ?? foundIn(line, LEFT);
      if (relation !== undefined) {
        const { words, at } = relation;
        const label = (words['label'] ?? '').toLowerCase();
        const edge: SketchEdge = {
          from: labelOf(words['from'] ?? ''),
          to: labelOf(words['to'] ?? ''),
          label: `«${label}»`,
          start: 'none',
          end: 'open',
          look: label === 'contains' ? {} : { dash: [6, 4] },
        };
        draft.edges.push(edge);
        edges.push({ at: says.length, edge });
        says.push({
          at: line.at,
          words: { label: at('label'), from: at('from'), to: at('to') },
        });
        return;
      }
      const turn = TURN.exec(line.said)?.groups?.['to'];
      if (turn === undefined) {
        const own = WORN.exec(line.said)?.groups;
        if (own === undefined) {
          if (!worn.read(line.said)) throw wrong(line);
          const about = foundIn(
            line,
            /^(?:class|style)\s+(?<names>[^\s,]+(?:\s*,\s*[^\s,]+)*)\s/diu,
          );
          const [start = 0] = about?.at('names') ?? [];
          const refs = [...(about?.words['names'] ?? '').matchAll(/[^\s,]+/gu)].map(
            ({ 0: name, index }) =>
              ({ name, at: [start + index, start + index + name.length] }) as const,
          );
          says.push({ at: line.at, refs, least: Math.min(1, refs.length) });
          return;
        }
        worn.wear(labelOf(own['name'] ?? ''), own['worn'] ?? '');
      } else {
        draft.turn(directionOf(turn) ?? 'down');
      }
      says.push({ at: line.at });
    });
    const looks = worn.looksOf(draft.nodes.keys());
    looks.forEach((look, id) => {
      draft.node(id, { look });
    });
    return graphOn(draft.finish(), home, says, edges);
  },
  valuesOf(thing) {
    if (thing.kind === 'line') return { label: relationIn(thing) };
    const { kind, fields } = boxIn(labelIn(thing));
    return { kind, ...fields };
  },
  nameIn(thing) {
    const { name } = boxIn(labelIn(thing));
    return name === '' ? undefined : name;
  },
  write(field, value, old) {
    if (field === 'label') return isRelation(value) ? value : undefined;
    if (field === 'kind') return value === '' ? undefined : value;
    if (!(field in SHOWN)) return old.startsWith('"') ? quoted(value) : spell(value);
    if (value === '') return '';
    const word = WORDS[field];
    if (word !== undefined && !word.test(value)) return undefined;
    const said = `${SPELLED[field] ?? field}: ${word === undefined ? spell(value) : value.toLowerCase()}`;
    return old === '' ? `    ${said}\n` : said;
  },
  anew({ thing, label, name }) {
    if (thing.kind !== 'shape' || thing.container || thing.shape === 'text') return undefined;
    const { kind } = boxIn(label);
    return label === '' ? undefined : `${kind === '' ? 'requirement' : kind} ${spell(name)} {\n  }`;
  },
  edge(from, to, _, line) {
    const label = relationIn(line);
    return `${spell(from)} - ${isRelation(label) ? label : 'traces'} -> ${spell(to)}`;
  },
};
