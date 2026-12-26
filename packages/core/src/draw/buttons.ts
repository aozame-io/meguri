/** Shapes that are buttons in an SVG inside of a page. What a press does is up to the page. */
import { mark, type Mark } from '../canvas/marks';
import { around } from '../shapes/place';
import type { Colors } from './dark';
import type { Scene } from './scene';

/** The names of the buttons, by the ids of the shapes. */
export type Buttons = Readonly<Record<string, string>>;

const RING = { light: '#0a5cc2', dark: '#8ab4ff', both: 'light-dark(#0a5cc2,#8ab4ff)' } as const;
/** Around the button that the keyboard is at. */
export const ringStyle = (colors: Colors): string =>
  `[role=button][data-thing]:focus{outline:none}[role=button][data-thing]:focus-visible{outline:3px solid ${RING[colors]};outline-offset:1px}`;
/** What the ring needs around the drawing. */
export const RING_ROOM = 4;

const lettersIn = (of: Mark | string): string =>
  typeof of === 'string' ? of : of.children.map(lettersIn).join('');

/**
 * The same with a space, which is not seen, between two lines whose words the name keeps apart. Who says to a computer what to
 * press reads it from the drawing, so the name has to be what stands there. A word that goes on in the next line gets none.
 */
function spaced(of: Mark, name: string): Mark {
  let left = name;
  const within = (one: Mark): Mark => ({
    ...one,
    children: one.children.flatMap((child) => {
      if (typeof child === 'string') return [child];
      if (child.tag !== 'text') return [within(child)];
      const letters = lettersIn(child).replaceAll(/\s+/gu, ' ').trim();
      const isNext = left.startsWith(letters);
      if (isNext) left = left.slice(letters.length);
      const isApart = !isNext || left.startsWith(' ');
      left = left.trimStart();
      return isApart ? [child, ' '] : [child];
    }),
  });
  return within(of);
}

/** The marks of the scene with these shapes as buttons. What lies in such a shape belongs to it, but for a link. */
export function withButtons({ marks, family }: Scene, buttons: Buttons): Mark[] {
  const names = new Map(Object.entries(buttons));
  if (names.size === 0) return [...marks];
  return marks.map((one) => {
    const thing = one.key === undefined ? undefined : family.byId.get(one.key);
    if (thing === undefined) return one;
    const name = names.get(thing.id);
    // Also where nothing is filled
    const pressed = { cursor: 'pointer', 'pointer-events': 'all' };
    if (name !== undefined)
      return mark(
        'g',
        { role: 'button', tabindex: 0, 'aria-label': name, 'data-thing': thing.id, ...pressed },
        [spaced(one, name)],
      );
    const outer = around(family, thing).find(({ id }) => names.has(id));
    if (outer === undefined || thing.kind === 'layer' || thing.link !== undefined) return one;
    return mark('g', { 'data-thing': outer.id, ...pressed }, [one]);
  });
}
