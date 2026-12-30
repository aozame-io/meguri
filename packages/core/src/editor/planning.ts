/** Gantt charts follow what is moved in them: a bar comes to a whole day, and the tasks that wait for it go with it. */
import type { ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import { withTables } from '../database/only';
import type { Measure } from '../draw/text';
import type { Page, Shape, Thing } from '../model';
import { plansHere } from '../more/later';
import { familyOf, withInner } from '../shapes/place';
import { anyOf } from '../shapes/things';
import { keyed } from '../written/keys';
import { isPlan, placesAll, scribed, type Scope } from '../written/scribe';
import type { Home } from '../written/things';
import { besideTitle } from '../written/title';
import { moved } from './edits';
import { retold } from './retelling';

const textOf = (thing: Thing | undefined): string | undefined =>
  thing?.kind === 'shape' ? thing.told?.text : undefined;
const isDated = (thing: Thing | undefined): thing is Shape => isPlan(textOf(thing) ?? '');
/** What stands where its text says. */
const isChart = (thing: Thing | undefined): thing is Shape => placesAll(textOf(thing) ?? '');
const hasCharts = anyOf(isChart);
const hasDates = anyOf(isDated);

/** The chart after an edit, where the days stay under the pointer: with another first day, it begins further left or right. */
function datesHeld(before: Page, after: Page, id: ThingId): Page {
  const chartIn = ({ things }: Page) => {
    const { byId, within } = familyOf(things);
    const [group, scale] = [byId.get(id), plansHere()?.scaleIn(within.get(id) ?? [])];
    return group?.kind === 'shape' && scale !== undefined
      ? { ...scale, left: group.box.x + scale.left }
      : undefined;
  };
  const [was, is] = [chartIn(before), chartIn(after)];
  if (was === undefined || is === undefined) return after;
  const x = Math.round(was.left - is.left - (was.from - is.from) * is.wide);
  return x === 0 ? after : moved(after, [id], { x, y: 0 });
}

/** Whether most of the shapes are as large as the text makes them. */
function isInSize(things: readonly Thing[], told: readonly Thing[]): boolean {
  const sizes = new Map(
    told.flatMap((thing) =>
      thing.kind === 'shape' ? [[thing.told?.key, thing.box] as const] : [],
    ),
  );
  const same = things.flatMap((thing): boolean[] => {
    const box = thing.kind === 'shape' ? sizes.get(thing.told?.key) : undefined;
    return thing.kind === 'shape' && box !== undefined
      ? [Math.abs(box.width - thing.box.width) + Math.abs(box.height - thing.box.height) < 1]
      : [];
  });
  return same.filter(Boolean).length * 2 >= same.length;
}
function placed(text: string, scope: Scope, home: Home) {
  const next = scribed(text, scope, home);
  return next && { ...next, isInSize: isInSize(scope.things, keyed(text, home).things) };
}

/** All that lies in the group, however deep. */
function innerOf({ things }: Page, id: ThingId): Thing[] {
  const inside = withInner(familyOf(things), [id]);
  return things.filter((thing) => thing.id !== id && inside.has(thing.id));
}

function relaid(page: Page, group: Shape, measure: Measure): Page {
  const family = familyOf(page.things);
  const things = innerOf(page, group.id);
  const text = group.told?.text ?? '';
  const way = { route: 'around', measure } as const;
  const home = { ...way, layer: group.id };
  const next = isDated(group)
    ? besideTitle(text, things, (rest) =>
        plansHere()?.planned(text, { family, things: rest }, keyed(text, home)),
      )
    : placed(text, { family, things }, home);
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
  const told = retold({ ...page, things: all }, group, next.text, way, names);
  return isDated(group) ? datesHeld(page, told, group.id) : told;
}

/** Again, when one that only stood on the page lies in a part of the diagram now: then the text can say it too. */
function settled(page: Page, id: ThingId, measure: Measure): Page {
  const family = familyOf(page.things);
  const group = family.byId.get(id);
  if (group?.kind !== 'shape') return page;
  const text = group.told?.text ?? '';
  if (!placesAll(text) || isPlan(text)) return page;
  const things = innerOf(page, id);
  const home = { route: 'around', measure, layer: id } as const;
  const next = scribed(text, { family, things }, home);
  return next === undefined || next.text === text ? page : relaid(page, group, measure);
}

/** The page after an edit, with all charts in order that something was changed in. */
export function plansKept(before: Page, after: Page, measure: Measure): Page {
  if (before === after || !hasCharts(after.things)) return after;
  const was = familyOf(before.things);
  return after.things.filter(isChart).reduce((page, group) => {
    const old = was.byId.get(group.id);
    const [then, all] = [innerOf(before, group.id), innerOf(after, group.id)];
    const isSame = then.length === all.length && then.every((thing, i) => thing === all[i]);
    // What is typed in the text is laid out by that
    return isSame || !isChart(old) || old.told?.text !== group.told?.text
      ? page
      : settled(relaid(page, group, measure), group.id, measure);
  }, after);
}

/** How far the arrow keys move things that are to go `by`: tasks of a chart go by a day, or a row. */
function chartStep(page: Page, ids: readonly ThingId[], by: Point): Point {
  if (!hasDates(page.things)) return by;
  const { byId, within } = familyOf(page.things);
  const homes = new Set(ids.map((id) => byId.get(id)?.parent));
  const [home] = homes;
  const group = byId.get(home ?? '');
  if (homes.size !== 1 || !isDated(group)) return by;
  const step = plansHere()?.stepOn(group.told?.text ?? '', within.get(group.id) ?? []);
  return step === undefined ? by : { x: Math.sign(by.x) * step.x, y: Math.sign(by.y) * step.y };
}
export const nudged = (page: Page, ids: readonly ThingId[], by: Point): Page =>
  moved(page, withTables(familyOf(page.things), ids), chartStep(page, ids, by));
