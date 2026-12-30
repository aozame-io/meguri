/** What is painted with a thing keeps its pattern when that thing is deleted: as a picture of it. */
import { mark, svgText, tidyPart } from '../canvas/marks';
import { sceneOf } from '../draw/scene';
import type { Measure } from '../draw/text';
import { sourceApart } from '../draw/tiling';
import type { Page } from '../model';
import type { Paint } from '../paint';
import { familyOf } from '../shapes/place';

/** Where the pattern stands in one tile, in widths and heights of it. */
const PLACES = {
  none: [[0, 0]],
  rows: [
    [0, 0],
    [0.5, 1],
  ],
  columns: [
    [0, 0],
    [1, 0.5],
  ],
} as const;

const AROUND = [-1, 0, 1];

/** One tile, with the room around it. In rows or columns that stand further, two of them. */
function pictured(paint: Paint, page: Page, measure: Measure): Paint | undefined {
  const { from, scale = 1, gap = 0, gapDown = 0, offset, ...kept } = paint;
  const family = familyOf(page.things);
  const thing = family.byId.get(from ?? '');
  const source =
    thing &&
    sourceApart(page, { family, colors: undefined }, thing, (apart) =>
      sceneOf(apart, { measure, live: false }),
    );
  if (source === undefined) return undefined;
  const { box, marks } = source;
  const [across, down] = [box.width + gap / scale, box.height + gapDown / scale];
  if (across < 0.1 || down < 0.1) return undefined;
  const wide = tidyPart(offset === 'columns' ? 2 * across : across);
  const high = tidyPart(offset === 'rows' ? 2 * down : down);
  // A line around it goes over its edge, into the tiles beside it
  const places = AROUND.flatMap((row) =>
    PLACES[offset ?? 'none'].flatMap(([x, y]) =>
      AROUND.map((column) => ({ x: x * across + column * wide, y: y * down + row * high })),
    ),
  );
  const [width, height] = [wide * scale, high * scale];
  const viewBox = `0 0 ${String(wide)} ${String(high)}`;
  const svg = svgText(
    mark('svg', { xmlns: 'http://www.w3.org/2000/svg', width, height, viewBox }, [
      mark('defs', {}, [mark('g', { id: 'tile' }, marks)]),
      ...places.map(({ x, y }) =>
        mark('use', {
          href: '#tile',
          transform: `translate(${String(tidyPart(x - box.x))} ${String(tidyPart(y - box.y))})`,
        }),
      ),
    ]),
  );
  const image = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return { ...kept, as: 'picture', fit: 'tile', image, wide, high, scale };
}

const isMadeOf = (gone: ReadonlySet<string>, all: readonly Paint[] | undefined): boolean =>
  all?.some(({ as, from }) => as === 'shape' && from !== undefined && gone.has(from)) === true;

/** The page after an edit. What its patterns were made of may be in the page before it only. */
export function withPatterns(before: Page, now: Page, measure: Measure): Page {
  const isPainted = now.things.some(
    (one) => one.kind === 'shape' && (one.look.paints ?? one.look.border?.paints) !== undefined,
  );
  if (!isPainted || before.things === now.things) return now;
  const here = new Set(now.things.map(({ id }) => id));
  const gone = new Set(before.things.filter(({ id }) => !here.has(id)).map(({ id }) => id));
  if (gone.size === 0) return now;
  const kept = (all: readonly Paint[]): readonly Paint[] =>
    all.map((one) => (isMadeOf(gone, [one]) ? (pictured(one, before, measure) ?? one) : one));
  const things = now.things.map((thing) => {
    if (thing.kind !== 'shape') return thing;
    const { look } = thing;
    const [paints, border] = [look.paints, look.border];
    if (!isMadeOf(gone, paints) && !isMadeOf(gone, border?.paints)) return thing;
    const changed = {
      ...look,
      ...(paints && { paints: kept(paints) }),
      ...(border?.paints && { border: { ...border, paints: kept(border.paints) } }),
    };
    return { ...thing, look: changed };
  });
  return { ...now, things };
}
