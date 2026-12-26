/** Entity relationship diagrams of Mermaid: `CUSTOMER ||--o{ ORDER : places`. */
import { withNote } from '../database/row';
import { bare, readLines } from './lines';
import { directionOf, drafting, type Sketch } from './sketch';
import { classes, labelOf } from './words';

const NAME = String.raw`(?:"[^"]*"|[\p{L}\p{N}_][\p{L}\p{N}_.-]*?)`;
const COUNTS: Readonly<Record<string, string>> = {
  '|o': 'ERzeroToOne',
  'o|': 'ERzeroToOne',
  '||': 'ERmandOne',
  '}o': 'ERzeroToMany',
  'o{': 'ERzeroToMany',
  '}|': 'ERoneToMany',
  '|{': 'ERoneToMany',
  'one or zero': 'ERzeroToOne',
  'zero or one': 'ERzeroToOne',
  'one or more': 'ERoneToMany',
  'one or many': 'ERoneToMany',
  'many(1)': 'ERoneToMany',
  '1+': 'ERoneToMany',
  'zero or more': 'ERzeroToMany',
  'zero or many': 'ERzeroToMany',
  'many(0)': 'ERzeroToMany',
  '0+': 'ERzeroToMany',
  'only one': 'ERmandOne',
  '1': 'ERmandOne',
};
const escaped = (text: string): string => text.replaceAll(/[|{}()+]/gu, String.raw`\$&`);
const COUNT = Object.keys(COUNTS).map(escaped).join('|');
export const RELATION = new RegExp(
  String.raw`^(?<from>${NAME})(?::::(?<fromWorn>[\w,-]+))?\s*(?<start>${COUNT})\s*(?<line>--|\.\.|optionally to|to)\s*(?<end>${COUNT})\s*(?<to>${NAME})(?::::(?<toWorn>[\w,-]+))?\s*(?::(?<label>.*))?$`,
  'du',
);
export const ENTITY = new RegExp(
  String.raw`^(?<id>${NAME})\s*(?:\[(?<label>[^\]]*)\])?(?::::(?<worn>[\w,-]+))?\s*(?<open>\{)?(?<close>\s*\})?$`,
  'du',
);
export const SUBGRAPH = /^subgraph\s+(?<id>"[^"]*"|[^\s[]+)\s*(?:\[(?<label>.*)\])?$/du;
const FIELD =
  /^(?<type>\S+)\s+(?<name>\S+)(?:\s+(?<keys>(?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*))?(?:\s+"(?<note>[^"]*)")?$/u;

/** A row as it is read by a person, or nothing for a line that is none. */
export function rowOf(line: string): string | undefined {
  const field = FIELD.exec(line)?.groups;
  if (field === undefined) return undefined;
  const { type = '', name = '', keys, note } = field;
  const own = keys?.split(',').map((key) => key.trim()) ?? [];
  const isKey = name.startsWith('*') && !own.includes('PK');
  // Mermaid has no words of its own for what has to be filled in
  const [, needed, rest = ''] = /^(NOT NULL(?:, |$))?(.*)$/su.exec(labelOf(note ?? '')) ?? [];
  const all = [...(isKey ? ['PK'] : []), ...own, ...(needed === undefined ? [] : ['NN'])];
  const row = `${all.length === 0 ? '' : `${all.join(', ')}  `}${name.replace(/^\*/u, '')}: ${type}`;
  return withNote(row, rest);
}

export function readEntities(whole: string): Sketch {
  const draft = drafting();
  const looks = classes();
  const tables = new Map<string, string[]>();
  let current: string[] | undefined;

  const entity = (name: string, worn?: string): string => {
    const id = labelOf(name);
    if (worn !== undefined) looks.wear(id, worn);
    if (draft.groups.has(id)) return id;
    draft.node(id);
    if (!tables.has(id)) tables.set(id, []);
    return id;
  };
  readLines(bare(whole), [
    [
      /^(?<line>.*)$/u,
      ({ line = '' }) => {
        if (current === undefined) return false;
        if (line === '}') {
          current = undefined;
          return true;
        }
        const row = rowOf(line);
        if (row === undefined) return null;
        current.push(row);
        return true;
      },
    ],
    [/^direction\s+(?<to>\w+)$/u, ({ to }) => draft.turn(directionOf(to) ?? 'down')],
    [/^(?<line>(?:classDef|class|style)\s.*)$/u, ({ line = '' }) => looks.read(line)],
    [/^(?:accTitle|accDescr|title)\b/u, () => undefined],
    [SUBGRAPH, ({ id = '', label }) => draft.openGroup(labelOf(id), labelOf(label ?? id))],
    [/^end$/u, () => draft.closeGroup()],
    [
      RELATION,
      ({ from = '', to = '', start = '', end = '', line, label = '', fromWorn, toWorn }) => {
        draft.edges.push({
          from: entity(from, fromWorn),
          to: entity(to, toWorn),
          label: labelOf(label),
          start: COUNTS[start] ?? 'none',
          end: COUNTS[end] ?? 'none',
          look: line === '..' || line === 'optionally to' ? { dash: [3, 3] } : {},
        });
      },
    ],
    [
      ENTITY,
      ({ id = '', label, worn, open, close }) => {
        const named = entity(id, worn);
        if (label !== undefined) draft.node(named, { label: labelOf(label) });
        if (open !== undefined && close === undefined) current = tables.get(named);
      },
    ],
  ]);
  const looksOf = looks.looksOf(draft.nodes.keys());
  tables.forEach((rows, id) => {
    draft.node(id, {
      shape: 'swimlane',
      areColumns: true,
      rows: rows.length === 0 ? [] : [rows],
      look: looksOf.get(id),
    });
  });
  return draft.finish();
}
