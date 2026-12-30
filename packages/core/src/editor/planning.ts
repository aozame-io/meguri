/** Gantt charts follow what is moved in them: a bar comes to a whole day, and the tasks that wait for it go with it. */
import type { ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import { withTables } from '../database/only';
import type { Measure } from '../draw/text';
import type { Page, Shape, Thing } from '../model';
import { familyOf } from '../shapes/place';
import { anyOf } from '../shapes/things';
import { keyed } from '../written/keys';
import { scaleIn, stepOn } from '../written/planPlaces';
import { planned } from '../written/planScribe';
import { isPlan } from '../written/scribe';
import { moved } from './edits';
import { retold } from './retelling';

const isChart = (thing: Thing | undefined): thing is Shape =>
  thing?.kind === 'shape' && thing.told?.text !== undefined && isPlan(thing.told.text);
const hasCharts = anyOf(isChart);

/** The chart after an edit, where the days stay under the pointer: with another first day, it begins further left or right. */
function datesHeld(before: Page, after: Page, id: ThingId): Page {
  const chartIn = ({ things }: Page) => {
    const { byId, within } = familyOf(things);
    const [group, scale] = [byId.get(id), scaleIn(within.get(id) ?? [])];
    return group?.kind === 'shape' && scale !== undefined
      ? { ...scale, left: group.box.x + scale.left }
      : undefined;
  };
  const [was, is] = [chartIn(before), chartIn(after)];
  if (was === undefined || is === undefined) return after;
  const x = Math.round(was.left - is.left - (was.from - is.from) * is.wide);
  return x === 0 ? after : moved(after, [id], { x, y: 0 });
}

function relaid(page: Page, group: Shape, measure: Measure): Page {
  const family = familyOf(page.things);
  const things = family.within.get(group.id) ?? [];
  const text = group.told?.text ?? '';
  const way = { route: 'around', measure } as const;
  const next = planned(text, { family, things }, keyed(text, { ...way, layer: group.id }));
  // One that somebody made larger keeps its size: its text follows all the same
  if (next?.isInSize !== true) return page;
  const names = new Map<string, string>();
  const known = new Set<string>();
  const inside = new Set(things.map(({ id }) => id));
  const all = page.things.map((thing): Thing => {
    if (!inside.has(thing.id)) return thing;
    const [key, now] = [thing.told?.key, next.keys.get(thing.id)];
    const isCopy = key === undefined || known.has(key);
    if (key !== undefined) known.add(key);
    const own = isCopy ? `new ${thing.id}` : key;
    if (now !== undefined && now !== own) names.set(now, own);
    return isCopy && now !== undefined ? { ...thing, told: { key: own } } : thing;
  });
  return datesHeld(page, retold({ ...page, things: all }, group, next.text, way, names), group.id);
}

/** The page after an edit, with all charts in order that something was changed in. */
export function plansKept(before: Page, after: Page, measure: Measure): Page {
  if (before === after || !hasCharts(after.things)) return after;
  const [was, now] = [familyOf(before.things), familyOf(after.things)];
  return after.things.filter(isChart).reduce((page, group) => {
    const old = was.byId.get(group.id);
    const [then, all] = [was.within.get(group.id) ?? [], now.within.get(group.id) ?? []];
    const isSame = then.length === all.length && then.every((thing, i) => thing === all[i]);
    // What is typed in the text is laid out by that
    return isSame || !isChart(old) || old.told?.text !== group.told?.text
      ? page
      : relaid(page, group, measure);
  }, after);
}

/** How far the arrow keys move things that are to go `by`: tasks of a chart go by a day, or a row. */
function chartStep(page: Page, ids: readonly ThingId[], by: Point): Point {
  if (!hasCharts(page.things)) return by;
  const { byId, within } = familyOf(page.things);
  const homes = new Set(ids.map((id) => byId.get(id)?.parent));
  const [home] = homes;
  const group = byId.get(home ?? '');
  if (homes.size !== 1 || !isChart(group)) return by;
  const step = stepOn(group.told?.text ?? '', within.get(group.id) ?? []);
  return step === undefined ? by : { x: Math.sign(by.x) * step.x, y: Math.sign(by.y) * step.y };
}
export const nudged = (page: Page, ids: readonly ThingId[], by: Point): Page =>
  moved(page, withTables(familyOf(page.things), ids), chartStep(page, ids, by));
