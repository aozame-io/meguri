/** Marks that tell which thing they are, for the page that a picture is a part of. */
import { mark, type Mark } from '../canvas/marks';
import { targetOf } from '../file/address';
import type { Diagram } from '../model';
import type { Scene } from './scene';

export const pageName = (page: number): string => `page-${String(page + 1)}`;

/** Links out of the drawing are there already: these are to its other pages. */
export function withNames(marks: readonly Mark[], { family }: Scene, { pages }: Diagram): Mark[] {
  return marks.map((one) => {
    const thing = one.key === undefined ? undefined : family.byId.get(one.key);
    if (thing === undefined) return one;
    const target = targetOf(thing.link);
    const page =
      target !== undefined && 'page' in target
        ? pages.findIndex(({ id }) => id === target.page)
        : -1;
    const led = page < 0 ? one : mark('a', { href: `#${pageName(page)}` }, [one]);
    return mark('g', { 'data-thing': thing.id }, [led], one.key);
  });
}
