/** The words of use case diagrams: `Login("Sign in")@{ business: true } <<Core>>:::hot`. */
import { labelOf } from '../written/words';
import type { Range } from './kind';
import { foundIn, linesOf, type Found, type TextLine } from './lines';

const TEXT = String.raw`"\x60[\s\S]*?\x60"|"[^"\n]*"|'[^'\n]*'`;
/** One with its form, what is said above its name, and the looks that it has. `of` stands before the names of the parts. */
const one = (of: string): string =>
  String.raw`(?<${of}name>${TEXT}|\w+)(?:\((?<${of}round>(?:${TEXT}|[^()"\n])*)\)|\[(?<${of}square>(?:${TEXT}|[^[\]"\n])*)\])?(?:\s*@\{[^}]*\})?(?:\s*(?<${of}kind><<[^>\n]+>>))?(?:\s*:::\s*(?<${of}worn>\w+(?:\s*,\s*\w+)*))?`;
const ARROW = String.raw`(?:\w+@)?(?:(?<word>\.\.>\s*:\s*(?:include|extend))|(?<general>--\|>)|(?<open><--(?!-)|o--|x--|--(?![->ox|]))\s*(?<label>${TEXT}|[^"\n]+?)\s*(?<shut>--+>|--o|--x|--+)|(?<plain><--+|--+>|--o|--x|o--|x--|--+))`;
export const RELATION = new RegExp(
  String.raw`^(?<actor>actor\s+)?${one('a')}\s*${ARROW}\s*${one('b')}$`,
  'diu',
);
const ACTOR = /^actor\s+(?<list>\S[\s\S]*)$/du;
export const BOUNDARY = new RegExp(String.raw`^systemBoundary\s+${one('')}$`, 'du');
export const ALONE = new RegExp(String.raw`^${one('')}$`, 'du');
export const NOTE = new RegExp(
  String.raw`^note\s+for\s+(?<name>\w+)\s+(?<label>${TEXT}|[^"\n]+)$`,
  'du',
);
export const JSON_TABLE =
  /^json\s+(?<name>\w+)\s*@\s*(?<json>\{[\s\S]*\})(?:\s*:::\s*(?<worn>\w+(?:\s*,\s*\w+)*))?$/du;
export const ABOUT = new RegExp(String.raw`^(?:${TEXT}|\w+)\s*@\{[^}]*\}$`, 'u');
export const HEADS: Readonly<Record<string, string>> = {
  '>': 'classic',
  '<': 'classic',
  o: 'oval',
  x: 'cross',
};
export const NAME =
  /^(?!(?:actor|systemBoundary|end|direction|TD|TB|BT|LR|RL|note|for|json|classDef|class|style|include|extend|true|false|usecase|allowmixing|newpage|package|rectangle|skinparam)$)[a-z]\w{0,24}$/iu;

