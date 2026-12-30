/** A page as the code of a React component: the picture itself, without anything to install for it. */
import { FORBIDDEN, valueText, type Mark } from '../canvas/marks';
import type { Diagram } from '../model';
import { drawnSvg, type SvgOptions } from './svg';

export type ReactOptions = Omit<SvgOptions, 'buttons' | 'named' | 'ending' | 'embed' | 'fonts'> & {
  /** What the component is called. Left out, the name of the page, as far as it can be one. */
  readonly name?: string | undefined;
};

/** `order flow` becomes `OrderFlow`. What has no Latin letters is only a `Drawing`. */
export function componentName(name: string): string {
  const words = name.normalize('NFKD').match(/[a-z\d]+/giu) ?? [];
  const joined = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('');
  return /^[A-Z]/u.test(joined) ? joined : `Drawing${joined}`;
}

/** Whether React knows the attribute as it is written in SVG. */
const isPlain = (name: string): boolean => /^(?:data|aria)-/u.test(name);
const nameOf = (name: string): string =>
  name === 'class'
    ? 'className'
    : isPlain(name)
      ? name
      : name.replaceAll(/[-:](?<next>[a-z])/gu, (_, next: string) => next.toUpperCase());
/** `a:b;c:d` as an object. A `;` in quotes or brackets, as in an address with data, ends nothing. */
function styleOf(text: string): string {
  const rules = text.match(/(?:[^;"'(]|"[^"]*"|'[^']*'|\([^)]*\))+/gu) ?? [];
  const pairs = rules.flatMap((rule): [string, string][] => {
    const at = rule.indexOf(':');
    const name = rule.slice(0, at).trim();
    if (at < 1) return [];
    const key = name.startsWith('--')
      ? name
      : name.replaceAll(/-(?<next>[a-z])/gu, (_, next: string) => next.toUpperCase());
    return [[key, rule.slice(at + 1).trim()]];
  });
  return JSON.stringify(Object.fromEntries(pairs));
}
const quoted = (text: string): string => JSON.stringify(text.replaceAll(FORBIDDEN, ''));
function attribute(name: string, value: string): string {
  // React says the namespace by itself
  if (name === 'xmlns') return '';
  if (name === 'style') return ` style={${styleOf(value)}}`;
  const isSafe = /^[^"&<>{}\\\n\r\t]*$/u.test(value);
  return ` ${nameOf(name)}=${isSafe ? `"${value}"` : `{${quoted(value)}}`}`;
}
function jsxOf(one: Mark | string, indent: string, more = ''): string {
  if (typeof one === 'string') return `${indent}{${quoted(one)}}`;
  const attrs = Object.entries(one.attrs)
    .map(([name, value]) => (value === undefined ? '' : attribute(name, valueText(value))))
    .join('');
  if (one.children.length === 0) return `${indent}<${one.tag}${attrs}${more} />`;
  // A space between two pieces of a text would be seen
  const isText = one.tag === 'text' || one.tag === 'tspan' || one.tag === 'textPath';
  const [gap, next] = isText ? ['', ''] : ['\n', `${indent}  `];
  const inside = one.children.map((child) => jsxOf(child, next)).join(gap);
  return `${indent}<${one.tag}${attrs}${more}>${gap}${inside}${gap}${isText ? '' : indent}</${one.tag}>`;
}

/** The text of a `.tsx` file. The component takes what an `svg` takes, such as `width` and `className`. */
export function drawReact(diagram: Diagram, { name, ...options }: ReactOptions = {}): string {
  const page = diagram.pages[options.page ?? 0]?.name ?? '';
  const component = componentName(name ?? page);
  // Two of them on one page of an app keep their own names within
  // The page around it has a theme of its own
  const theme = options.theme === 'reader' ? 'auto' : options.theme;
  const picture = drawnSvg(diagram, { ...options, theme, fonts: false, ending: `-${component}` });
  const said = `aria-label={${quoted(name ?? page)}}`;
  return `import type { SVGProps } from 'react';

export function ${component}(props: SVGProps<SVGSVGElement>) {
  return (
${jsxOf(picture, '    ', ` role="img" ${said} {...props}`)}
  );
}
`;
}
