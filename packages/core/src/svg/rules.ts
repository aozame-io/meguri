/** How the parts of an SVG look: by their attributes, by a `<style>` with simple rules, and by their own `style`. */
import { elementsOf, textIn, type XmlElement } from '../file/xml';

export type Values = Readonly<Record<string, string>>;
/** By what each rule is chosen: `rect`, `.name`, `#name` or `*`. */
export type Sheet = readonly { readonly for: string; readonly values: Values }[];

export const nameOf = ({ name }: XmlElement): string => name.replace(/^[^:]*:/u, '');

const valuesIn = (text: string): Values =>
  Object.fromEntries(
    text.split(';').flatMap((part): [string, string][] => {
      const at = part.indexOf(':');
      const value = part
        .slice(at + 1)
        .replace(/!important/iu, '')
        .trim();
      return at < 1 || value === '' ? [] : [[part.slice(0, at).trim().toLowerCase(), value]];
    }),
  );

const everyIn = (element: XmlElement): XmlElement[] => [
  element,
  ...elementsOf(element).flatMap(everyIn),
];
const SIMPLE = /^(?:\*|[.#]?[\w-]+)$/u;
/** A rule by the name of an element counts for less than one by a class, and that for less than one by an id. */
const weight = (selector: string): number =>
  selector === '*' ? 0 : selector.startsWith('#') ? 3 : selector.startsWith('.') ? 2 : 1;

export function sheetOf(root: XmlElement): Sheet {
  const text = everyIn(root)
    .filter((element) => nameOf(element) === 'style')
    .map(textIn)
    .join('\n')
    .replaceAll(/\/\*[\s\S]*?\*\//gu, '')
    .replaceAll(/@[\w-]+[^{};]*(?:;|\{(?:[^{}]|\{[^{}]*\})*\})/gu, '');
  return [...text.matchAll(/(?<names>[^{}]+)\{(?<inside>[^{}]*)\}/gu)]
    .flatMap(({ groups }) =>
      (groups?.['names'] ?? '')
        .split(',')
        .map((name) => name.trim())
        .filter((name) => SIMPLE.test(name))
        .map((name) => ({ for: name, values: valuesIn(groups?.['inside'] ?? '') })),
    )
    .toSorted((a, b) => weight(a.for) - weight(b.for));
}

/** All that is said about an element itself. */
export function saidOf(element: XmlElement, sheet: Sheet): Values {
  const { class: classes = '', id, style = '' } = element.attrs;
  const names = new Set([
    '*',
    nameOf(element),
    `#${id ?? ''}`,
    ...classes.split(/\s+/u).map((name) => `.${name}`),
  ]);
  const all = [
    element.attrs,
    ...sheet.filter((rule) => names.has(rule.for)).map(({ values }) => values),
    valuesIn(style),
  ];
  // Not by assignment: a file may name an attribute `__proto__`
  return Object.fromEntries(all.flatMap((values) => Object.entries(values)));
}

const INHERITED = [
  'color',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'text-anchor',
  'visibility',
] as const;
/** What the parts of an element have from it. */
export const passedOn = (before: Values, said: Values): Values => {
  const own = INHERITED.flatMap((name): [string, string][] => {
    const value = said[name];
    return value === undefined || value === 'inherit' ? [] : [[name, value]];
  });
  return { ...before, ...Object.fromEntries(own) };
};
