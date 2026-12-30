/** What becomes of the keys, indexes and references that a schema of Drizzle says: each stays while it holds. */
import type { Table } from '../written/sqlKeys';
import { counted, ends, setKey } from '../written/sqlMendKeys';
import type { WantedReference } from '../written/sqlWanted';
import type { Context, Place } from './context';
import { columnsOf, extraIn, type Extra } from './extras';
import { resultOf, settingsOf, stepsOf, type Node, type Step } from './nodes';
import { extrasIn } from './read';
import { pairOf, relationsIn, type Relation } from './relations';
import { entriesOf, textOf, valueOf } from './values';

/** What becomes of a reference that is there: another action, or nothing at all of it. */
export type Fate = WantedReference | 'stays' | 'goes';
export type TablePlan = {
  /** The key of the table, where it is another one now. */
  readonly main?: readonly string[] | undefined;
  /** Whether one of the extras holds the key. */
  readonly isMainBelow: boolean;
  readonly steps: ReadonlyMap<Step, Fate>;
  readonly extras: ReadonlyMap<Node, Fate | 'main'>;
  /** What is still to be said: unique columns, and by themselves the lists of several. */
  readonly unique: readonly (readonly string[])[];
  readonly indexes: readonly (readonly string[])[];
  /** Filled in when all tables are gone through. */
  readonly references: WantedReference[];
};
const mainOf = ({ columns }: Table): string[] =>
  columns.filter(({ keys }) => keys.has('PK')).map(({ name }) => name);
const actionIn = (node: Node | undefined): string | undefined => textOf(node)?.toUpperCase();
const namesNow = (place: Place, names: readonly string[]): string[] | undefined => {
  const now = names.map((name) => place.nowOf(name));
  return now.every((one) => one !== undefined) ? now : undefined;
};

