/** What lies behind the things of a page: a picture, or the things of another page. */
import type { Box } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import type { Diagram, Page } from '../model';
import type { Colors } from './dark';
import { sceneOf } from './scene';
import type { Measure } from './text';
import { boundsWithTexts } from './textBounds';

export type Behind = { readonly marks: readonly Mark[]; readonly bounds: Box | undefined };
const NOTHING: Behind = { marks: [], bounds: undefined };

/** That of the other page itself is left out: two pages could lie behind each other. */
export function behind(
  { pages }: Diagram,
  { backdrop, id }: Page,
  how: { readonly measure: Measure; readonly colors?: Colors | undefined },
): Behind {
  if (backdrop === undefined) return NOTHING;
  if ('image' in backdrop) {
    const { image, box } = backdrop;
    return {
      marks: [mark('image', { href: image, ...box, preserveAspectRatio: 'none' }, [], 'backdrop')],
      bounds: box,
    };
  }
  const other = pages.find((page) => page.id === backdrop.page && page.id !== id);
  if (other === undefined) return NOTHING;
  const scene = sceneOf(other, { ...how, live: false });
  return {
    marks: [mark('g', { 'pointer-events': 'none' }, scene.marks, 'backdrop')],
    bounds: boundsWithTexts(scene, how.measure),
  };
}
