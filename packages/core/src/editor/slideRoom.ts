/**
 * Large things on a slide: a table, a chart, a picture or a diagram takes the place of a text that is still empty, or the
 * free place below the title, and is as large as there is room.
 */
import type { ThingId } from '../brands';
import { overlaps, type Box } from '../canvas/geometry';
import { boundsOfAll, sceneOf, type Scene } from '../draw/scene';
import type { Measure } from '../draw/text';
import { plain, type Page, type Shape, type Thing } from '../model';
import { familyOf, withInner } from '../shapes/place';
import { gridOf, isTable } from '../shapes/tables';
import { BELOW_TITLE, boxOn } from '../slide';
import { patched, removed } from './edits';
import { scaledWhole } from './scaling';
import { placedAt, scaled } from './sizes';

type Room = { readonly box: Box; readonly taken: ThingId | undefined };
const isEmptyBody = (thing: Thing): thing is Shape =>
  thing.kind === 'shape' && thing.slot === 'body' && plain(thing.text).trim() === '';

/** Where there is room on a slide beside what is `without`. */
function roomOn({ slide, things }: Page, { placed }: Scene, without: ReadonlySet<string>) {
  if (slide === undefined) return undefined;
  const empty = things.find((thing) => isEmptyBody(thing) && !without.has(thing.id));
  const own = empty && placed.get(empty.id)?.box;
  if (own !== undefined) return { box: own, taken: empty?.id } satisfies Room;
  const box = boxOn(slide, BELOW_TITLE);
  const isTaken = [...placed.values()].some(
    ({ shape, box: other }) =>
      !without.has(shape.id) && shape.slot !== 'title' && overlaps(other, box),
  );
  return isTaken ? undefined : ({ box, taken: undefined } satisfies Room);
}

/** A row is that high at most: two words in a table that fills the slide would be lost in it. */
const ROW_AT_MOST = 72;
/** Letters of a flow chart are too small to be read from the last row, and one shape does not fill the wall. */
const MOST_GROWTH = 2.4;
const [SMALL, LARGE] = [12, 20];

function filledTable(page: Page, table: Shape, box: Box): Page {
  const family = familyOf(page.things);
  const rows = Math.max(1, gridOf(family, table).rows.length);
  const height = Math.min(box.height, rows * ROW_AT_MOST);
  const by = { x: box.width / table.box.width, y: height / table.box.height };
  const inner = [...withInner(family, [table.id])].filter((id) => id !== table.id);
  const spread = patched(page, inner, (thing) => {
    const next = scaled(thing, by);
    return next.kind === 'shape' && next.textLook.size === SMALL
      ? { ...next, textLook: { ...next.textLook, size: LARGE } }
      : next;
  });
  return placedAt(spread, new Map([[table.id, { ...box, height }]]));
}

/** The slide with these new things in the free place, or in the box `into`. Nothing where there is none, or the page is no slide. */
export function filled(
  page: Page,
  ids: readonly ThingId[],
  measure: Measure,
  into?: Box,
): Page | undefined {
  if (page.slide === undefined || ids.length === 0) return undefined;
  const scene = sceneOf(page, { measure, live: false });
  const [from, room] = [
    boundsOfAll(scene, ids),
    into === undefined
      ? roomOn(page, scene, withInner(scene.family, ids))
      : { box: into, taken: undefined },
  ];
  if (from === undefined || room === undefined) return undefined;
  const { box, taken } = room;
  const place = (now: Page): Page => (taken === undefined ? now : removed(now, [taken]));
  const [only, ...others] = ids.map((id) => scene.family.byId.get(id));
  if (only?.kind === 'shape' && others.length === 0) {
    if (only.chart !== undefined || only.image !== undefined || only.shows !== undefined)
      return place(placedAt(page, new Map([[only.id, box]])));
    if (isTable(only)) return place(filledTable(page, only, box));
  }
  const by = Math.min(MOST_GROWTH, box.width / from.width, box.height / from.height);
  const [width, height] = [from.width * by, from.height * by];
  const to = {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
  return place(scaledWhole(page, scene, ids, { from, to }));
}

/** The same for something from a list: only what is made to be large, and not a shape or an icon. */
export function filledAlone(
  page: Page,
  ids: readonly ThingId[],
  measure: Measure,
): Page | undefined {
  const [id, ...others] = ids;
  const only = others.length === 0 ? page.things.find((one) => one.id === id) : undefined;
  if (only?.kind !== 'shape') return undefined;
  const isLarge = only.chart !== undefined || only.shows !== undefined || isTable(only);
  return isLarge ? filled(page, ids, measure) : undefined;
}
