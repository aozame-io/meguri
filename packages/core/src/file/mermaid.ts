/** Files of Mermaid (`.mmd`), and those of SQL: opened as a drawing that keeps their text, and written of any drawing. */
import { NO_THING } from '../brands';
import { answered } from '../designs/later';
import { lettersHere, type Measure } from '../draw/text';
import { areAllTables } from '../editor/tablesOn';
import { scopeOf } from '../editor/tellingScope';
import { toldGroup } from '../editor/toldGroup';
import { newPage, type Diagram, type Line, type Page, type Shape } from '../model';
import { familyOf, isShown, placeOf } from '../shapes/place';
import { isFlowchart, scribed, type Scope } from '../written/scribe';
import type { Home } from '../written/things';
import { isMermaid } from '../written/written';
import { DiagramError } from './error';

/** The page that a text of Mermaid or SQL tells, which keeps the text. */
export function readMermaid(text: string, name = 'Page-1'): Diagram {
  const page = newPage(name);
  const layer = page.things[0]?.id ?? NO_THING;
  const things = toldGroup(text, page, { layer, route: 'around', measure: lettersHere() });
  return { pages: [answered({ ...page, things: [...page.things, ...things] })], kept: undefined };
}

export const tellersIn = ({ things }: Scope): Shape[] =>
  things.filter(
    (thing): thing is Shape => thing.kind === 'shape' && thing.told?.text !== undefined,
  );
/** The text that all on the page comes from, with what was changed since. */
function ownText(page: Page, { family, things }: Scope, home: Home): string | undefined {
  const [group] = tellersIn({ family, things });
  const text = group?.told?.text;
  if (group === undefined || text === undefined || !isMermaid(text)) return undefined;
  const scope = scopeOf(page, group);
  const known = new Set([group.id, ...scope.things.map(({ id }) => id)]);
  if (things.some(({ id }) => !known.has(id))) return undefined;
  const own = { ...home, layer: group.id };
  return scribed(text, { family, things: scope.things }, own)?.text;
}

/**
 * The text for a diagram among other words, as in Markdown. Nothing for a page with nothing to tell. What stands apart from a
 * diagram that is no flowchart has no words there.
 */
export function blockText(page: Page): string | undefined {
  const { scope, header } = drawnOn(page);
  const home = { layer: NO_THING, route: 'around', measure: lettersHere() } as const;
  const own = ownText(page, scope, home);
  if (own !== undefined) return own;
  const [group] = tellersIn(scope);
  const old = group?.told?.text ?? '';
  if (group !== undefined && isMermaid(old) && !isFlowchart(old))
    return scribed(old, scopeOf(page, group), { ...home, layer: group.id })?.text ?? old;
  const text = scribed(header, scope, home)?.text;
  return text?.trim() === header ? undefined : text;
}

/** Whether most lines go down, or to the right. */
function headerFor({ family, things }: Scope): string {
  const middleOf = (id: string | undefined): [number, number] | undefined => {
    const thing = family.byId.get(id ?? '');
    if (thing?.kind !== 'shape') return undefined;
    const { box } = placeOf(family, thing);
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const lines = things.filter((thing): thing is Line => thing.kind === 'line');
  const turns = lines.map(({ from, to }) => {
    const [a, b] = [middleOf(from.thing), middleOf(to.thing)];
    return a === undefined || b === undefined
      ? 0
      : Math.sign(Math.abs(b[0] - a[0]) - Math.abs(b[1] - a[1]));
  });
  return turns.reduce((sum, turn) => sum + turn, 0) > 0 ? 'flowchart LR' : 'flowchart TD';
}

/** How a text begins that tells the tables of a database. */
export const ENTITIES = 'erDiagram';

/** All that is seen on a page, and how a text of it begins: tables alone are an ER diagram, all else is a flowchart. */
export function drawnOn(page: Page): { scope: Scope; header: string } {
  const family = familyOf(page.things);
  const things = page.things.filter((thing) => thing.kind !== 'layer' && isShown(family, thing));
  const scope = { family, things };
  return { scope, header: areAllTables(scope) ? ENTITIES : headerFor(scope) };
}

/** Whether a page shows tables of a database and nothing else. */
export const showsOnlyTables = (page: Page): boolean => drawnOn(page).header === ENTITIES;

export type MermaidOptions = {
  /** Which page, from 0. */
  readonly page?: number | undefined;
  /** How wide a text is. Left out, the browser is asked; where there is none, it is guessed. */
  readonly measure?: Measure | undefined;
};
/**
 * A page as the text of a Mermaid file. A page that was made of such a text gives that text, with what was changed in
 * the drawing; one with nothing but tables of a database becomes an ER diagram, and any other one a flowchart. Mermaid lays it out itself: places, sizes, and looks that it has no words for are
 * not in it. Throws a `DiagramError` when there is nothing on the page that Mermaid has words for.
 */
export function writeMermaid(diagram: Diagram, options: MermaidOptions = {}): string {
  const page = diagram.pages[options.page ?? 0];
  if (page === undefined) throw new RangeError('the drawing has no such page');
  const { scope, header } = drawnOn(page);
  const home = {
    layer: NO_THING,
    route: 'around',
    measure: options.measure ?? lettersHere(),
  } as const;
  const text = ownText(page, scope, home) ?? scribed(header, scope, home)?.text;
  if (text === undefined || text.trim() === header)
    throw new DiagramError('nothing on the page can be told in Mermaid');
  return text.endsWith('\n') ? text : `${text}\n`;
}
