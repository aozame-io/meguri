/**
 * The colors of an SVG file for whoever opens it. They come as `light-dark(one, other)`, which only browsers read. Here the light
 * one stays with the mark, so that every program has it, and a rule brings the dark one where a screen is dark.
 */
import { mark, type Mark } from '../canvas/marks';

const PAINTS = ['fill', 'stroke', 'stop-color'] as const;
const PAIR = /^light-dark\((?<light>.+), (?<dark>.+)\)$/u;

export function forReader(picture: Mark): Mark {
  /** The rule for each color, by what it says. */
  const rules = new Map<string, string>();
  const nameOf = (rule: string): string => {
    const name = rules.get(rule) ?? `meguri-d${String(rules.size)}`;
    rules.set(rule, name);
    return name;
  };
  const within = (one: Mark): Mark => {
    const pairs = PAINTS.flatMap((name) => {
      const { light, dark } = PAIR.exec(String(one.attrs[name] ?? ''))?.groups ?? {};
      return light === undefined || dark === undefined ? [] : [{ name, light, dark }];
    });
    const children = one.children.map((child) =>
      typeof child === 'string' ? child : within(child),
    );
    if (pairs.length === 0) return { ...one, children };
    const names = pairs.map(({ name, dark }) => nameOf(`${name}:${dark}`));
    const attrs = {
      ...one.attrs,
      ...Object.fromEntries(pairs.map(({ name, light }) => [name, light])),
      class: [one.attrs['class'], ...names].filter((name) => name !== undefined).join(' '),
    };
    return { ...one, attrs, children };
  };
  const { children, ...rest } = within(picture);
  if (rules.size === 0) return picture;
  const dark = [...rules].map(([rule, name]) => `.${name}{${rule}}`).join('');
  // The scheme is for the pairs in styles, which stay as they are
  const style = `:root{color-scheme:light dark}@media (prefers-color-scheme:dark){${dark}}`;
  return { ...rest, children: [mark('style', {}, [style]), ...children] };
}