export const idOf = (name: string): string =>
  /^["']/u.test(name) ? labelOf(name.replaceAll(/^'|'$/gu, '"')).replaceAll(/\W/gu, '_') : name;
export const textOf = (raw: string): string =>
  labelOf(raw.startsWith("'") ? `"${raw.slice(1, -1)}"` : raw);
export type One = {
  readonly id: string;
  readonly label: string;
  readonly kind: string;
  readonly worn: string;
  readonly shape: string;
  /** Whether more is said of it than its name. */
  readonly isTold: boolean;
  readonly words: Readonly<Record<string, Range>>;
};
export function oneIn({ words, at }: Found, of = ''): One {
  const { [`${of}name`]: name = '', [`${of}round`]: round, [`${of}square`]: square } = words;
  const { [`${of}kind`]: kind = '', [`${of}worn`]: worn = '' } = words;
  const inner = round ?? square;
  const [, end] = at(`${of}name`);
  const place: Record<string, Range> =
    inner === undefined
      ? /^["']/u.test(name)
        ? { whole: at(`${of}name`) }
        : { bare: [end, end] }
      : { label: at(`${of}${round === undefined ? 'square' : 'round'}`) };
  return {
    id: idOf(name),
    label: textOf(inner ?? name),
    kind: kind.slice(2, -2),
    worn,
    shape: square === undefined ? 'ellipse' : 'rectangle',
    isTold: inner !== undefined || /^["']/u.test(name) || kind !== '' || worn !== '',
    words: kind === '' ? place : { ...place, kind: at(`${of}kind`) },
  };
}
export const shownIn = ({ kind, label }: One): string =>
  kind === '' ? label : `«${kind}»\n${label}`;

/** `actor a, b("B")`: each with the place of it. */
export function actorsIn(line: TextLine): Found[] | undefined {
  const list = foundIn(line, ACTOR);
  if (list === undefined) return undefined;
  const [start] = list.at('list');
  const found = [
    ...(list.words['list'] ?? '').matchAll(
      new RegExp(String.raw`(?<whole>${one('')})\s*(?:,|$)`, 'gu'),
    ),
  ];
  const isAll =
    found
      .map(([part]) => part)
      .join('')
      .replaceAll(/\s/gu, '') === (list.words['list'] ?? '').replaceAll(/\s/gu, '');
  if (!isAll) return undefined;
  return found.flatMap(({ index, groups }) => {
    const said = groups?.['whole'] ?? '';
    return (
      foundIn(
        { said, at: [start + index, start + index + said.length], indent: undefined },
        ALONE,
      ) ?? []
    );
  });
}

/** What is in an object, one in each row: `address.city: Oslo`. */
const leavesOf = (value: unknown, path = ''): string[] => {
  const isList = Array.isArray(value);
  const inner = typeof value === 'object' && value !== null ? Object.entries(value) : [];
  if (inner.length === 0)
    return [`${path}: ${typeof value === 'string' ? value : JSON.stringify(value)}`];
  return inner.flatMap(([name, own]: [string, unknown]) =>
    leavesOf(own, isList ? `${path}[${name}]` : path === '' ? name : `${path}.${name}`),
  );
};
const MOST_ROWS = 500;
export function rowsOf(json: string): string[] | undefined {
  try {
    return leavesOf(JSON.parse(json)).slice(0, MOST_ROWS);
  } catch {
    return undefined;
  }
}

const HEADER = /^usecase(?:-beta)?(?!\S)/u;
export const readLines = (text: string) => linesOf(text, HEADER, { block: ['@{', '}'] });

/** A statement for each of these, or for all, which stood in a list of actors or only in a relation. */
export function apart(text: string, names?: ReadonlySet<string>): string {
  const isMeant = (id: string): boolean => names?.has(id) ?? true;
  const { lines } = readLines(text);
  const told = new Set<string>();
  const parts = lines.flatMap((line): { at: Range; next: string }[] => {
    const relation = foundIn(line, RELATION);
    const actors = relation === undefined ? actorsIn(line) : undefined;
    const alone = foundIn(line, ALONE) ?? foundIn(line, JSON_TABLE);
    actors?.forEach((found) => {
      told.add(oneIn(found).id);
    });
    if (alone !== undefined) told.add(idOf(alone.words['name'] ?? ''));
    if (actors?.some((found) => isMeant(oneIn(found).id)) !== true || actors.length < 2) return [];
    const [start] = line.at;
    const own = actors.map((found) => {
      const [from] = found.at('name');
      const next = actors[actors.indexOf(found) + 1]?.at('name')[0] ?? line.at[1];
      return `actor ${line.said.slice(from - start, next - start).replace(/\s*,\s*$/u, '')}`;
    });
    return [{ at: line.at, next: own.join(`\n${' '.repeat(line.indent ?? 0)}`) }];
  });
  const more = lines.flatMap((line): typeof parts => {
    const relation = foundIn(line, RELATION);
    if (relation === undefined) return [];
    const ends = ['a', 'b'].map((of) => ({ own: oneIn(relation, of), of }));
    const [start] = line.at;
    const isActor = relation.words['actor'] !== undefined;
    const raws = ends.map(({ of }) => {
      const [from] = relation.at(`${of}name`);
      const all = new RegExp(String.raw`^${one('')}`, 'u').exec(line.said.slice(from - start));
      return all?.[0] ?? '';
    });
    const news = ends.flatMap(({ own }, i) => {
      if (told.has(own.id) || !isMeant(own.id)) return [];
      told.add(own.id);
      return [`${isActor && i === 0 ? 'actor ' : ''}${raws[i] ?? ''}`];
    });
    if (news.length === 0) return [];
    const [first = '', last = ''] = raws;
    const arrow = line.said.slice(
      relation.at('aname')[0] - start + first.length,
      relation.at('bname')[0] - start,
    );
    const ids = ends.map(({ own }) => own.id);
    const gap = `\n${' '.repeat(line.indent ?? 0)}`;
    return last === ''
      ? []
      : [{ at: line.at, next: [...news, `${ids[0] ?? ''}${arrow}${ids[1] ?? ''}`].join(gap) }];
  });
  return [...parts, ...more]
    .toSorted((a, b) => b.at[0] - a.at[0])
    .reduce(
      (all, { at: [from, to], next }) => `${all.slice(0, from)}${next}${all.slice(to)}`,
      text,
    );
}
