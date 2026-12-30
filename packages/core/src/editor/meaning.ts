/** What things that were drawn freely stand for: boxes become tables and lines relations, and can be free again. */
import { tableAt } from '../database/only';
import { databaseIn } from '../database/tables';
import type { Line, Page, Shape, Thing } from '../model';
import { familyOf, withInner, type Family } from '../shapes/place';
import { freeName } from './dataRows';
import { freedRelation, sidesOf, withRelation, type Joining } from './drawnRelations';
import { planFor, withTable, type Plan } from './drawnTables';
import type { Editor } from './editor';
import { patched } from './edits';
import { freedRow, freedTable } from './freedTables';
import { isGroup, refitted } from './groups';

type Drawn = {
  readonly shapes: ReadonlyMap<string, Plan>;
  readonly lines: readonly string[];
};
const NONE: Drawn = { shapes: new Map(), lines: [] };

/** What of the chosen things can get a meaning: their boxes, and the lines between those and other tables. */
function drawnAmong(page: Page, ids: readonly string[]): Drawn {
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
    page.things.flatMap((thing): [string, Plan][] => {
      // A note beside the others stays one
      const isMeant =
        thing.kind === 'shape' &&
        wanted.has(thing.id) &&
        (thing.shape !== 'note' || wanted.size === 1);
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

const isRelation = (thing: Thing | undefined): thing is Line =>
  thing?.kind === 'line' && thing.means !== undefined;
/** The tables, relations and lone rows with a meaning among the chosen things. */
function meantAmong(family: Family, ids: readonly string[]): Thing[] {
  const groups = ids.filter((id) => isGroup(family.byId.get(id)));
  const all = [...ids, ...withInner(family, groups)].flatMap((id) => {
    const thing = tableAt(family, id) ?? family.byId.get(id);
    return thing?.means === undefined ? [] : [thing];
  });
  return [...new Set(all)];
}

/** The groups that the things lie in go by their size. */
const fitted = (page: Page, ids: Iterable<string>): Page => {
  const { byId } = familyOf(page.things);
  const groups = [...ids].map((id) => byId.get(byId.get(id)?.parent ?? '')).filter(isGroup);
  return [...new Set(groups.map(({ id }) => id))].reduce(refitted, page);
};
const lineIn = (page: Page, id: string): Line | undefined => {
  const thing = familyOf(page.things).byId.get(id);
  return thing?.kind === 'line' ? thing : undefined;
};

export function meaningCommands(editor: Editor, joining: Joining) {
  let known: { page: Page; ids: readonly string[]; found: Drawn } | undefined;
  const drawn = (): Drawn => {
    const [page, ids] = [editor.page(), editor.selection()];
    if (editor.state().fixed || ids.length === 0) return NONE;
    if (known?.page !== page || known.ids !== ids)
      known = { page, ids, found: drawnAmong(page, ids) };
    return known.found;
  };
  const meant = (): Thing[] =>
    editor.state().fixed ? [] : meantAmong(editor.scene().family, editor.selection());
  const freed = (page: Page, thing: Thing): Page => {
    const family = familyOf(page.things);
    const now = family.byId.get(thing.id);
    if (now?.means === undefined) return page;
    if (now.kind === 'line') return freedRelation(page, now);
    if (now.kind === 'layer') return page;
    if (now.means.as === 'column')
      return patched(page, [now.id], (one) =>
        one.kind === 'shape' ? freedRow(one, undefined) : one,
      );
    // Without its table a relation says nothing
    const inside = withInner(family, [now.id]);
    const lines = page.things.filter(
      (one): one is Line =>
        isRelation(one) &&
        [one.from.thing, one.to.thing].some((id) => id !== undefined && inside.has(id)),
    );
    const without = lines.reduce(freed, page);
    const table = familyOf(without.things).byId.get(now.id);
    return table?.kind === 'shape' ? freedTable(without, table, editor.measure) : without;
  };
  const turnable = (): Line | undefined => {
    const [line, second] = editor.chosen();
    return second === undefined && isRelation(line) && !editor.state().fixed ? line : undefined;
  };
  return {
    /** What `makeTables` would make of the chosen things, or nothing. */
    canMakeTables(): 'tables' | 'relations' | undefined {
      const { shapes, lines } = drawn();
      const isLines = editor.chosen().every(({ kind }) => kind === 'line');
      if (isLines) return lines.length === 0 ? undefined : 'relations';
      return shapes.size > 0 ? 'tables' : lines.length > 0 ? 'relations' : undefined;
    },
    /** Makes tables of the chosen boxes, and relations of the lines between them. */
    makeTables(): void {
      const { shapes, lines } = drawn();
      if (shapes.size === 0 && lines.length === 0) return;
      const ids = editor.selection();
      editor.edit(
        (page) => {
          const tables = [...shapes].reduce((next, [id, plan]) => {
            const shape = familyOf(next.things).byId.get(id);
            if (shape?.kind !== 'shape') return next;
            const name = freeName('table_name', databaseIn(next).tables);
            return withTable(next, shape, plan, { name, measure: editor.measure });
          }, page);
          const related = lines.reduce((next, id) => {
            const line = lineIn(next, id);
            return line === undefined ? next : withRelation(next, line, joining);
          }, tables);
          return fitted(related, shapes.keys());
        },
        { select: ids },
      );
    },
    /** Whether something that is chosen was drawn freely before it became a table or a relation. */
    canFree: (): boolean => meant().length > 0,
    /** Makes the chosen tables and relations what they were, with what they say by now. */
    free(): void {
      const things = meant();
      if (things.length === 0) return;
      const ids = things.map(({ id }) => id);
      editor.edit((page) => fitted(things.reduce(freed, page), ids), { select: ids });
    },
    /** Whether the chosen line is a relation that can go the other way. */
    canTurnRelation: (): boolean => turnable() !== undefined,
    /** Lets the other one of the two tables refer. */
    turnRelation(): void {
      const line = turnable();
      if (line === undefined) return;
      const { references } = databaseIn(editor.page());
      const child = references.find(({ id }) => id === line.id)?.from;
      editor.edit((page) => {
        const free = freedRelation(page, line);
        const own = lineIn(free, line.id);
        if (own === undefined) return page;
        const next = withRelation(free, own, joining);
        const isSame = databaseIn(next).references.find(({ id }) => id === line.id)?.from === child;
        return isSame ? withRelation(free, own, joining, true) : next;
      });
    },
  };
}
