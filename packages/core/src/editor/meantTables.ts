/** Finds what can become tables and relations among what was drawn freely, and makes them of it. */
import type { ThingId } from '../brands';
import { databaseIn } from '../database/tables';
import type { Measure } from '../draw/text';
import type { Line, Page, Shape } from '../model';
import { familyOf, withInner } from '../shapes/place';
import { freeName } from './dataRows';
import { sidesOf, withRelation } from './drawnRelations';
import { planFor, withTable, type Plan } from './drawnTables';
import { isGroup } from './groups';
import type { Joining } from './joining';
import { refitted } from './refitting';

export type Drawn = {
  readonly shapes: ReadonlyMap<string, Plan>;
  readonly lines: readonly string[];
};
export const NONE: Drawn = { shapes: new Map(), lines: [] };

/**
 * What of the chosen things can get a meaning: their boxes, and the lines between those and other tables. `isSaid` tells
 * that each one was named by itself.
 */
export function drawnAmong(page: Page, ids: readonly ThingId[], isSaid = false): Drawn {
  const family = familyOf(page.things);
  const groups = ids.filter((id) => isGroup(family.byId.get(id)));
  const chosen = new Set([...ids, ...withInner(family, groups)]);
  const plans = new Map<string, Plan | undefined>();
  const planOf = (shape: Shape): Plan | undefined => {
    if (!plans.has(shape.id)) plans.set(shape.id, planFor(family, shape));
    return plans.get(shape.id);
  };
  const all = page.things.filter((thing) => thing.kind === 'line');
  const { references, crowds } = databaseIn(page);
  const known = new Set([...references.map(({ id }) => id), ...crowds]);
  const free = all.filter(({ id }) => !known.has(id));
  const wanted = new Set(chosen);
  const isOne = (shape: Shape): boolean => planOf(shape) !== undefined;
  free
    .filter(({ id }) => chosen.has(id))
    .forEach((line) => {
      sidesOf(page, line, isOne)?.forEach(({ id }) => {
        wanted.add(id);
      });
    });
  const found = new Map(
    page.things.flatMap((thing): [ThingId, Plan][] => {
      // A note beside the others stays one
      const isMeant =
        thing.kind === 'shape' &&
        wanted.has(thing.id) &&
        (thing.shape !== 'note' || wanted.size === 1 || (isSaid && chosen.has(thing.id)));
      const plan = isMeant ? planOf(thing) : undefined;
      return plan === undefined ? [] : [[thing.id, plan]];
    }),
  );
  // A row that is a box is none by itself
  const parts = new Set(
    [...found.values()].flatMap(({ lines, others }) =>
      [others, lines.flatMap(({ from }) => from ?? [])].flat().map(({ shape }) => shape.id),
    ),
  );
  const shapes = new Map([...found].filter(([id]) => !parts.has(id)));
  const lines = free.filter((line) => {
    const sides = sidesOf(page, line, ({ id }) => shapes.has(id));
    return sides !== undefined && (chosen.has(line.id) || sides.some(({ id }) => shapes.has(id)));
  });
  return { shapes, lines: lines.map(({ id }) => id) };
}

/** The groups that the things lie in go by their size. */
export const fitted = (page: Page, ids: Iterable<string>): Page => {
  const { byId } = familyOf(page.things);
  const groups = [...ids].map((id) => byId.get(byId.get(id)?.parent ?? '')).filter(isGroup);
  return [...new Set(groups.map(({ id }) => id))].reduce(refitted, page);
};
export const lineIn = (page: Page, id: string): Line | undefined => {
  const thing = familyOf(page.things).byId.get(id);
  return thing?.kind === 'line' ? thing : undefined;
};

type Way = {
  readonly joining: Pick<Joining, 'withReference' | 'waiting'>;
  readonly measure: Measure;
};
/** The page with tables of the boxes, and relations of the lines between them. */
export function withMeaning(page: Page, { shapes, lines }: Drawn, { joining, measure }: Way): Page {
  const tables = [...shapes].reduce((next, [id, plan]) => {
    const shape = familyOf(next.things).byId.get(id);
    if (shape?.kind !== 'shape') return next;
    const name = freeName('table_name', databaseIn(next).tables);
    return withTable(next, shape, plan, { name, measure });
  }, page);
  const related = lines.reduce((next, id) => {
    const line = lineIn(next, id);
    return line === undefined ? next : withRelation(next, line, joining);
  }, tables);
  return fitted(related, shapes.keys());
}
