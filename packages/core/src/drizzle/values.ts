/** What the values in a schema of Drizzle are, as far as the file alone says it. */
import { said as quoted } from '../database/writeSql';
import { stepsOf, type Entry, type Node } from './nodes';

export const textOf = (node: Node | undefined): string | undefined => {
  if (node?.kind === 'text') return node.text;
  return node?.kind === 'template' && node.values.length === 0 ? node.parts[0] : undefined;
};

/** How far one name may stand for another one. */
const FARTHEST = 20;
export type Names = ReadonlyMap<string, Node>;
/** What a name stands for, or a function without anything to tell it gives back. */
export function valueOf(names: Names, node: Node | undefined, far = 0): Node | undefined {
  const [first, ...more] = stepsOf(node);
  if (first === undefined || more.length > 0 || far > FARTHEST) return node;
  const known = names.get(first.name);
  if (known === undefined) return node;
  if (first.args === undefined) return valueOf(names, known, far + 1);
  return known.kind === 'function' && known.result !== undefined && first.args.length === 0
    ? valueOf(names, known.result, far + 1)
    : node;
}
/** The entries of an object, with those of others that are put into it. */
export function entriesOf(names: Names, node: Node | undefined, far = 0): Entry[] {
  const found = valueOf(names, node);
  if (found?.kind !== 'record' || far > FARTHEST) return [];
  const all = found.entries.flatMap((one) =>
    one.key === '...' ? entriesOf(names, one.value, far + 1) : [one],
  );
  // The last one with a name is the one that counts
  return [...new Map(all.map((one) => [one.key, one])).values()];
}

/** SQL in a text in backticks. `inner` tells a column that is put into it. */
function sqlIn(node: Node, inner: (value: Node) => string | undefined): string | undefined {
  if (node.kind !== 'template') return undefined;
  const values = node.values.map((value) => inner(value) ?? literal(value));
  if (values.includes(undefined)) return undefined;
  return node.parts
    .map((part, i) => part + (values[i] ?? ''))
    .join('')
    .trim();
}
/** A value of TypeScript in the words of SQL, or nothing where only the program knows it. */
export function literal(node: Node | undefined): string | undefined {
  if (node === undefined) return undefined;
  if (node.kind === 'number') return node.text === '' ? undefined : node.text;
  const text = textOf(node);
  if (node.kind === 'template' && node.tag === 'sql') return sqlIn(node, () => undefined);
  if (text !== undefined) return quoted(text);
  const [step, ...more] = stepsOf(node);
  if (
    more.length === 0 &&
    step?.args === undefined &&
    /^(?:true|false|null)$/u.test(step?.name ?? '')
  )
    return step?.name;
  const plain = plainOf(node);
  return plain === undefined ? undefined : quoted(JSON.stringify(plain));
}
/** What JSON can say. */
type Plain =
  | string
  | number
  | boolean
  | null
  | readonly Plain[]
  | { readonly [key: string]: Plain };
function plainOf(node: Node): Plain | undefined {
  const text = textOf(node);
  if (text !== undefined) return text;
  if (node.kind === 'number') return node.text === '' ? undefined : Number(node.text);
  if (node.kind === 'list') {
    const items = node.items.map(plainOf);
    return items.every((one) => one !== undefined) ? items : undefined;
  }
  if (node.kind === 'record') {
    const entries = node.entries.map(({ key, value }) => [key, plainOf(value)] as const);
    const isPlain = entries.every(([key, one]) => key !== '...' && one !== undefined);
    return isPlain
      ? Object.fromEntries(entries.flatMap(([key, one]) => (one === undefined ? [] : [[key, one]])))
      : undefined;
  }
  const [step, ...more] = stepsOf(node);
  const words: Readonly<Record<string, boolean | null>> = { true: true, false: false, null: null };
  return more.length > 0 || step === undefined || step.args !== undefined
    ? undefined
    : words[step.name];
}
const listed = (one: Plain): string => {
  if (Array.isArray(one)) return `{${one.map(listed).join(',')}}`;
  return typeof one === 'string' && /^[\w-]+$/u.test(one) ? one : JSON.stringify(one);
};
/** A list in the words of PostgreSQL: `'{a,b}'`. */
export const listLiteral = (node: Node): string | undefined => {
  const plain = plainOf(node);
  if (!Array.isArray(plain)) return literal(node);
  return quoted(listed(plain));
};
