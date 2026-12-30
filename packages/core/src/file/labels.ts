/** Where the text of a line stands, and how the text of a cell is broken, as the files mean it. */
import type { Point } from '../canvas/geometry';
import { numberOf } from './find';
import type { XmlElement } from './xml';

/** Along the line only where the geometry says so: else its numbers mean nothing, and the text stands in the middle. */
export const alongOf = (geometry: XmlElement | undefined): Point =>
  geometry?.attrs['relative'] === '1'
    ? { x: numberOf(geometry.attrs['x'], 0), y: numberOf(geometry.attrs['y'], 0) }
    : { x: 0, y: 0 };

/** What may only hold parts of its own: a break between those is none of the text. */
const BETWEEN =
  /(?<=<\/?(?:table|tbody|thead|tr|ul|ol|colgroup)\b[^>]*>|<\/(?:td|th|li)>)\s*\n\s*/giu;
/** A new line in the HTML of a cell is one in its text too, unlike in a web page. */
export const broken = (html: string): string =>
  html.includes('\n') ? html.replaceAll(BETWEEN, '').replaceAll('\n', '<br>') : html;
