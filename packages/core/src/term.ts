/** Sums and conditions over the values of styles, as somebody writes them: `count * 2 + 1`, `count > 3 and not agreed`. */
import { StyleId, sure } from './brands';
import type { Compared, Worth } from './trigger';

/** From what binds least to what binds most. */
const LEVELS = [['or'], ['and'], ['==', '!=', '<', '<=', '>', '>='], ['+', '-'], ['*', '/']];
type Tree =
  | { readonly worth: Worth }
  /** The id of a style. */
  | { readonly style: StyleId }
  | { readonly not: Tree }
  | { readonly minus: Tree }
  | { readonly sign: string; readonly left: Tree; readonly right: Tree };
/** Longer ones are no sum that somebody writes, and could take too long to read. */
export const MOST_TERM = 1000;

const TEXT = '"(?:[^"]|"")*"';
const PART = new RegExp(
  String.raw`\s*(?:(?<number>\d+(?:\.\d+)?)|(?<text>${TEXT})|\{(?<style>[^{}]*)\}|(?<word>and|or|not|true|false)(?![\p{L}\p{N}_])|(?<sign>[=!<>]=|[-+*/()<>]))`,
  'uy',
);
type Part = { readonly leaf: Tree } | { readonly sign: string };
/** What it consists of; nothing when some of it is none of these. */
function partsOf(term: string): Part[] | undefined {
  const text = term.trimEnd();
  if (text === '' || text.length > MOST_TERM) return undefined;
  const found = [...text.matchAll(new RegExp(PART, 'guy'))];
  if (found.reduce((sum, [all]) => sum + all.length, 0) !== text.length) return undefined;
  return found.map(({ groups = {} }): Part => {
    const { number, text: words, style, word, sign = word ?? '' } = groups;
    if (number !== undefined) return { leaf: { worth: Number(number) } };
    if (words !== undefined) return { leaf: { worth: words.slice(1, -1).replaceAll('""', '"') } };
    if (style !== undefined) return { leaf: { style: idIn(style) } };
    return word === 'true' || word === 'false' ? { leaf: { worth: word === 'true' } } : { sign };
  });
}
const idIn = (text: string): StyleId => {
  try {
    return sure(StyleId, decodeURIComponent(text));
  } catch {
    return sure(StyleId, text);
  }
};

/** Reads a term as a file has it, with `{id}` for each style. Nothing for one that is none. */
export function treeOf(term: string): Tree | undefined {
  const parts = partsOf(term);
  if (parts === undefined) return undefined;
  let at = 0;
  const takes = (signs: readonly string[]): string | undefined => {
    const part = parts[at];
    if (part === undefined || !('sign' in part) || !signs.includes(part.sign)) return undefined;
    at += 1;
    return part.sign;
  };
  const single = (): Tree | undefined => {
    if (takes(['-']) !== undefined) {
      const minus = single();
      return minus && { minus };
    }
    if (takes(['(']) !== undefined) {
      const inner = level(0);
      return takes([')']) === undefined ? undefined : inner;
    }
    const part = parts[at];
    at += 1;
    return part !== undefined && 'leaf' in part ? part.leaf : undefined;
  };
  const level = (depth: number): Tree | undefined => {
    const signs = LEVELS[depth];
    if (signs === undefined) return single();
    // It is about a whole comparison
    if (depth === 2 && takes(['not']) !== undefined) {
      const not = level(depth);
      return not && { not };
    }
    let left = level(depth + 1);
    let sign = takes(signs);
    // oxlint-disable-next-line no-restricted-syntax -- how many of them follow is only known while they are read
    while (left !== undefined && sign !== undefined) {
      const right = level(depth + 1);
      left = right && { sign, left, right };
      sign = takes(signs);
    }
    return left;
  };
  const tree = level(0);
  return at === parts.length ? tree : undefined;
}

