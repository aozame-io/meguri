/** Fills, edges and texts that are seen through each by itself. */
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Fade, Line, Shape } from '../model';

const isInk = (value: unknown): boolean =>
  typeof value === 'string' && value !== 'none' && value !== 'transparent';
const part = (value: number | undefined): number | undefined =>
  value === undefined ? undefined : tidy(value);

const inside = (of: Mark, change: (child: Mark) => Mark): Mark =>
  mark(
    of.tag,
    of.attrs,
    of.children.map((child) => (typeof child === 'string' ? child : change(child))),
    of.key,
  );
const withAttrs = (of: Mark, attrs: Mark['attrs']): Mark => ({
  ...of,
  attrs: { ...of.attrs, ...attrs },
});

const WORDS = 'words';
/** The key of a line that is drawn as a form of its own: it is seen through as a line is. */
export const BORDER = 'border';
/** The marks of a text, with the lines in it and what is behind it: they are seen through as a whole. */
export const fadedWords = (marks: Mark[], fade: Fade | undefined): Mark[] =>
  fade === undefined || marks.length === 0
    ? marks
    : [mark('g', { opacity: part(fade.text) }, marks, WORDS)];

function fadedForm(of: Mark, fade: Fade): Mark {
  const { tag, attrs, key } = of;
  if (key === WORDS) return of;
  if (tag === 'image') return of;
  // What has one of its own, such as a shadow, keeps it
  const own: Mark['attrs'] = {
    ...(isInk(attrs['fill'])
      ? { 'fill-opacity': attrs['fill-opacity'] ?? part(key === BORDER ? fade.stroke : fade.fill) }
      : {}),
    ...(isInk(attrs['stroke'])
      ? { 'stroke-opacity': attrs['stroke-opacity'] ?? part(fade.stroke) }
      : {}),
  };
  return inside(withAttrs(of, own), (child) => fadedForm(child, fade));
}
/** The signs at the ends of a line have its ink inside too, so each of its marks is seen through as a whole. */
function fadedInk(of: Mark, fade: Fade): Mark {
  const { attrs, key } = of;
  if (key === WORDS) return of;
  return isInk(attrs['stroke'])
    ? withAttrs(of, { opacity: attrs['opacity'] ?? part(fade.stroke) })
    : inside(of, (child) => fadedInk(child, fade));
}

/** The marks of a thing in their last colors. */
export function faded(of: Mark, { kind, look: { fade } }: Shape | Line): Mark {
  if (fade === undefined) return of;
  return kind === 'line' ? fadedInk(of, fade) : fadedForm(of, fade);
}
