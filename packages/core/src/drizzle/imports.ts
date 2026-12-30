/** What a schema imports of Drizzle: what it needs now, without what it needs no more. */
import { swapped, type Swap } from '../written/sqlScript';
import { listOf, newUnit, textOfList, withGap, withUnits, type Unit } from './units';

const IMPORT =
  /^[^\S\n]*import\s+(?<type>type\s+)?(?:(?<list>\{[^}]*\})|\*\s+as\s+(?<all>[\w$]+))\s+from\s*(?<sign>["'])(?<from>drizzle-orm(?:\/[a-z]+-core)?)\k<sign>[^\S\n]*;?/gmu;

const importsIn = (text: string, from: string) =>
  [...text.matchAll(IMPORT)].flatMap((found) => {
    const { list, all, type, from: own } = found.groups ?? {};
    return own === from ? [{ list, all, isType: type !== undefined, found }] : [];
  });
/** `pg.` where a file has all of a package under one name. */
export function beforeIn(text: string, from: string): string {
  const all = importsIn(text, from);
  const isListed = all.some(({ list, isType }) => list !== undefined && !isType);
  const name = all.find((one) => one.all !== undefined)?.all;
  return isListed || name === undefined ? '' : `${name}.`;
}
const ENTRY = /(?:type\s+)?[\w$]+(?:\s+as\s+[\w$]+)?/gu;
const nameOf = (entry: string): string => entry.split(/\s+/u).at(-1) ?? '';
const says = (text: string, name: string): boolean =>
  new RegExp(String.raw`(?<![\w$.])${name.replaceAll('$', String.raw`\$`)}(?![\w$])`, 'u').test(
    text,
  );

const compare = (a: string, b: string): number => a.localeCompare(b, 'en');
/** The names of an import with one more, at its place when they are in order. */
function withName(some: readonly Unit[], unit: Unit, isSorted: boolean): Unit[] {
  const name = nameOf(unit.raw);
  const at = isSorted ? some.findIndex(({ raw }) => compare(nameOf(raw), name) > 0) : -1;
  const [first, ...others] = some;
  if (at === -1 || first === undefined) return [...some, unit];
  // The first one stands right behind the bracket
  return at === 0
    ? [withGap(unit, first.gap), withGap(first, unit.gap), ...others]
    : some.toSpliced(at, 0, unit);
}

/** `text` with `names` from a package, and without those that only `old` had a use for. */
function withImports(text: string, old: string, from: string, names: readonly string[]): string {
  const all = importsIn(text, from);
  const rest = (whole: string): string => whole.replaceAll(IMPORT, '');
  const [before, now] = [rest(old), rest(text)];
  const known = new Set(
    all.flatMap(({ list = '' }) => Array.from(list.matchAll(ENTRY), ([entry]) => nameOf(entry))),
  );
  const missing = names.filter((name) => !known.has(name) && says(now, name));
  const main = all.find(({ list, isType }) => list !== undefined && !isType);
  const swaps = all.flatMap(({ list, found }): Swap[] => {
    if (list === undefined) return [];
    const start = found.index + found[0].indexOf('{');
    const spans = Array.from(
      list.replaceAll(/\/\*.*?\*\/|\/\/[^\n]*/gsu, (one) => ' '.repeat(one.length)).matchAll(ENTRY),
      ({ 0: entry, index }) => ({ start: index, end: index + entry.length }),
    );
    const own = listOf(list, { start: 0, end: list.length }, spans);
    const units = own.units.filter(
      ({ raw }) => says(now, nameOf(raw)) || !says(before, nameOf(raw)),
    );
    const order = units.map(({ raw }) => nameOf(raw));
    const isSorted = order.every((name, i) => i === 0 || compare(order[i - 1] ?? '', name) <= 0);
    let next: readonly Unit[] = units;
    (list === main?.list ? missing : []).forEach((name) => {
      const unit = newUnit(own, name.startsWith('Any') ? `type ${name}` : name);
      next = withName(next, unit, isSorted);
    });
    const whole = found[0];
    if (next.length === 0)
      return [{ start: found.index, end: found.index + whole.length + 1, text: '' }];
    const said = textOfList(withUnits(own, next));
    return said === list ? [] : [{ start, end: start + list.length, text: said }];
  });
  const mended = swapped(text, swaps);
  if (main !== undefined || missing.length === 0 || beforeIn(text, from) !== '') return mended;
  // Without any other import it is only a part of a file
  const [first] = [...mended.matchAll(IMPORT)];
  if (first === undefined) return mended;
  const sign = first.groups?.['sign'] ?? "'";
  const end = first[0].endsWith(';') ? ';' : '';
  const listed = missing.map((name) => (name.startsWith('Any') ? `type ${name}` : name)).join(', ');
  const line = `import { ${listed} } from ${sign}${from}${sign}${end}\n`;
  return mended.slice(0, first.index) + line + mended.slice(first.index);
}
/** `core` are the names from the package for the database, and `root` those from that for all of them. */
export const importing = (
  text: string,
  old: string,
  package_: string,
  { core, root }: { readonly core: ReadonlySet<string>; readonly root: ReadonlySet<string> },
): string =>
  withImports(withImports(text, old, package_, [...core]), old, 'drizzle-orm', [...root]);
