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
        // The drawing itself, in a picture that carries it, stays as it is
        if (typeof value !== 'string' || name === 'content' || !value.includes('#'))
          return [name, value];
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

/** The names of the rules that move something (movingMarks.ts): numbers that begin anew in each picture. */
const RULE = /(?<![\w-])meguri-[mfsd]\d*(?![a-z\d])/gu;
const ruled = (text: string, end: string): string => text.replaceAll(RULE, (name) => name + end);
/** A whole picture that can stand on one page with others: also what its rules are called is its own. */
export function apart(picture: Mark, end: string): Mark {
  const within = (one: Mark): Mark => {
    const { class: name, style } = one.attrs;
    return {
      ...one,
      attrs: {
        ...one.attrs,
        ...(name === undefined ? {} : { class: ruled(String(name), end) }),
        ...(style === undefined ? {} : { style: ruled(String(style), end) }),
      },
      children: one.children.map((child) =>
        typeof child === 'string'
          ? one.tag === 'style'
            ? ruled(child, end)
            : child
          : within(child),
      ),
    };
  };
  return within(renamed(picture, end));
}
