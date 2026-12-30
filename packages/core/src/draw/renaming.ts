/** Marks with other names for what is defined in them. */
import type { Mark } from '../canvas/marks';

const LINK = /#(?<name>[\w.-]+)/gu;
const namesIn = ({ attrs, children }: Mark): string[] => [
  ...(attrs['id'] === undefined ? [] : [String(attrs['id'])]),
  ...children.flatMap((child) => (typeof child === 'string' ? [] : namesIn(child))),
];
/** The same with other names for all that has one in it: a thing that is drawn twice has the same ones. */
export function renamed(one: Mark, end: string): Mark {
  const names = new Set(namesIn(one));
  if (names.size === 0) return one;
  const within = (now: Mark): Mark => ({
    ...now,
    attrs: Object.fromEntries(
      Object.entries(now.attrs).map(([name, value]) => {
        if (name === 'id') return [name, `${String(value)}${end}`];
        if (typeof value !== 'string' || !value.includes('#')) return [name, value];
        return [
          name,
          value.replaceAll(LINK, (all: string, link: string) =>
            names.has(link) ? all + end : all,
          ),
        ];
      }),
    ),
    children: now.children.map((child) => (typeof child === 'string' ? child : within(child))),
  });
  return within(one);
}
