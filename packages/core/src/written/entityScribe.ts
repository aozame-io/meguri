/** How the statements of an entity relationship diagram of Mermaid are written. */
import { NO_THING } from '../brands';
import { columnOf } from '../database/row';
import { newShape } from '../file/fresh';
import { lookOf, type Tongue } from './drawn';
import { ENTITY, RELATION, rowOf, SUBGRAPH } from './entities';
import type { Grammar, Parts } from './lineGrammar';
import { quoted, type SaidEdge } from './saying';
import { labelOf } from './words';

const BOX = { x: 0, y: 0, width: 100, height: 30 };
export const TABLE_LOOK = lookOf(newShape('swimlane', NO_THING, BOX));

/** How many there can be, by the signs at the beginning and at the end of a line. */
const SIGNS: Readonly<Record<string, readonly [string, string]>> = {
  ERzeroToOne: ['|o', 'o|'],
  ERmandOne: ['||', '||'],
  ERzeroToMany: ['}o', 'o{'],
  ERoneToMany: ['}|', '|{'],
};
const isPlainName = (id: string): boolean =>
  /^[\p{L}_][\p{L}\p{N}_-]*$/u.test(id) &&
  !/^(?:direction|title|accTitle|accDescr|class|classDef|style|subgraph|end|one|many|zero|only|to|optionally|u)$/iu.test(
    id,
  );
const token = (id: string): string => (isPlainName(id) ? id : `"${id}"`);

const word = (text: string): string => {
  const clean = text.trim().replaceAll(/[^\p{L}\p{N}_[\]()-]+/gu, '_');
  return /^[\p{L}_]/u.test(clean) ? clean : `_${clean}`;
};
/** What Mermaid has no words for stands in the note. */
function row(text: string): string {
  const { keys, name, type, standard, note } = columnOf(text);
  const own = keys.filter((key) => key === 'PK' || key === 'FK' || key === 'UK');
  const said = [word(type === '' ? 'any' : type), word(name), own.join(', ')];
  const notes = [
    ...(keys.includes('NN') ? ['NOT NULL'] : []),
    ...keys.filter((key) => /^UK\d|^IX/u.test(key)),
    ...(standard === undefined ? [] : [`DEFAULT ${standard}`]),
    ...(note === undefined ? [] : [note]),
  ];
  return `${said.filter((one) => one !== '').join(' ')}${notes.length === 0 ? '' : ` ${quoted(notes.join(', '))}`}`;
}

export const ENTITY_TONGUE: Tongue = {
  isTight: true,
  shapeOf: () => 'swimlane',
  headOf: (key) => (Object.hasOwn(SIGNS, key) ? key : 'ERmandOne'),
  isTwoEnded: true,
  rows: (rows) =>
    rows
      .filter((one) => one !== '')
      .map((one) => rowOf(row(one)) ?? one)
      .join('\n'),
  isName: isPlainName,
};

function edge(
  { from, to, label, start, end, look }: SaidEdge,
  old: Parts = {},
  was?: SaidEdge,
): string {
  const isSame = was?.start === start && was.end === end && was.look.isDashed === look.isDashed;
  const signs = isSame
    ? `${old['start'] ?? ''}${/^[\w]/u.test(old['line'] ?? '') ? ` ${old['line'] ?? ''} ` : (old['line'] ?? '')}${old['end'] ?? ''}`
    : `${SIGNS[start]?.[0] ?? '||'}${look.isDashed ? '..' : '--'}${SIGNS[end]?.[1] ?? '||'}`;
  const [a, b] = [
    [from, old['fromWorn']],
    [to, old['toWorn']],
  ].map(([id = '', worn]) => `${token(id)}${worn === undefined ? '' : `:::${worn}`}`);
  const said =
    was?.label === label && old['label'] !== undefined ? old['label'].trim() : quoted(label);
  return `${a ?? ''} ${signs} ${b ?? ''} : ${said}`;
}
const worn = (old: Parts): string => (old['worn'] === undefined ? '' : `:::${old['worn']}`);

export const ENTITY_GRAMMAR: Grammar = {
  read(said, table) {
    if (table !== undefined) return said === '}' ? { kind: 'end' } : { kind: 'row', id: table };
    if (/^(?:direction|classDef|class|style|accTitle|accDescr|title)\b/u.test(said))
      return { kind: 'other' };
    const group = SUBGRAPH.exec(said);
    if (group !== null)
      return { kind: 'open', id: labelOf(group.groups?.['id'] ?? ''), found: group, names: ['id'] };
    if (said === 'end') return { kind: 'end' };
    const relation = RELATION.exec(said);
    if (relation !== null) return { kind: 'edge', found: relation, names: ['from', 'to'] };
    const entity = ENTITY.exec(said);
    if (entity === null) return { kind: 'other' };
    const { id = '', label, open, close } = entity.groups ?? {};
    return {
      kind: 'node',
      id: labelOf(id),
      found: entity,
      names: ['id'],
      tells: label !== undefined,
      opens: open !== undefined && close === undefined,
    };
  },
  token,
  idOf: labelOf,
  edge,
  isPlain: (id, { label, rows = '' }) => label === id && rows === '',
  node: (id, { label }, old = {}) =>
    `${token(id)}${label === id ? '' : `[${quoted(label)}]`}${worn(old)}`,
  bare: (id, old = {}) => `${token(id)}${worn(old)}`,
  row,
  group: (id, { label }) => `subgraph ${token(id)}${label === id ? '' : ` [${quoted(label)}]`}`,
  close: 'end',
  standard: () => TABLE_LOOK,
  hasDashes: true,
};
