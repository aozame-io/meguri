/**
 * Shapes that are the pattern of a paint. What such a paint shows is another part of the drawing, which it cannot know:
 * the paint leaves a place for it, and here that is filled with what is seen of that part by then.
 */
import { sure, ThingId } from '../brands';
import { boxAround, type Box } from '../canvas/geometry';
import { mark, tidyPart, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { newLayer, type Page, type Shape, type Thing } from '../model';
import { canPaint, type Paint } from '../paint';
import { cornersOn, withInner } from '../shapes/place';
import { bare } from './bare';
import type { Colors } from './dark';
import type { Scene } from './scene';

const PLACE = 'data-tiles';
/** More of them slow the drawing down, and are too small to be seen. */
const MOST = 1000;

/** The place for the pattern in a shape of that size, turned with the paint. */
export const tilesFor = (paint: Paint, size: Size): Mark[] =>
  paint.from === undefined
    ? []
    : [
        mark('g', {
          [PLACE]: [
            encodeURIComponent(paint.from),
            size.width,
            size.height,
            paint.scale ?? 1,
            paint.gap ?? 0,
            paint.gapDown ?? 0,
            paint.angle ?? 0,
            paint.offset ?? '',
          ].join(' '),
        }),
      ];

const hasTiles = (paints: readonly Paint[] | undefined): boolean =>
  paints?.some(({ as, from }) => as === 'shape' && from !== undefined) === true;
/** Whether something else of the drawing is seen in its paints. */
export const showsOthers = (shape: Shape): boolean =>
  (hasTiles(shape.look.paints) || hasTiles(shape.look.border?.paints)) && canPaint(shape);

export type Source = { readonly box: Box; readonly marks: readonly Mark[] };
type Drawn = Pick<Scene, 'marks' | 'placed' | 'order'>;
type Apart = (page: Page) => Drawn;
const apartBefore = new WeakMap<
  Thing,
  {
    readonly things: readonly Thing[];
    readonly colors: Colors | undefined;
    readonly source: Source | undefined;
  }
>();
/** What a pattern shows of a thing that is hidden on the page: as if it were shown, by itself. */
export function sourceApart(
  page: Page,
  { family, colors }: Pick<Tiling, 'family' | 'colors'>,
  top: Thing,
  drawApart: Apart,
): Source | undefined {
  const ids = withInner(family, [top.id]);
  const things = page.things.filter(({ id }) => ids.has(id));
  const known = apartBefore.get(top);
  const isKnown =
    known?.colors === colors &&
    known?.things.length === things.length &&
    known.things.every((one, i) => one === things[i]);
  if (known !== undefined && isKnown) return known.source;
  const layer = newLayer(sure(ThingId, 'pattern'));
  const shown = things.map((one) =>
    one === top ? { ...one, parent: layer.id, hidden: false } : one,
  );
  const scene = drawApart({ ...page, things: [layer, ...shown] });
  const box = boxAround([...scene.placed.values()].flatMap((one) => cornersOn(one)));
  const marks = scene.marks.map(bare);
  const source = box === undefined || marks.length === 0 ? undefined : { box, marks };
  apartBefore.set(top, { things, colors, source });
  return source;
}
const pair = (x: number, y: number): string => `${String(tidyPart(x))} ${String(tidyPart(y))}`;

function filled(place: string, { box, marks }: Source, id: string): Mark[] {
  const [, ...words] = place.split(' ');
  const [width = 0, height = 0, scale = 1, gap = 0, gapDown = 0, angle = 0] = words.map(Number);
  const offset = words.at(-1);
  const turn = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  // Turned around the middle, they still cover all of the shape
  const [wide, high] = [width * cos + height * sin, width * sin + height * cos];
  const [across, down] = [box.width * scale + gap, box.height * scale + gapDown];
  if (!(across > 0 && down > 0)) return [];
  const more = Math.sqrt(Math.max(1, ((wide / across + 2) * (high / down + 2)) / MOST));
  const step = { x: across * more, y: down * more };
  const [left, top] = [(width - wide) / 2, (height - high) / 2];
  const rows = Array.from({ length: Math.ceil(high / step.y) + 1 }, (_, i) => i);
  const columns = Array.from({ length: Math.ceil(wide / step.x) + 1 }, (_, i) => i);
  const uses = rows.flatMap((row) =>
    columns.map((column) => {
      const x = column - (offset === 'rows' && row % 2 === 1 ? 0.5 : 0);
      const y = row - (offset === 'columns' && column % 2 === 1 ? 0.5 : 0);
      return mark('use', {
        href: `#${id}`,
        transform: `translate(${pair(left + x * step.x, top + y * step.y)})`,
      });
    }),
  );
  const by = `scale(${String(tidyPart(scale * more))}) translate(${pair(-box.x, -box.y)})`;
  return [
    mark('defs', {}, [mark('g', { id }, [mark('g', { transform: by }, marks)])]),
    angle === 0
      ? mark('g', {}, uses)
      : mark('g', { transform: `rotate(${String(angle)} ${pair(width / 2, height / 2)})` }, uses),
  ];
}

const placesIn = ({ attrs, children }: Mark): string[] => {
  const place = attrs[PLACE];
  if (place !== undefined) return [String(place)];
  return children.flatMap((child) => (typeof child === 'string' ? [] : placesIn(child)));
};

const madeBefore = new WeakMap<
  Mark,
  { readonly sources: readonly (Source | undefined)[]; readonly made: Mark }
>();
const isSame = (a: Source | undefined, b: Source | undefined): boolean =>
  a === b ||
  (a !== undefined &&
    a.marks.length === b?.marks.length &&
    a.marks.every((one, i) => one === b.marks[i]));

type Tiling = Pick<Scene, 'page' | 'family' | 'placed' | 'order' | 'colors'> & {
  /** Draws other things in the same way, for those that are hidden here. */
  readonly drawApart?: Apart | undefined;
  readonly seenBoxOf: (id: ThingId) => Box | undefined;
  /** What is seen of the others. One with such a paint is seen without it in the pattern of another. */
  readonly seenOf: (id: ThingId) => Mark | undefined;
};
/** Gives each mark the patterns that are made of other shapes. */
export function tiling(
  { page, family, placed, order, colors, drawApart, seenBoxOf, seenOf }: Tiling,
  wholeOf: (id: ThingId) => Mark | undefined,
): (id: ThingId) => Mark | undefined {
  const known = new Map<string, Source | undefined>();
  const sourceOf = (name: string): Source | undefined => {
    if (known.has(name)) return known.get(name);
    const thing = family.byId.get(decodeURIComponent(name));
    const ids = thing === undefined ? new Set<ThingId>() : withInner(family, [thing.id]);
    const parts = order.filter(({ id }) => ids.has(id));
    const marks = parts.flatMap(({ id }) => {
      const seen = seenOf(id);
      return seen === undefined ? [] : [bare(seen)];
    });
    const box = boxAround(
      parts
        .flatMap(({ id }) => seenBoxOf(id) ?? [])
        .flatMap(({ x, y, width, height }) => [
          { x, y },
          { x: x + width, y: y + height },
        ]),
    );
    const isShown = parts.some(({ id }) => id === thing?.id);
    const found =
      thing !== undefined && !isShown && drawApart !== undefined
        ? sourceApart(page, { family, colors }, thing, drawApart)
        : box === undefined || marks.length === 0
          ? undefined
          : { box, marks };
    known.set(name, found);
    return found;
  };
  return (id) => {
    const [whole, now] = [wholeOf(id), placed.get(id)];
    if (whole === undefined || now === undefined || !showsOthers(now.ruled ?? now.shape))
      return whole;
    const sources = placesIn(whole).map((place) => sourceOf(place.split(' ')[0] ?? ''));
    const before = madeBefore.get(whole);
    if (before?.sources.every((one, i) => isSame(one, sources[i])) === true) return before.made;
    let count = 0;
    const withPlaces = (one: Mark): Mark => {
      const place = one.attrs[PLACE];
      if (place !== undefined) {
        const source = sources[count];
        count += 1;
        const name = `meguri-tiles-${id.replaceAll(/[^\w-]/gu, '_')}-${String(count)}`;
        return mark('g', {}, source === undefined ? [] : filled(String(place), source, name));
      }
      const children = one.children.map((child) =>
        typeof child === 'string' ? child : withPlaces(child),
      );
      return children.every((child, i) => child === one.children[i]) ? one : { ...one, children };
    };
    const made = withPlaces(whole);
    madeBefore.set(whole, { sources, made });
    return made;
  };
}
