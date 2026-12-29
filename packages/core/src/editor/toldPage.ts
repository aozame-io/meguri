/** A text for what was drawn by hand: Mermaid for all of a page, or SQL for the tables on it. */
import { databaseIn } from '../database/tables';
import type { Measure } from '../draw/text';
import { DiagramError } from '../file/error';
import { newShape } from '../file/fresh';
import { drawnOn } from '../file/mermaid';
import type { Line, Page, Shape } from '../model';
import { around, familyOf, withInner } from '../shapes/place';
import { scribed, scribedSql, type Scope, type Scribed } from '../written/scribe';
import { refitted } from './groups';
import { gathered } from './tellingScope';

/** The language of a text. */
export type Telling = 'mermaid' | 'sql';
type Way = { readonly route: Line['route']; readonly measure: Measure };

/** The tables with all that lies around and in them, and the lines between them. */
function tablesOn({ family, things }: Scope): Scope {
  const { tables } = databaseIn({ things });
  const tops = tables.map(({ id }) => {
    const table = family.byId.get(id);
    const above = table && around(family, table).findLast(({ kind }) => kind !== 'layer');
    return above?.id ?? id;
  });
  const all = withInner(family, tops);
  const isIn = (id: string | undefined): boolean => all.has(id ?? '');
  return {
    family,
    things: things.filter(
      (thing) =>
        all.has(thing.id) ||
        (thing.kind === 'line' && isIn(thing.from.thing) && isIn(thing.to.thing)),
    ),
  };
}

/** The page with what it shows in a group that has a text, and the id of that. Throws a `DiagramError`. */
export function toldPage(
  page: Page,
  layer: string,
  way: Way,
  telling: Telling,
): { page: Page; group: string } {
  const { scope: drawn, header } = drawnOn(page);
  const isSql = telling === 'sql';
  const scope = isSql ? tablesOn(drawn) : drawn;
  const empty = newShape('group', layer, { x: 0, y: 0, width: 0, height: 0 });
  const home = { ...way, layer: empty.id };
  const found: Scribed | undefined = isSql ? scribedSql(scope, home) : scribed(header, scope, home);
  if (found === undefined || found.keys.size === 0)
    throw new DiagramError(`nothing on the page can be told in ${isSql ? 'SQL' : 'Mermaid'}`);
  const group: Shape = { ...empty, told: { text: found.text } };
  const things = [...page.things, group];
  const whole = { family: familyOf(things), things: scope.things };
  const next = refitted(gathered({ ...page, things }, group, whole, found.keys), group.id);
  return { page: next, group: group.id };
}