const COMPARE: Readonly<Record<string, (a: number, b: number) => boolean>> = {
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
};
const RECKON: Readonly<Record<string, (a: number, b: number) => number>> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
};
type WorthOf = (style: StyleId) => Worth | undefined;
function joined(sign: string, a: Worth, b: Worth): Worth | undefined {
  if (sign === '==' || sign === '!=') return (a === b) === (sign === '==');
  if (sign === 'and' || sign === 'or') {
    if (typeof a !== 'boolean' || typeof b !== 'boolean') return undefined;
    return sign === 'and' ? a && b : a || b;
  }
  if (typeof a === 'number' && typeof b === 'number') {
    const compared = COMPARE[sign]?.(a, b);
    if (compared !== undefined) return compared;
    // 0.1 and 0.2 are 0.3. Nothing is shared among none
    const sum = Number(RECKON[sign]?.(a, b).toFixed(6));
    return Number.isFinite(sum) ? sum : undefined;
  }
  // Words go one after the other, also with a number among them
  const isText = typeof a !== 'boolean' && typeof b !== 'boolean';
  return sign === '+' && isText ? `${String(a)}${String(b)}` : undefined;
}
/** What a term is worth. Nothing where it is none, where a style is gone, and where kinds do not go together. */
export function workedOut(term: string | Tree | undefined, worthOf: WorthOf): Worth | undefined {
  const tree = typeof term === 'string' ? treeOf(term) : term;
  if (tree === undefined) return undefined;
  if ('worth' in tree) return tree.worth;
  if ('style' in tree) return worthOf(tree.style);
  if ('not' in tree) {
    const worth = workedOut(tree.not, worthOf);
    return typeof worth === 'boolean' ? !worth : undefined;
  }
  if ('minus' in tree) {
    const worth = workedOut(tree.minus, worthOf);
    return typeof worth === 'number' ? -worth : undefined;
  }
  const [a, b] = [workedOut(tree.left, worthOf), workedOut(tree.right, worthOf)];
  return a === undefined || b === undefined ? undefined : joined(tree.sign, a, b);
}
/** The ids of the styles in it. */
export const stylesInTerm = (term: string): readonly StyleId[] =>
  (partsOf(term) ?? []).flatMap((part) =>
    'leaf' in part && 'style' in part.leaf ? [part.leaf.style] : [],
  );

const SCRIPT: Readonly<Record<string, string>> = { '==': '===', '!=': '!==', and: '&&', or: '||' };
/** The same in JavaScript. `leafOf` says a value, or a style. */
export function scriptOfTerm(
  term: string,
  leafOf: (leaf: { readonly worth: Worth } | { readonly style: StyleId }) => string,
): string | undefined {
  const written = (tree: Tree, least = 0): string => {
    if ('not' in tree) return `!${written(tree.not, LEVELS.length)}`;
    // Two of them would be another sign
    if ('minus' in tree) {
      const inner = written(tree.minus, LEVELS.length);
      return inner.startsWith('-') ? `-(${inner})` : `-${inner}`;
    }
    if (!('sign' in tree)) return leafOf(tree);
    const { sign, left, right } = tree;
    const level = LEVELS.findIndex((signs) => signs.includes(sign));
    const text = `${written(left, level)} ${SCRIPT[sign] ?? sign} ${written(right, level + 1)}`;
    return level < least ? `(${text})` : text;
  };
  const tree = treeOf(term);
  return tree && written(tree);
}

const SIGNS = { is: '==', isNot: '!=', more: '>', less: '<' } as const;
const literal = (worth: Worth): string =>
  typeof worth === 'string' ? `"${worth.replaceAll('"', '""')}"` : String(worth);
/** A comparison as a term, to go on from. */
export const termOfCheck = ({ style, how, than }: Compared): string =>
  `{${encodeURIComponent(style)}} ${SIGNS[how]} ${literal(than)}`;

type Named = { readonly id: string; readonly name: string };
const WORDS = new Set(['and', 'or', 'not', 'true', 'false']);
const isPlain = (name: string): boolean =>
  /^[\p{L}_][\p{L}\p{N}_]*$/u.test(name) && !WORDS.has(name);
/** How it can be typed too. */
const ALSO: Readonly<Record<string, string>> = {
  '×': '*',
  '÷': '/',
  '≠': '!=',
  '≤': '<=',
  '≥': '>=',
};
/** What somebody typed, with the ids of the styles in the place of their names. */
export function termTyped(text: string, styles: readonly Named[]): string {
  const known = new Map(styles.toReversed().map(({ id, name }) => [name, id]));
  const names = [...known.keys()]
    .filter((name) => name !== '' && !WORDS.has(name))
    // The longest one that fits is meant
    .toSorted((a, b) => b.length - a.length)
    .map((name) => name.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`));
  const bare = names.length === 0 ? '(?!)' : names.join('|');
  const pattern = new RegExp(
    String.raw`${TEXT}|\{(?<braced>[^{}]*)\}|(?<![\p{L}\p{N}_])(?<bare>${bare})(?![\p{L}\p{N}_])|(?<also>[×÷≠≤≥])|(?<equal>(?<![=!<>])=(?!=))`,
    'gu',
  );
  type Found = string | undefined;
  const told = (all: string, braced: Found, plain: Found, also: Found, equal: Found): string => {
    if (also !== undefined) return ALSO[also] ?? also;
    if (equal !== undefined) return '==';
    const name = braced ?? plain;
    const id = name === undefined ? undefined : known.get(name.trim());
    return id === undefined ? all : `{${encodeURIComponent(id)}}`;
  };
  return text.trim().replaceAll(pattern, told);
}
/** The way back: how a term is shown. */
export const termShown = (term: string, styles: readonly Named[]): string =>
  term.replaceAll(new RegExp(String.raw`${TEXT}|\{(?<id>[^{}]*)\}`, 'gu'), (all, id: unknown) => {
    const name = styles.find((one) => typeof id === 'string' && one.id === idIn(id))?.name;
    if (name === undefined) return all;
    return isPlain(name) ? name : `{${name}}`;
  });
