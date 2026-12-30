/** Marks that are drawn once more somewhere else. */
import { mark, type Mark } from '../canvas/marks';

const bares = new WeakMap<Mark, Mark>();
/** Only what is seen of it: no pointer finds it, and nobody hears it twice. */
export function bare(of: Mark): Mark {
  const known = bares.get(of);
  if (known !== undefined) return known;
  const {
    'data-thing': _,
    'pointer-events': _events,
    role: _role,
    'aria-label': _label,
    ...attrs
  } = of.attrs;
  const children = of.children.flatMap((child): (string | Mark)[] => {
    if (typeof child === 'string') return [child];
    return child.tag === 'title' ? [] : [bare(child)];
  });
  const isLink = of.tag === 'a';
  const made = mark(isLink ? 'g' : of.tag, isLink ? {} : attrs, children);
  bares.set(of, made);
  return made;
}
