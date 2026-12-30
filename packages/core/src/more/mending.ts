/**
 * The text of a drawing after something was changed there, for all kinds of Mermaid in this folder. The statements that still
 * hold stay as somebody wrote them, with their comments. In the others, only the words that are different now are written anew.
 */
import { keyed } from '../written/keys';
import { indentOf, joinedPieces, newlineOf, type Piece } from '../written/pieces';
import type { Scope, Scribed } from '../written/scribe';
import type { Home } from '../written/things';
import { itemsOn, type Item, type Items, type Told } from './items';
import type { Kind, Range, Statement } from './kind';
import { keysIn, rekeyed, unsaidIn, type Mended } from './mended';

function toldIn(text: string, home: Home): Told | undefined {
  let says: readonly Statement[] = [];
  let names: ReadonlyMap<string, string> = new Map();
  const take = (all: readonly Statement[], called: typeof names = new Map()): void => {
    says = all;
    names = called;
  };
  try {
    return { things: keyed(text, { ...home, says: take }).things, says, names };
  } catch {
    return undefined;
  }
}

const STEP = '  ';
const cutOut = (text: string, [from, to]: Range): string => text.slice(from, to);

type Edit = { readonly range: Range; readonly next: string };
/** Others are called by the names that they have now. Nothing when too few of them are left. */
function refEdits(
  { refs = [], least = 0 }: Statement,
  nameNow: Items['nameNow'],
  spell: (name: string, old: string) => string,
): Edit[] | undefined {
  const lives = refs.map(({ name }) => nameNow(name) !== undefined);
  if (lives.filter(Boolean).length < least) return undefined;
  const last = lives.lastIndexOf(true);
  const [first, ending] = [refs[0]?.at[0], refs.at(-1)?.at[1]];
  if (last === -1 && first !== undefined && ending !== undefined)
    return [{ range: [first, ending], next: '' }];
  const [end, whole] = [refs[last]?.at[1], refs.at(-1)?.at[1]];
  const rest =
    last === refs.length - 1 || end === undefined || whole === undefined
      ? []
      : [{ range: [end, whole] as const, next: '' }];
  const edits = refs.slice(0, last + 1).flatMap(({ at, name }, i): Edit[] => {
    const now = nameNow(name);
    if (now === undefined) return [{ range: [at[0], refs[i + 1]?.at[0] ?? at[1]], next: '' }];
    return now === name ? [] : [{ range: at, next: spell(now, name) }];
  });
  return [...edits, ...rest];
}
/** With the line break before it, when nothing else is in its line: then the whole line goes. */
function lineOf(text: string, [from, to]: Range): Range {
  const start = /(?:\r?\n)?[^\S\n]*$/u.exec(text.slice(0, from))?.[0] ?? '';
  const isAlone = start.includes('\n') && to > from && /^[^\S\n]*(?:\n|$)/u.test(text.slice(to));
  return isAlone ? [from - start.length, to] : [from, to];
}
/** The statement with the words in it that say something else now. */
function reworded(
  kind: Kind,
  text: string,
  statement: Statement,
  item: Item | undefined,
  nameNow: Items['nameNow'],
): string | undefined {
  const { at, words = {} } = statement;
  const others = refEdits(statement, nameNow, (name, old) => kind.write('ref', name, old) ?? name);
  if (others === undefined) return undefined;
  const own = Object.entries(words).flatMap(([field, range]): Edit[] => {
    const value = item?.values[field];
    if (value === undefined || value === (item?.was[field] ?? '')) return [];
    const next = kind.write(field, value, cutOut(text, range));
    return next === undefined ? [] : [{ range: next === '' ? lineOf(text, range) : range, next }];
  });
  return [...own, ...others]
    .toSorted((a, b) => b.range[0] - a.range[0])
    .reduce(
      (raw, { range: [from, to], next }) =>
        `${raw.slice(0, from - at[0])}${next}${raw.slice(to - at[0])}`,
      cutOut(text, at),
    );
}

