/** What a link makes stand out for a moment. */
import { NO_THING, type ThingId } from '../brands';
import { grow, type Box, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import { sceneOf, type Scene } from '../draw/scene';
import { guessed } from '../draw/text';
import type { Page, Thing } from '../model';
import { cornersOn, type Placed } from '../shapes/place';

export type Glow = {
  readonly ids: readonly ThingId[];
  readonly color: string;
  readonly opacity: number;
};
/** How far it stands off, in pixels of the screen. */
const OFF = 4;

type Foreseen = { readonly ids: readonly ThingId[]; readonly page: Page };
/** Where a layout would put things: their edges, and the ways of the lines. */
export function foreseenMarks({ ids, page }: Foreseen, view: View): Mark[] {
  const scene = sceneOf(page, { measure: guessed, live: true });
  const all = new Set(ids);
  const isBetween = (thing: Thing): boolean =>
    thing.kind === 'line' &&
    all.has(thing.from.thing ?? NO_THING) &&
    all.has(thing.to.thing ?? NO_THING);
  const lines = page.things.flatMap((thing) => (isBetween(thing) ? [thing.id] : []));
  const glow = { ids: [...ids, ...lines], color: 'var(--guide)', opacity: 1 };
  return [mark('g', { 'data-part': 'foreseen' }, glowMarks(scene, view, [glow], { off: 0 }))];
}

/** `boxOf` says what of a shape it goes around. */
export const glowMarks = (
  scene: Scene,
  view: View,
  glows: readonly Glow[],
  { off = OFF, boxOf = ({ box }) => box }: { off?: number; boxOf?: (placed: Placed) => Box } = {},
): Mark[] =>
  glows.flatMap(({ ids, color, opacity }) => {
    const around = (name: 'polygon' | 'polyline', points: readonly Point[]): Mark =>
      mark(name, {
        points: points
          .map((point) => toScreen(view, point))
          .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
          .join(' '),
        stroke: color,
        'stroke-opacity': opacity,
        'data-part': 'glow',
      });
    return ids.flatMap((id) => {
      const [placed, line] = [scene.placed.get(id), scene.lines.get(id)];
      if (placed !== undefined)
        return [
          around('polygon', cornersOn({ ...placed, box: grow(boxOf(placed), off / view.scale) })),
        ];
      return line === undefined ? [] : [around('polyline', line.points)];
    });
  });
