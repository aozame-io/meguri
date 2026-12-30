/** What the third part of a table of Drizzle says: `index('by_name').on(t.name)` and the like. */
import { itemsOf, settingsOf, stepsOf, type Node, type Told } from './nodes';
import { textOf, valueOf, type Names } from './values';

/** The column that `t.name` stands for, or `sql\`${t.name}(255)\``, the beginning of it that an index of MySQL takes. */
function columnIn(told: Told, node: Node): string | undefined {
  if (node.kind === 'template') {
    const [first, ...others] = node.values;
    const isBegun = node.parts[0] === '' && /^\(\d+\)$/u.test(node.parts[1] ?? '');
    return isBegun && first !== undefined && others.length === 0
      ? columnIn(told, first)
      : undefined;
  }
  const [, column, ...more] = stepsOf(node);
  // The order that an index has anyway
  const isPlain = more.every(({ name }) => name === 'asc');
  return isPlain && column?.args === undefined ? told.columns.get(column?.name ?? '') : undefined;
}
/** The columns that some nodes stand for. Nothing when one of them is more than that. */
export function columnsOf(told: Told, nodes: readonly Node[]): string[] | undefined {
  const found = nodes.map((node) => columnIn(told, node));
  return found.length > 0 && found.every((one) => one !== undefined) ? found : undefined;
}

export type Extra =
  | { readonly kind: 'PK' | 'UK' | 'IX'; readonly columns: readonly string[] }
  | {
      readonly kind: 'FK';
      readonly own: readonly string[];
      readonly targets: readonly Node[];
      readonly onDelete: string | undefined;
      readonly onUpdate: string | undefined;
    }
  /** What has no place in the drawing, by its word. */
  | { readonly kind: 'other'; readonly word: string };

export function extraIn(names: Names, node: Node, told: Told): Extra {
  const steps = stepsOf(valueOf(names, node));
  // `pg.index(…)` as well
  const [first, ...more] = steps.slice(steps.findIndex(({ args }) => args !== undefined));
  if (first === undefined) return { kind: 'other', word: 'other' };
  const word = first.name;
  const other = { kind: 'other', word } as const;
  const settings = settingsOf(first.args?.[0]);
  if (word === 'primaryKey') {
    const listed = settings.get('columns');
    const columns = columnsOf(told, listed === undefined ? (first.args ?? []) : itemsOf(listed));
    return columns === undefined ? other : { kind: 'PK', columns };
  }
  if (word === 'foreignKey') {
    const own = columnsOf(told, itemsOf(settings.get('columns')));
    const targets = itemsOf(settings.get('foreignColumns'));
    const actionOf = (name: string): string | undefined =>
      textOf(more.find((step) => step.name === name)?.args?.[0])?.toUpperCase();
    return own?.length === targets.length
      ? { kind: 'FK', own, targets, onDelete: actionOf('onDelete'), onUpdate: actionOf('onUpdate') }
      : other;
  }
  if (!['index', 'uniqueIndex', 'unique'].includes(word)) return other;
  const on = more.find(({ name }) => name === 'on' || name === 'using');
  const [way, ...rest] = on?.args ?? [];
  // The first thing that `using` is given is its method, but for that of MySQL
  const method = on?.name === 'using' ? textOf(way) : undefined;
  const isOther = method !== undefined && method !== 'btree';
  const columns = columnsOf(told, method === undefined ? (on?.args ?? []) : rest);
  return columns === undefined || isOther || more.some(({ name }) => name === 'where')
    ? other
    : { kind: word === 'index' ? 'IX' : 'UK', columns };
}