function mended(kind: Kind, text: string, told: Told, scope: Scope): Mended {
  const { says } = told;
  const { items, names, nameNow } = itemsOn(kind, text, told, scope);
  const byPlace = new Map(
    items.flatMap((item) => (item.like === undefined ? [] : [[item.like, item] as const])),
  );
  const newline = newlineOf(text);
  const gapOf = (i: number): string => text.slice(says[i - 1]?.at[1] ?? 0, says[i]?.at[0]);
  const isNode = (i: number): boolean => says[i]?.isNode === true && byPlace.has(i);

  /** Whether it ends one that is still there. */
  const isEnd = (i: number): boolean => {
    const closes = says[i]?.closes;
    return closes !== undefined && isNode(says.findIndex(({ id }) => id === closes));
  };

  const children = Map.groupBy(
    items.filter((item) => item.isNode),
    ({ parent }) => parent,
  );
  const sorted = (parent: string | undefined): Item[] =>
    (children.get(parent) ?? []).toSorted((a, b) => {
      const [x, y] = [a.order ?? 0, b.order ?? 0];
      const [i, j] = [a.like ?? Infinity, b.like ?? Infinity];
      // A pixel is no other place
      if (Math.abs(x - y) > 1) return x - y;
      return i === j ? 0 : i - j;
    });

  const pieces: Piece[] = [];
  const ids: (string | undefined)[] = [];
  const put = (gap: string, raw: string | undefined, id?: string): void => {
    pieces.push({ gap, raw });
    if (raw !== undefined) ids.push(id);
  };
  /** All that is no node, and those that are gone, after the node that they stand behind. */
  const others = Map.groupBy(
    says.keys().filter((i) => !isNode(i) && says[i]?.closes === undefined),
    (i) => says.findLastIndex((_, j) => j < i && (isNode(j) || isEnd(j))),
  );
  const putOthers = (after: number): void => {
    others.get(after)?.forEach((i) => {
      const [statement, item] = [says[i], byPlace.get(i)];
      if (statement === undefined) return;
      const isGone = statement.id !== undefined && item === undefined;
      if (isGone) {
        pieces.push({ gap: gapOf(i), raw: statement.stays });
        return;
      }
      const raw = reworded(kind, text, statement, item, nameNow);
      put(gapOf(i), raw, item?.id);
    });
  };
  /** What stands behind one that went into a frame does not go there with it. */
  const waiting: number[] = [];
  const hasFrames = says.some(({ closes }) => closes !== undefined);
  const follow = (after: number, { like = -1, parent }: Item): void => {
    const isIn = hasFrames && parent !== undefined && says[like]?.parent === undefined;
    if (isIn) waiting.push(after);
    else putOthers(after);
  };
  const indents = new Map<string | undefined, string>();
  const ownIndent = (i: number | undefined): string | undefined =>
    i === undefined ? undefined : indentOf(gapOf(i));
  const base =
    says.flatMap(({ isNode: is }, i) => (i > 0 && is === true ? (ownIndent(i) ?? []) : []))[0] ??
    says.flatMap((_, i) => (i > 0 ? (ownIndent(i) ?? []) : []))[0] ??
    STEP;
  const putNodes = (parent: Item | undefined): void => {
    const above = parent === undefined ? undefined : indents.get(parent.id);
    let beside: string | undefined;
    sorted(parent?.id).forEach((item) => {
      const { like } = item;
      const statement = like === undefined ? undefined : says[like];
      const oldParent = says.findIndex(({ id }) => id !== undefined && id === statement?.parent);
      const isSettled =
        statement !== undefined &&
        (parent === undefined
          ? statement.parent === undefined
          : parent.like === oldParent && ownIndent(oldParent) === above);
      const hasMoved = statement !== undefined && (parent?.like ?? -1) !== oldParent;
      const usual = beside ?? (above === undefined ? base : above + STEP);
      const own = ownIndent(like);
      const indent =
        own === undefined || hasMoved || (kind.isIndented === true && !isSettled) ? usual : own;
      indents.set(item.id, indent);
      beside = indent;
      const isInline = kind.isInline?.(scope.family.byId.get(parent?.id ?? '')) === true;
      const old = like === undefined ? undefined : gapOf(like);
      const gap =
        old === undefined ||
        (!isInline && !old.includes('\n') && (!isSettled || pieces.length === 1))
          ? isInline
            ? ' '
            : `${newline}${indent}`
          : old.replace(/(?<=\n)[^\S\n]*$/u, indent);
      put(
        gap,
        statement === undefined ? item.raw : reworded(kind, text, statement, item, nameNow),
        item.id,
      );
      if (like !== undefined) follow(like, item);
      putNodes(item);
      const end = says.findIndex(({ closes }) => closes !== undefined && closes === statement?.id);
      if (end !== -1) put(gapOf(end), cutOut(text, says[end]?.at ?? [0, 0]));
      else if (item.closing !== undefined) put(`${newline}${indent}`, item.closing);
      if (parent === undefined) waiting.splice(0).forEach(putOthers);
      if (end !== -1) follow(end, item);
    });
  };
  putOthers(-1);
  const ends = says.flatMap(({ closes }, i) => (closes === undefined || isEnd(i) ? [] : [i]));
  putNodes(undefined);
  ends.forEach((i) => {
    pieces.push({ gap: gapOf(i), raw: undefined });
  });
  items.forEach((item) => {
    if (!item.isNode && item.like === undefined) put(`${newline}${base}`, item.raw, item.id);
  });
  const rest = text.slice(says.at(-1)?.at[1] ?? 0);
  return { text: joinedPieces('', pieces, rest), ids, names };
}

/** Nothing where the text cannot say what is on the page: then it stays as it was. */
export function scribedBy(kind: Kind, text: string, scope: Scope, home: Home): Scribed | undefined {
  const told = toldIn(text, home);
  if (told === undefined) return undefined;
  const unsaid = kind.apart === undefined ? new Set<string>() : unsaidIn(told, scope);
  const apart = unsaid.size === 0 ? undefined : kind.apart?.(text, unsaid);
  if (apart !== undefined && apart !== text)
    return scribedBy({ ...kind, apart: undefined }, apart, scope, home);
  const next = mended(kind, text, told, scope);
  const read = next.text === text ? told : toldIn(next.text, home);
  if (read !== undefined && read.says.length === next.ids.length) {
    const keys = keysIn(read, next, scope);
    if (next.text === text) return { text, keys };
    // It says all of it when there is nothing left to change
    const again = mended(kind, next.text, read, rekeyed(scope, keys));
    if (again.text === next.text) return { text: next.text, keys };
  }
  const plainer = kind.plainer?.(text);
  return plainer === undefined || plainer === text
    ? undefined
    : scribedBy({ ...kind, plainer: undefined }, plainer, scope, home);
}
