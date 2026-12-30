/** What things that were drawn freely stand for: boxes become tables and lines relations, and can be free again. */
import type { ThingId } from '../brands';
import { tableAt } from '../database/only';
import { databaseIn } from '../database/tables';
import { isDesigned } from '../designs/known';
import type { Line, Page, Thing } from '../model';
import { familyOf, withInner, type Family } from '../shapes/place';
import { freedRelation, withRelation } from './drawnRelations';
import type { Editor } from './editor';
import { patched } from './edits';
import { freedRow, freedTable } from './freedTables';
import { isGroup } from './groups';
import type { Joining } from './joining';
import { drawnAmong, fitted, hasPlan, lineIn, NONE, withMeaning, type Drawn } from './meantTables';

const isRelation = (thing: Thing | undefined): thing is Line =>
  thing?.kind === 'line' && thing.means?.as === 'relation';
/** The tables, relations and lone rows with a meaning among the chosen things. */
function meantAmong(family: Family, ids: readonly ThingId[]): Thing[] {
  const groups = ids.filter((id) => isGroup(family.byId.get(id)));
  const all = [...ids, ...withInner(family, groups)].flatMap((id) => {
    const thing = tableAt(family, id) ?? family.byId.get(id);
    return thing?.means === undefined || isDesigned(thing) ? [] : [thing];
  });
  return [...new Set(all)];
}

export function meaningCommands(
  editor: Editor,
  joining: Pick<Joining, 'withReference' | 'waiting'>,
) {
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
      const isLines = editor.chosen().every(({ kind }) => kind === 'line');
      if (!isLines && !editor.state().fixed && hasPlan(editor.page(), editor.selection()))
        return 'tables';
      const { shapes, lines } = drawn();
      if (isLines) return lines.length === 0 ? undefined : 'relations';
      return shapes.size > 0 ? 'tables' : lines.length > 0 ? 'relations' : undefined;
    },
    /** Makes tables of the chosen boxes, and relations of the lines between them. */
    makeTables(): void {
      const { shapes, lines } = drawn();
      if (shapes.size === 0 && lines.length === 0) return;
      const ids = editor.selection();
      editor.edit(
        (page) => withMeaning(page, { shapes, lines }, { joining, measure: editor.measure }),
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
