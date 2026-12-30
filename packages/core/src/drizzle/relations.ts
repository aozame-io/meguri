/**
 * The relations of a schema of Drizzle: `relations(posts, …)`, and `defineRelations(…)` of version 1. Most repeat what the
 * columns refer to. Where a schema has no foreign keys, they alone say what belongs together.
 */
import { mark } from '../written/sqlKeys';
import {
  itemsOf,
  resultOf,
  settingsOf,
  stepsOf,
  type Entry,
  type Known,
  type Node,
  type Told,
} from './nodes';

/** `users.id`, or `r.users.id` */
const columnOf = (
  { tables }: Pick<Known, 'tables'>,
  node: Node,
): { told: Told; name: string } | undefined => {
  const [table, column] = stepsOf(node).slice(-2);
  const told = tables.get(table?.name ?? '');
  const name = column?.args === undefined ? told?.columns.get(column?.name ?? '') : undefined;
  return told === undefined || name === undefined ? undefined : { told, name };
};
const has = ({ table }: Told, name: string, key: 'PK' | 'FK'): boolean =>
  table.columns.some((one) => one.name === name && one.keys.has(key));

/** One of the relations that a file says, with where it stands. */
export type Relation = {
  /** The name of the statement, and the table that it is said of, as the file calls it. */
  readonly statement: string;
  readonly owner: string;
  readonly list: Node;
  readonly entry: Entry;
  /** `one` or `many`, and the table that it leads to. */
  readonly word: string;
  readonly target: string;
  readonly own: readonly Node[];
  readonly targets: readonly Node[];
};
export function relationsIn(entries: readonly Entry[]): Relation[] {
  return entries.flatMap(({ key: statement, value }): Relation[] => {
    const { name, args = [] } = stepsOf(value)[0] ?? {};
    const told = resultOf(args[1]);
    if (told?.kind !== 'record') return [];
    if (name === 'relations') {
      const owner = stepsOf(args[0])[0]?.name ?? '';
      return told.entries.map((entry) => {
        const [one] = stepsOf(entry.value);
        const settings = settingsOf(one?.args?.[1]);
        return {
          statement,
          owner,
          list: told,
          entry,
          word: one?.name ?? '',
          target: stepsOf(one?.args?.[0])[0]?.name ?? '',
          own: itemsOf(settings.get('fields')),
          targets: itemsOf(settings.get('references')),
        };
      });
    }
    if (name !== 'defineRelations' && name !== 'defineRelationsPart') return [];
    return told.entries.flatMap(({ key: owner, value: list }) =>
      list.kind === 'record'
        ? list.entries.map((entry) => {
            const [, one, to] = stepsOf(entry.value);
            const settings = settingsOf(to?.args?.[0]);
            return {
              statement,
              owner,
              list,
              entry,
              word: one?.name ?? '',
              target: to?.name ?? '',
              own: itemsOf(settings.get('from')),
              targets: itemsOf(settings.get('to')),
            };
          })
        : [],
    );
  });
}
/** The columns that a relation joins, from the table that holds the key. */
export function pairOf(
  known: Pick<Known, 'tables'>,
  { word, own, targets }: Pick<Relation, 'word' | 'own' | 'targets'>,
): { child: Told; parent: Told; columns: string[]; targets: string[] } | undefined {
  const from = own.map((node) => columnOf(known, node));
  const to = targets.map((node) => columnOf(known, node));
  const [child, parent] = [from[0]?.told, to[0]?.told];
  if (word !== 'one' || child === undefined || parent === undefined || from.length !== to.length)
    return undefined;
  if ([...from, ...to].includes(undefined)) return undefined;
  const namesOf = (all: typeof from): string[] => all.map((one) => one?.name ?? '');
  return { child, parent, columns: namesOf(from), targets: namesOf(to) };
}

export function readRelations(entries: readonly Entry[], known: Known): void {
  const { references } = known.reading;
  relationsIn(entries).forEach((relation) => {
    const pair = pairOf(known, relation);
    if (pair === undefined) return;
    const { child, parent, columns, targets } = pair;
    // From the side that is referred to, it says the same the other way round
    const isOther =
      columns.every((name) => has(child, name, 'PK')) &&
      !targets.every((name) => has(parent, name, 'PK'));
    const isKnown = references.some(({ from: a, to: b, columns: c, targets: d }) => {
      const is = (x: Told, y: Told, own: readonly string[], others: readonly string[]): boolean =>
        a === x.table.name &&
        b === y.table.name &&
        c.join(' ') === own.join(' ') &&
        d.join(' ') === others.join(' ');
      return is(child, parent, columns, targets) || is(parent, child, targets, columns);
    });
    if (isOther || isKnown) return;
    references.push({
      from: child.table.name,
      to: parent.table.name,
      columns,
      targets,
      onDelete: undefined,
      onUpdate: undefined,
      isLoose: true,
    });
    mark(child.table, columns, 'FK');
  });
}
