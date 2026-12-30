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
const columnOf = ({ tables }: Known, node: Node): { told: Told; name: string } | undefined => {
  const [table, column] = stepsOf(node).slice(-2);
  const told = tables.get(table?.name ?? '');
  const name = column?.args === undefined ? told?.columns.get(column?.name ?? '') : undefined;
  return told === undefined || name === undefined ? undefined : { told, name };
};
const has = ({ table }: Told, name: string, key: 'PK' | 'FK'): boolean =>
  table.columns.some((one) => one.name === name && one.keys.has(key));

export function readRelations(entries: readonly Entry[], known: Known): void {
  const { references } = known.reading;
  const lead = (own: readonly Node[], targets: readonly Node[]): void => {
    const from = own.map((node) => columnOf(known, node));
    const to = targets.map((node) => columnOf(known, node));
    const [child, parent] = [from[0]?.told, to[0]?.told];
    if (child === undefined || parent === undefined || from.length !== to.length) return;
    if ([...from, ...to].includes(undefined)) return;
    const [columns, others] = [from, to].map((all) => all.map((one) => one?.name ?? ''));
    if (columns === undefined || others === undefined) return;
    // From the side that is referred to, it says the same the other way round
    const isOther =
      columns.every((name) => has(child, name, 'PK')) &&
      !others.every((name) => has(parent, name, 'PK'));
    const isKnown = references.some(({ from: a, to: b, columns: c, targets: d }) => {
      const is = (x: Told, y: Told, own_: readonly string[], to_: readonly string[]): boolean =>
        a === x.table.name &&
        b === y.table.name &&
        c.join(' ') === own_.join(' ') &&
        d.join(' ') === to_.join(' ');
      return is(child, parent, columns, others) || is(parent, child, others, columns);
    });
    if (isOther || isKnown) return;
    references.push({
      from: child.table.name,
      to: parent.table.name,
      columns,
      targets: others,
      onDelete: undefined,
      onUpdate: undefined,
    });
    mark(child.table, columns, 'FK');
  };
  entries.forEach(({ value }) => {
    const { name, args = [] } = stepsOf(value)[0] ?? {};
    const told = resultOf(args[1]);
    if (told?.kind !== 'record') return;
    if (name === 'relations')
      told.entries.forEach((entry) => {
        const [one] = stepsOf(entry.value);
        const settings = settingsOf(one?.args?.[1]);
        if (one?.name === 'one')
          lead(itemsOf(settings.get('fields')), itemsOf(settings.get('references')));
      });
    if (name === 'defineRelations' || name === 'defineRelationsPart')
      told.entries
        .flatMap((entry) => (entry.value.kind === 'record' ? entry.value.entries : []))
        .forEach((entry) => {
          const [, one, to] = stepsOf(entry.value);
          const settings = settingsOf(to?.args?.[0]);
          if (one?.name === 'one') lead(itemsOf(settings.get('from')), itemsOf(settings.get('to')));
        });
  });
}
