/** What shapes and lines have in common when they are drawn. */
import { mark, tidy, type Mark } from '../canvas/marks';
import { addressOf } from '../file/address';
import type { About, Line, Shape, Sketch } from '../model';
import type { Edge } from '../shapes/place';
import type { Said } from '../shapes/saying';
import type { Colors } from './dark';
import { sketched } from './sketch';
import type { Measure } from './text';

export type DrawOptions = {
  readonly measure: Measure;
  /** For the screen: with what a pointer can hit, and the ids to know it by. */
  readonly live: boolean;
  /** The colors for the paper it is drawn on. */
  readonly colors?: Colors | undefined;
  /** The id of a scenario: what it does not pass is drawn faintly. */
  readonly scenario?: string | undefined;
};

export function dashes({ dash, dashStays, strokeWidth }: Edge): string | undefined {
  const by = dashStays === true ? 1 : Math.max(1, strokeWidth);
  return dash.length === 0 ? undefined : dash.map((long) => String(tidy(long * by))).join(' ');
}

export const pen = (look: Edge): Mark['attrs'] => ({
  stroke: look.stroke ?? 'none',
  'stroke-width': look.strokeWidth,
  'stroke-dasharray': dashes(look),
  'stroke-linejoin': 'round',
});

/** What comes up while a pointer rests on a thing: its tooltip, and in the editor else its data. */
export function tooltipMarks(
  { tooltip, data = [] }: About,
  said: Said | undefined,
  live: boolean,
): Mark[] {
  const known = live ? data.map(({ name, value }) => `${name}: ${value}`).join('\n') : '';
  const words = said?.tooltip ?? tooltip ?? known;
  return words === '' ? [] : [mark('title', {}, [words])];
}
/** In a file, a thing with a link is one that can be clicked. */
export const linked = (made: Mark, link: string | undefined, live: boolean): Mark => {
  const address = live ? undefined : addressOf(link);
  if (address === undefined) return made;
  return mark('a', { href: address, target: '_blank', rel: 'noopener' }, [made], made.key);
};

/** As they are, or as a hand draws them. */
export function inStyle(marks: Mark[], { id, kind, look }: Shape | Line, live: boolean): Mark[] {
  const { sketch, strokeWidth } = look;
  if (sketch === undefined) return marks;
  // The sign at the end of a line is too small to be hatched
  const now: Sketch = kind === 'line' ? { ...sketch, fill: 'solid' } : sketch;
  return sketched(marks, { sketch: now, wide: strokeWidth, id, live });
}
