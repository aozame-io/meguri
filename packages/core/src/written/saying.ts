/**
 * What a drawing says that a Mermaid text can say too. It is asked of the things as the text made them and of those on
 * the page, and where the two differ, the text is written anew.
 */
export type SaidLook = {
  /** A color, or `none`. */
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly isDashed: boolean;
  readonly color: string;
};
export type SaidNode = {
  readonly label: string;
  /** A form by the name that a sketch has for it. */
  readonly shape: string;
  readonly flipped: boolean;
  readonly group: string | undefined;
  readonly look: SaidLook;
};
export type SaidGroup = { readonly label: string; readonly group: string | undefined };
export type SaidEdge = {
  readonly from: string;
  readonly to: string;
  readonly label: string;
  readonly start: string;
  readonly end: string;
  readonly look: SaidLook;
};
/** By the names in the text. A line has the number that it has there, or the id on the page when it is not in the text yet. */
export type Saying = {
  readonly nodes: ReadonlyMap<string, SaidNode>;
  readonly groups: ReadonlyMap<string, SaidGroup>;
  readonly edges: ReadonlyMap<string, SaidEdge>;
};
export type Rewritten = {
  readonly text: string;
  /** The keys of the lines in the `Saying`, in the order that the new text has them. */
  readonly edges: readonly string[];
};

const STYLE_NAMES = {
  fill: 'fill',
  stroke: 'stroke',
  strokeWidth: 'stroke-width',
  isDashed: 'stroke-dasharray',
  color: 'color',
} as const satisfies Record<keyof SaidLook, string>;
const isLookName = (name: string): name is keyof SaidLook => Object.hasOwn(STYLE_NAMES, name);
const shownValue = (value: string | number | boolean): string => {
  if (typeof value === 'boolean') return value ? '3 3' : '0';
  return typeof value === 'number' ? `${String(value)}px` : value;
};
/** What is to be said of a look that has changed, by the names of CSS. */
export function styleChanges(was: SaidLook | undefined, now: SaidLook): Map<string, string> {
  return new Map(
    Object.entries(now).flatMap(([name, value]): [string, string][] =>
      !isLookName(name) || was?.[name] === value ? [] : [[STYLE_NAMES[name], shownValue(value)]],
    ),
  );
}
/** `fill:#fff,stroke:#000` with some of it said differently. */
export function restyledText(style: string, changes: ReadonlyMap<string, string>): string {
  const parts = style
    .replace(/;\s*$/u, '')
    .split(/(?<!\\),(?![^(]*\))/u)
    .map((part) => part.trim())
    .filter((part) => part !== '' && !changes.has(part.split(':')[0]?.trim() ?? ''));
  return [...parts, ...[...changes].map(([name, value]) => `${name}:${value}`)].join(',');
}

const SIMPLE = /^[\p{L}\p{N}_](?:[\p{L}\p{N}_ .,!?'/-]*[\p{L}\p{N}_.!?])?$/u;
const WORDS =
  /\b(?:end|graph|flowchart|subgraph|style|linkStyle|classDef|class|click|default|call|href|direction|interpolate)\b/iu;
/** The signs that would end a label or be read as something else, as Mermaid wants them. */
const spelled = (text: string): string =>
  text
    .replaceAll('#', '#35;')
    .replaceAll('"', '#quot;')
    .replaceAll(/&(?=#?\w+;)/gu, '#amp;')
    .replaceAll(/<(?=[/a-z])/giu, '#lt;')
    .replaceAll(/\\(?=n)/giu, '#92;')
    .replaceAll(/^`/gu, '#96;')
    .replaceAll('%%', '#37;#37;')
    .replaceAll('\n', '<br>');
/** A label as it is written: in quotes where it needs them, or where the one before it had them. */
export function written(label: string, before = ''): string {
  if (SIMPLE.test(label) && !WORDS.test(label) && !before.trim().startsWith('"')) return label;
  return `"${label === '' ? ' ' : spelled(label)}"`;
}
/** A name that no other thing in the text has: what it says, when that is one plain word. */
export function freeName(label: string, taken: ReadonlySet<string>): string {
  if (/^[a-z][a-z\d_]{0,19}$/iu.test(label) && !WORDS.test(label) && !taken.has(label))
    return label;
  let number = 1;
  // oxlint-disable-next-line no-restricted-syntax -- counts on until a name is free
  while (taken.has(`n${String(number)}`)) number += 1;
  return `n${String(number)}`;
}
