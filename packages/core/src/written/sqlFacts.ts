/** What the pieces of SQL say of keys, indexes and references, and how a piece is taken out. */
import { columnWords, referenceEnd } from './sqlClauses';
import { plainIndex, referenceAt, type Reference } from './sqlKeys';
import { columnAt } from './sqlRenamed';
import { isCalled, type Part, type Script, type Unit } from './sqlScript';
import { after, bareName, inBrackets, namesIn, outside, placedTokens, upper } from './sqlTokens';

/** One piece: an entry of a table, a change of one, or a statement of its own about an index or a comment. */
export type Piece = {
  readonly part: Part;
  readonly raw: string;
  /** Where the name of the column stands that it is about, or -1. */
  readonly at: number;
  readonly column: string | undefined;
};
/** Entries are looked through again and again while the keys are mended, and most of them stay as they are. */
const known = new WeakMap<Unit, Pick<Piece, 'at' | 'column'>>();
function columnOf(part: Part, unit: Unit): Pick<Piece, 'at' | 'column'> {
  const at = columnAt(part, unit.raw);
  const token = at === -1 ? undefined : placedTokens(unit.raw)[at]?.token;
  const found = { at, column: token === undefined ? undefined : bareName(token) };
  known.set(unit, found);
  return found;
}
const pieceOf = (part: Part, unit: Unit): Piece => ({
  part,
  raw: unit.raw,
  ...(known.get(unit) ?? columnOf(part, unit)),
});

/** Comments that stand apart from a statement by an empty line stay when it goes. */
const apart = (gap: string): string => {
  const at = [...gap.matchAll(/\n[^\S\n]*(?=\n)/gu)].at(-1)?.index ?? 0;
  return gap.slice(0, at).trim() === '' ? '' : gap.slice(0, at);
};
export function withoutParts(script: Script, isGone: (part: Part) => boolean): Script {
  if (!script.parts.some(isGone)) return script;
  let left = '';
  const parts = script.parts.flatMap((part): Part[] => {
    const gap = left + part.gap;
    left = isGone(part) ? apart(gap) : '';
    return isGone(part) ? [] : [{ ...part, gap }];
  });
  const [first, ...others] = parts;
  const start = first && { ...first, gap: first.gap.replace(/^(?:[^\S\n]*\n)+/u, '') };
  const isFirstGone =
    first !== undefined && script.parts[0] !== undefined && isGone(script.parts[0]);
  return {
    parts: isFirstGone && start ? [start, ...others] : parts,
    rest: left + script.rest,
  };
}
/** Changes the pieces one by one. Without a text for it, one is taken out. `isMeant`: only those of some tables. */
export function mappedPieces(
  script: Script,
  change: (piece: Piece) => string | undefined,
  isMeant: (table: string) => boolean = () => true,
): Script {
  const gone = new Set<Part>();
  const parts = script.parts.map((part): Part => {
    if (part.kind === 'other' || !isMeant(part.table)) return part;
    if (part.kind === 'index' || part.kind === 'remark') {
      const head = change({ part, raw: part.head, at: -1, column: undefined });
      const next = head === undefined || head === part.head ? part : { ...part, head };
      if (head === undefined) gone.add(next);
      return next;
    }
    const units = part.units.flatMap((unit) => {
      const raw = change(pieceOf(part, unit));
      return raw === undefined ? [] : [raw === unit.raw ? unit : { ...unit, raw }];
    });
    const next = { ...part, units };
    if (part.kind === 'alter' && units.length === 0) gone.add(next);
    return next;
  });
  return withoutParts({ ...script, parts }, (part) => gone.has(part));
}

export type Fact = {
  readonly kind: 'PK' | 'UK' | 'IX' | 'FK' | 'other';
  readonly columns: readonly string[];
  readonly reference?: Omit<Reference, 'from' | 'columns'>;
};
/** What a piece says that is no column. */
export function factOf({ part, raw, column }: Piece, names: readonly string[]): Fact | undefined {
  if (column !== undefined || part.kind === 'remark') return undefined;
  const all = placedTokens(raw).map(({ token }) => token);
  const isAdded = part.kind === 'alter';
  if (isAdded && upper(all[0]) !== 'ADD') return { kind: 'other', columns: [] };
  const words = isAdded ? all.slice(1) : all;
  const bare = new Set(outside(words).map(upper));
  const columnsFrom = (at: number): string[] => {
    const open = words.indexOf('(', at);
    return open === -1 ? [] : namesIn(inBrackets(words, open).inner);
  };
  const [foreign, primary] = [after(words, 'FOREIGN', 'KEY'), after(words, 'PRIMARY', 'KEY')];
  const to = after(words, 'REFERENCES');
  if (foreign >= 0 && to >= 0)
    return { kind: 'FK', columns: columnsFrom(foreign), reference: referenceAt(words, to) };
  if (primary >= 0) return { kind: 'PK', columns: columnsFrom(primary) };
  if (part.kind !== 'index' && bare.has('CHECK')) return { kind: 'other', columns: [] };
  const columns = plainIndex(
    names.map((name) => ({ name })),
    words,
  );
  const isIndex = ['UNIQUE', 'KEY', 'INDEX'].some((word) => bare.has(word));
  if (columns === undefined || !isIndex) return { kind: 'other', columns: [] };
  return { kind: bare.has('UNIQUE') ? 'UK' : 'IX', columns };
}

/** The columns of a table in the order in which the text tells them. */
export function columnsIn(script: Script, table: string): string[] {
  const all: string[] = [];
  const note = ({ part, raw, column }: Piece): string => {
    const isNew = part.kind === 'table' || upper(placedTokens(raw)[0]?.token) === 'ADD';
    if (column !== undefined && isNew) all.push(column);
    return raw;
  };
  mappedPieces(script, note, (one) => one === table);
  return all;
}

/** Whether a piece speaks of one of these columns: in its brackets, or behind `WHERE`. */
export function speaksOf({ raw }: Piece, columns: readonly string[]): boolean {
  const tokens = placedTokens(raw);
  const words = tokens.map(({ token }) => token);
  const to = words.findIndex((word) => upper(word) === 'REFERENCES');
  const [from, end] = to === -1 ? [Infinity, -1] : [to, referenceEnd(words, to)];
  let depth = 0;
  return words.some((word, i) => {
    if (word === '(') depth += 1;
    if (word === ')') depth -= 1;
    const isOther = i >= from && i < end;
    const isPart = words[i - 1] === '.' || words[i + 1] === '(';
    return depth > 0 && !isOther && !isPart && columns.some((name) => isCalled(word, name));
  });
}
/** What the reference in a column leads to. */
export function referenceIn({ raw, at }: Piece): Fact['reference'] {
  const { tokens, clauses } = columnWords(raw, at);
  const found = clauses.find(({ kind }) => kind === 'REFERENCES');
  if (found === undefined) return undefined;
  const words = tokens.slice(found.from, found.to).map(({ token }) => token);
  return referenceAt(words, after(words, 'REFERENCES'));
}
