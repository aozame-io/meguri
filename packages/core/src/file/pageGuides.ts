/** The guide lines of a page in a file. diagrams.net has none, and keeps ours as a word of our own on the outermost cell. */
import type { PageGuides } from '../pageGuides';
import { extraIn, withExtraIn } from './extras';
import { list, number, partsOf, type Read } from './values';
import type { XmlElement } from './xml';

const GUIDES = 'meguriGuides';

/** Nothing where there is no line. */
export const readGuides: Read<PageGuides | undefined> = (value, at) => {
  const { get } = partsOf(value, at);
  const [x, y] = [get('x', list(number), []), get('y', list(number), [])];
  return x.length + y.length === 0 ? undefined : { x, y };
};
export const guidesIn = (around: XmlElement | undefined): PageGuides | undefined =>
  extraIn(around, GUIDES, readGuides);
export const withGuidesIn = (element: XmlElement, guides: PageGuides | undefined): XmlElement =>
  withExtraIn(element, GUIDES, [element.name === 'mxCell' ? undefined : guidesIn(element), guides]);
