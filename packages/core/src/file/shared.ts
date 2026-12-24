/** The styles and kits of a `.drawio` file, which belong to all of its pages. */
import type { Diagram, Page } from '../model';
import { kitsIn, withKitsIn } from './kits';
import { readThing } from './ownRead';
import { thingValue } from './ownWrite';
import { stylesIn, withStylesIn } from './styles';
import type { XmlElement } from './xml';

type Shared = Pick<Diagram, 'kits' | 'styles'>;

/** From the first page that has any: another one may have been put before that. */
export function sharedIn(pages: readonly Page[]): Shared {
  const outermost = pages.map(({ things }) => things[0]?.kept?.around);
  return {
    styles: outermost.flatMap((around) => stylesIn(around) ?? [])[0],
    kits: outermost.map((around) => kitsIn(around, readThing)).find((kits) => kits !== undefined),
  };
}
/** The outermost cell of a page with them, and without them where they are left out. */
export const withSharedIn = (element: XmlElement, { styles, kits }: Shared): XmlElement =>
  withKitsIn(withStylesIn(element, styles), kits, [readThing, thingValue]);
