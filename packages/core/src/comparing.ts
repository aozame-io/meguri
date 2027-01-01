/** What is not the same in two states of a drawing. */
import type { ThingId } from './brands';
import { sameNamed, tablesApart, type RowChange } from './comparingTables';
import { plain, type Diagram, type Page, type Thing } from './model';

/** What can be different about a thing. */
const DIFFERENCES = ['place', 'size', 'look', 'text', 'ends', 'more'] as const;
export type Difference = (typeof DIFFERENCES)[number];
export type Change = {
  readonly page: string;
  readonly id: ThingId;
  readonly kind: 'new' | 'gone' | 'changed';
  /** As it is now, and of one that is gone, as it was. */
  readonly thing: Thing;
  /** For one that changed. */
  readonly what: readonly Difference[];
  /** What it says of a database: the columns of a table that are not as they were, or what a line refers to. */
  readonly rows?: readonly RowChange[];
};

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;
/** What is left out and what is there without a value are the same. */
export function alike(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b) || Array.isArray(a) !== Array.isArray(b)) return false;
  const [mine, others] = [a, b].map((one) => new Map<string, unknown>(Object.entries(one)));
  if (mine === undefined || others === undefined) return false;
  return [...new Set([...mine.keys(), ...others.keys()])].every((key) =>
    alike(mine.get(key), others.get(key)),
  );
}

const KINDS: Readonly<Record<string, Difference | undefined>> = {
  parent: 'place',
  rotation: 'place',
  placed: 'place',
  flipX: 'place',
  flipY: 'place',
  sizing: 'size',
  look: 'look',
  textLook: 'look',
  shape: 'look',
  params: 'look',
  way: 'look',
  image: 'look',
  crop: 'look',
  fit: 'look',
  tone: 'look',
  motion: 'look',
  darks: 'look',
  stack: 'look',
  ordering: 'look',
  mind: 'look',
  start: 'look',
  end: 'look',
  body: 'look',
  hidden: 'look',
  text: 'text',
  from: 'ends',
  to: 'ends',
};
/** What the file says of the same thing in another way, or what nobody sees. */
const ASIDE = new Set(['id', 'kept', 'styled', 'copyOf', 'role', 'otherSize']);

function differences(was: Thing, now: Thing): readonly Difference[] {
  const [before, after] = [was, now].map((one) => new Map<string, unknown>(Object.entries(one)));
  if (before === undefined || after === undefined) return [];
  // What it was before it got its meaning is only for the way back
  const isSaidSame = was.means?.as === now.means?.as;
  const names = [...new Set([...before.keys(), ...after.keys()])].filter(
    (name) =>
      !ASIDE.has(name) &&
      !(name === 'means' && isSaidSame) &&
      name !== 'box' &&
      !alike(before.get(name), after.get(name)),
  );
  const found = new Set(names.map((name): Difference => KINDS[name] ?? 'more'));
  if (was.kind === 'shape' && now.kind === 'shape') {
    if (was.box.x !== now.box.x || was.box.y !== now.box.y) found.add('place');
    if (was.box.width !== now.box.width || was.box.height !== now.box.height) found.add('size');
  }
  return DIFFERENCES.filter((one) => found.has(one));
}

function thingsApart(was: Page | undefined, now: Page | undefined, page: string): Change[] {
  const [before, after] = [was, now].map(
    (one) => new Map((one?.things ?? []).map((thing) => [thing.id, thing])),
  );
  if (before === undefined || after === undefined) return [];
  const here = [...after.values()].flatMap((thing): Change[] => {
    const old = before.get(thing.id);
    if (old === undefined) return [{ page, id: thing.id, kind: 'new', thing, what: [] }];
    const what = differences(old, thing);
    return what.length === 0 ? [] : [{ page, id: thing.id, kind: 'changed', thing, what }];
  });
  const gone = [...before.values()].flatMap((thing): Change[] =>
    after.has(thing.id) ? [] : [{ page, id: thing.id, kind: 'gone', thing, what: [] }],
  );
  return [...here, ...gone];
}

const SAID: ReadonlySet<Difference> = new Set(['place', 'size', 'text']);
/** What is different about the look of a column, which its row does not say. */
function besides({ thing, what }: Change, before: Page | undefined): readonly Difference[] {
  const old = before?.things.find(({ id }) => id === thing.id);
  const isRewritten = old !== undefined && plain(old.text) === plain(thing.text);
  return what.filter((one) => !SAID.has(one) || (one === 'text' && isRewritten));
}
/** A table is one change with all that is in it. */
function changesOn(earlier: Page | undefined, now: Page | undefined, page: string): Change[] {
  const was = earlier && now ? sameNamed(earlier, now) : earlier;
  const { tableOf, rows, turned } = tablesApart(was, now);
  const all = thingsApart(was, now, page);
  const own = new Map(all.filter(({ id }) => !tableOf.has(id)).map((one) => [one.id, one]));
  const inside = Map.groupBy(
    all.filter(({ id, kind }) => tableOf.has(id) && kind === 'changed'),
    ({ id }) => tableOf.get(id),
  );
  const isTable = new Set(tableOf.values());
  const here = (now?.things ?? []).flatMap((thing): Change[] => {
    const { id } = thing;
    if (tableOf.has(id)) return [];
    const change = own.get(id);
    const said = rows.get(id) ?? [];
    if (thing.kind === 'line' || change?.kind === 'new')
      return change === undefined ? [] : [said.length === 0 ? change : { ...change, rows: said }];
    const looks = new Set([
      ...(change?.what ?? []),
      ...(inside.get(id) ?? []).flatMap((one) => besides(one, was)),
      ...(turned.has(id) ? (['place'] as const) : []),
      ...(said.length === 0 ? [] : (['text'] as const)),
    ]);
    // A table grows with its columns
    if (said.length > 0 && isTable.has(id)) looks.delete('size');
    const what = DIFFERENCES.filter((one) => looks.has(one));
    if (what.length === 0) return [];
    return [
      { page, id, kind: 'changed', thing, what, ...(said.length === 0 ? {} : { rows: said }) },
    ];
  });
  const gone = [...own.values()].flatMap((change): Change[] => {
    if (change.kind !== 'gone') return [];
    const said = rows.get(change.id);
    return [said === undefined ? change : { ...change, rows: said }];
  });
  return [...here, ...gone];
}

/** The page that this one was. Pages of a file without ids get new ones each time, so the name counts then. */
export const pageBefore = (was: Diagram, now: Page): Page | undefined =>
  was.pages.find(({ id }) => id === now.id) ?? was.pages.find(({ name }) => name === now.name);

/** From the first page to the last, with pages that are gone at the end. Layers are not told of. */
export function changesFrom(was: Diagram, now: Diagram): readonly Change[] {
  const pairs = now.pages.map((page) => ({ page, before: pageBefore(was, page) }));
  const known = new Set(pairs.map(({ before }) => before));
  const all = [
    ...pairs.flatMap(({ page, before }) => changesOn(before, page, page.id)),
    ...was.pages.flatMap((page) => (known.has(page) ? [] : changesOn(page, undefined, page.id))),
  ];
  return all.filter(({ thing }) => thing.kind !== 'layer');
}

/** The lines that only the one text has, and those that only the other has. */
export function linesApart(was: string, now: string): { gone: string[]; come: string[] } {
  const [before, after] = [was.split('\n'), now.split('\n')];
  const [had, has] = [new Set(before), new Set(after)];
  return {
    gone: before.filter((line) => line !== '' && !has.has(line)),
    come: after.filter((line) => line !== '' && !had.has(line)),
  };
}
