/** How the statements of a class diagram of Mermaid are written. */
import { CLASS, HEADS, idOf, MEMBER, memberOf, NAMESPACE, NOTE, RELATION, SIGN } from './classes';
import type { Tongue } from './drawn';
import { TABLE_LOOK } from './entityScribe';
import type { Grammar, Parts, Statement } from './lineGrammar';
import { quoted, spelledOpen, type SaidEdge } from './saying';

const isPlainName = (id: string): boolean =>
  /^[\p{L}_][\p{L}\p{N}_]*$/u.test(id) &&
  !/^(?:class|classDef|cssClass|style|note|namespace|direction|title|accTitle|accDescr|link|click|callback|href|call|end|default)$/iu.test(
    id,
  );
const token = (id: string): string => (isPlainName(id) ? id : `\`${id}\``);

/** The sign at the beginning and at the end of a line for each head. */
const SIGNS = new Map(
  ['blockHollow', 'diamond', 'diamondHollow', 'open', 'oval'].map((head) => {
    const signs = Object.keys(HEADS).filter((sign) => HEADS[sign] === head);
    return [head, [signs[0] ?? '', signs.at(-1) ?? '']] as const;
  }),
);

/** `#` at the beginning says who sees a member. */
function row(text: string): string {
  const [, sees = '', rest = ''] = /^(#(?!\w+;))?(.*)$/su.exec(text.trim()) ?? [];
  const said = (all: string): string => `${sees}${spelledOpen(all, /[{};<>]/gu)}`;
  const line = rest.replaceAll('\n', ' ');
  const inner = line.replaceAll(/(?<=\w)<(?<of>[^<>]*)>/gu, '~$<of>~');
  const generic = said(inner.replaceAll(/(?<=\w)<(?<of>[^<>]*)>/gu, '~$<of>~'));
  // `List~int~`, where that is read as it stands here
  return memberOf(generic) === memberOf(said(line)) ? generic : said(line);
}
const isMethod = (text: string): boolean => text.includes('(');

export const CLASS_TONGUE: Tongue = {
  isTight: true,
  shapeOf: ({ shape }) => (shape === 'note' ? 'note' : 'swimlane'),
  headOf: (key) => {
    const wide = key.replace('Thin', '');
    if (SIGNS.has(wide)) return wide;
    return key === 'none' ? 'none' : 'open';
  },
  isTwoEnded: true,
  notes: 'free',
  hasLoneGroups: true,
  rows(rows) {
    const all = rows.map((one) => memberOf(row(one))).filter((one) => one !== '');
    return [...all.filter((one) => !isMethod(one)), ...all.filter(isMethod)].join('\n');
  },
  titled(label) {
    const { kind, name = '' } =
      /^«(?<kind>[^»\n<>]+)»\n(?<name>[\s\S]*)$/u.exec(label)?.groups ?? {};
    return kind === undefined ? { kind, label } : { kind: kind.trim(), label: name };
  },
  isName: isPlainName,
};

/** A name as it was written before, with what the class is made of. */
const nameAt = (id: string, before = ''): string => (idOf(before) === id ? before : token(id));
/** What stands at the end of a line. */
function atEnd(text: string | undefined, before: string | undefined, isSame: boolean): string[] {
  if (isSame && before !== undefined) return [before];
  return text === undefined || text === '' ? [] : [quoted(text)];
}
function edge(
  { from, to, label, start, end, startLabel, endLabel, look }: SaidEdge,
  old: Parts = {},
  was?: SaidEdge,
): string {
  const same = <K extends keyof SaidEdge>(key: K, now: SaidEdge[K]): boolean => was?.[key] === now;
  const line = was?.look.isDashed === look.isDashed ? old['line'] : undefined;
  const signs = [
    same('start', start) ? (old['start'] ?? '') : (SIGNS.get(start)?.[0] ?? ''),
    line ?? (look.isDashed ? '..' : '--'),
    same('end', end) ? (old['end'] ?? '') : (SIGNS.get(end)?.[1] ?? ''),
  ].join('');
  const said = same('label', label) ? old['label']?.trim() : spelledOpen(label, /[:;{}]/gu);
  return [
    nameAt(from, old['from']),
    ...atEnd(startLabel, old['startLabel'], same('startLabel', startLabel)),
    signs,
    ...atEnd(endLabel, old['endLabel'], same('endLabel', endLabel)),
    nameAt(to, old['to']),
    ...(said === undefined || said === '' ? [] : [`: ${said}`]),
  ].join(' ');
}

const worn = (old: Parts): string => (old['worn'] === undefined ? '' : `:::${old['worn']}`);

function inTable(said: string, id: string): Statement {
  if (said === '}') return { kind: 'end' };
  if (said.endsWith('}')) return { kind: 'end', isWhole: true };
  return { kind: /^<<.+>>$/u.test(said) ? 'sign' : 'row', id };
}
function readClass(found: RegExpExecArray): Statement {
  const { name = '', label, kind, open, inner = '', close } = found.groups ?? {};
  return {
    kind: 'node',
    id: idOf(name),
    found,
    names: ['name'],
    tells: label !== undefined || name.includes('~'),
    opens: open !== undefined && close === undefined,
    isWhole: kind !== undefined || inner.trim() !== '',
  };
}
/** What begins with the name of a class, or is about one. */
function readAbout(said: string): Statement {
  const relation = RELATION.exec(said);
  if (relation !== null) return { kind: 'edge', found: relation, names: ['from', 'to'] };
  const group = NAMESPACE.exec(said);
  if (group !== null)
    return { kind: 'open', id: group.groups?.['id'], found: group, names: ['id'] };
  const note = NOTE.exec(said);
  if (note !== null) return { kind: 'note', id: note.groups?.['of'], found: note, names: ['of'] };
  const [sign, member] = [SIGN.exec(said), MEMBER.exec(said)];
  const found = sign ?? member;
  if (found === null) return { kind: 'other' };
  const isKind = sign !== null || /^\s*<<.+>>$/u.test(found.groups?.['member'] ?? '');
  return {
    kind: isKind ? 'sign' : 'row',
    id: idOf(found.groups?.['name'] ?? ''),
    found,
    names: ['name'],
    isBeside: true,
  };
}

export const CLASS_GRAMMAR: Grammar = {
  read(said, table) {
    if (table !== undefined) return inTable(said, table);
    if (
      /^(?:direction|classDef|cssClass|style|accTitle|accDescr|title|link|click|callback)\b/u.test(
        said,
      )
    )
      return { kind: 'other' };
    if (said === '}') return { kind: 'end' };
    const one = CLASS.exec(said);
    return one === null ? readAbout(said) : readClass(one);
  },
  token,
  idOf,
  edge,
  isPlain: (id, { label, kind, rows = '' }) => label === id && kind === undefined && rows === '',
  node(id, { label }, old = {}) {
    // `List<int>` has its own sign
    const { of } = /^[^<]*<(?<of>[\p{L}\p{N}_]+)>$/u.exec(label)?.groups ?? {};
    if (of !== undefined && label === `${id}<${of}>` && isPlainName(id))
      return `class ${id}~${of}~${worn(old)}`;
    return `class ${token(id)}${label === id ? '' : `[${quoted(label)}]`}${worn(old)}`;
  },
  bare: (id, old = {}) => `class ${token(id)}${worn(old)}`,
  row,
  rowBeside: (id, text) => `${token(id)} : ${text.replaceAll(':', '#58;')}`,
  block: (text) => (isMethod(text) ? 1 : 0),
  sign: (kind, id) => `<<${kind}>>${id === undefined ? '' : ` ${token(id)}`}`,
  note: ({ label, of }) => `note ${of === undefined ? '' : `for ${token(of)} `}${quoted(label)}`,
  group: (id, { label }) => `namespace ${id}${label === id ? '' : `[${quoted(label)}]`} {`,
  close: '}',
  standard: () => TABLE_LOOK,
  hasDashes: true,
};