export function planned(context: Context, isFirm: boolean) {
  const { file, wanted, places, byKey } = context;
  const left = [...wanted.references];
  type Leading = {
    readonly own: readonly string[];
    readonly targets: readonly Node[];
    readonly onDelete: string | undefined;
    readonly onUpdate: string | undefined;
  };
  const fateOf = (from: Place, { own, targets, onDelete, onUpdate }: Leading): Fate => {
    const { name = '' } = stepsOf(targets[0])[0] ?? {};
    const isSelf = name === from.read.self;
    const read = isSelf ? from.read : file.tables.find(({ key }) => key === name);
    const listed = read && columnsOf(read, targets);
    if (read === undefined || listed === undefined) {
      // It leads to what is not known here, or to what is gone
      return stepsOf(targets[0]).length > 1 && context.goneKeys.has(name) ? 'goes' : 'stays';
    }
    const to = byKey.get(read.key);
    const [columns, others] = [namesNow(from, own), to && namesNow(to, listed)];
    if (to === undefined || columns === undefined || others === undefined) return 'goes';
    const id = ends({ from: from.want.name, to: to.want.name, columns, targets: others });
    const same = left.filter((one) => ends(one) === id);
    const isSame = (one: WantedReference): boolean =>
      (one.onDelete ?? '') === (onDelete ?? '') && (one.onUpdate ?? '') === (onUpdate ?? '');
    const found = same.find(isSame) ?? same[0];
    if (found === undefined) return 'goes';
    left.splice(left.indexOf(found), 1);
    return isSame(found) ? 'stays' : found;
  };

  const plans = new Map<Place, TablePlan>();
  places.forEach((place) => {
    const { read, want, nowOf } = place;
    const old = mainOf(read.table).map((name) => nowOf(name) ?? '');
    const main = setKey(old) === setKey(want.main) ? undefined : want.main;
    const steps = new Map<Step, Fate>();
    const extras = new Map<Node, Fate | 'main'>();
    const [unique, indexes] = [counted(want.unique), counted(want.indexes)];
    entriesOf(file.names, resultOf(read.plan.columns)).forEach(({ key, value }) => {
      const name = read.columns.get(key);
      const now = name === undefined ? undefined : nowOf(name);
      if (name === undefined || now === undefined) return;
      stepsOf(valueOf(file.names, value)).forEach((step) => {
        const [given, more] = step.args ?? [];
        if (step.name === 'unique') steps.set(step, unique.take([now]) ? 'stays' : 'goes');
        const to = step.name === 'references' ? resultOf(given) : undefined;
        if (to === undefined) return;
        const actions = settingsOf(valueOf(file.names, more));
        const [onDelete, onUpdate] = ['onDelete', 'onUpdate'].map((one) =>
          actionIn(actions.get(one)),
        );
        steps.set(step, fateOf(place, { own: [name], targets: [to], onDelete, onUpdate }));
      });
    });
    let isMainBelow = false;
    const fateOfExtra = (node: Node, fact: Extra): Fate | 'main' => {
      if (fact.kind === 'FK') return fateOf(place, fact);
      if (fact.kind === 'other') return speaksOf(node, place) ? 'goes' : 'stays';
      const columns = namesNow(place, fact.columns);
      if (fact.kind === 'PK') {
        if (main === undefined) return 'stays';
        if (isMainBelow || main.length === 0) return 'goes';
        isMainBelow = true;
        return 'main';
      }
      const all = fact.kind === 'UK' ? unique : indexes;
      return columns !== undefined && all.take(columns) ? 'stays' : 'goes';
    };
    extrasIn(read.extras).forEach((node) => {
      extras.set(node, fateOfExtra(node, extraIn(file.names, node, read)));
    });
    plans.set(place, {
      main,
      isMainBelow,
      steps,
      extras,
      references: [],
      unique: unique.left(),
      indexes: indexes.left(),
    });
  });

  // What only a relation says needs no key, as long as that has nothing to do
  const tables = new Map(file.tables.map((one) => [one.key, one]));
  const relations = relationsIn(file.entries);
  const gone = new Set<Relation>();
  const placeOf = (table: Table): Place | undefined =>
    places.find(({ read }) => read.table === table);
  relations.forEach((relation) => {
    if (saysGone(relation, context)) {
      gone.add(relation);
      return;
    }
    const pair = pairOf({ tables }, relation);
    if (pair === undefined) return;
    const [from, to] = [placeOf(pair.child.table), placeOf(pair.parent.table)];
    const columns = from && namesNow(from, pair.columns);
    const targets = to && namesNow(to, pair.targets);
    if (!from || !to || !columns || !targets) return;
    const turns = [
      { from: from.want.name, to: to.want.name, columns, targets },
      { from: to.want.name, to: from.want.name, columns: targets, targets: columns },
    ].map(ends);
    const was = file.reading.references.some((one) => {
      const [a, b] = [one.from, one.to];
      const [child, parent] = [pair.child.table.name, pair.parent.table.name];
      const id = ends(one);
      return (
        (a === child &&
          b === parent &&
          id === ends({ from: a, to: b, columns: pair.columns, targets: pair.targets })) ||
        (a === parent &&
          b === child &&
          id === ends({ from: a, to: b, columns: pair.targets, targets: pair.columns }))
      );
    });
    if (!was) return;
    if (!wanted.references.some((one) => turns.includes(ends(one)))) {
      gone.add(relation);
      return;
    }
    const at = left.findIndex(
      (one) => ends(one) === turns[0] && one.onDelete === undefined && one.onUpdate === undefined,
    );
    if (at !== -1 && !isFirm) left.splice(at, 1);
  });
  // The other side of one that is gone
  const stay = relations.filter((one) => !gone.has(one));
  relations.forEach((one) => {
    if (gone.has(one) || one.own.length > 0) return;
    const isBack = (other: Relation): boolean =>
      other.owner === one.target && other.target === one.owner && other.own.length > 0;
    if ([...gone].some(isBack) && !stay.some(isBack)) gone.add(one);
  });
  left.forEach((one) => {
    const place = context.byName.get(one.from);
    if (place !== undefined) plans.get(place)?.references.push(one);
  });
  return { plans, gone };
}

/** All chains of names in a part of the file, those inside of others too. */
function chainsIn(node: Node | undefined): (readonly Step[])[] {
  if (node === undefined) return [];
  if (node.kind === 'chain')
    return [node.steps, ...node.steps.flatMap(({ args = [] }) => args.flatMap(chainsIn))];
  if (node.kind === 'list') return node.items.flatMap(chainsIn);
  if (node.kind === 'record') return node.entries.flatMap(({ value }) => chainsIn(value));
  if (node.kind === 'template') return node.values.flatMap(chainsIn);
  return node.kind === 'function' ? chainsIn(node.result) : [];
}
/** Whether one of the extras is about a column that is gone. */
const speaksOf = (node: Node, { read, lost }: Place): boolean =>
  chainsIn(node).some(
    ([owner, column]) =>
      (owner?.name === read.self || owner?.name === read.key) && lost.has(column?.name ?? ''),
  );
/** Whether a relation is about a table or a column that is gone. */
const saysGone = ({ owner, entry }: Relation, { goneKeys, byKey }: Context): boolean =>
  goneKeys.has(owner) ||
  chainsIn(entry.value).some((steps) => {
    const names = steps.map(({ name }) => name);
    const isPlain = goneKeys.has(names[0] ?? '') || byKey.has(names[0] ?? '');
    // `posts.id`, or `r.posts.id` and `r.one.posts(…)`
    const [table = '', column = ''] = isPlain
      ? names
      : names.slice(names[1] === 'one' || names[1] === 'many' ? 2 : 1);
    return goneKeys.has(table) || byKey.get(table)?.lost.has(column) === true;
  });
