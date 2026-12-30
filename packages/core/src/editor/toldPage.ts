/** A text for what was drawn by hand: Mermaid for all of a page, or SQL or an ER diagram of Mermaid for the tables on it. */
import { NO_THING, type ThingId } from '../brands';
import type { Measure } from '../draw/text';
import { isDynamo } from '../dynamo/known';
import { DiagramError } from '../file/error';
import { newShape } from '../file/fresh';
import { drawnOn, ENTITIES } from '../file/mermaid';
import type { Line, Page, Shape } from '../model';
import { familyOf } from '../shapes/place';
import { scribed, scribedSql, type Scope, type Scribed } from '../written/scribe';
import { refitted } from './refitting';
import { tablesOn } from './tablesOn';
import { gathered } from './tellingScope';

/** The language of a text. `er` is Mermaid too, of the tables alone, and `dynamo` a design for DynamoDB. */
export type Telling = 'mermaid' | 'er' | 'sql' | 'dynamo';
type Way = { readonly route: Line['route']; readonly measure: Measure };

const HEADERS: Partial<Record<Telling, string>> = { er: ENTITIES, dynamo: 'dynamodb' };
/** The cards of a design for DynamoDB, with their rows and the lines between them. */
function designOn({ family, things }: Scope): Scope {
  const cards = new Set(things.filter(isDynamo).map(({ id }) => id));
  return {
    family,
    things: things.filter(
      (thing) =>
        cards.has(thing.id) || (thing.kind === 'shape' && cards.has(thing.parent ?? NO_THING)),
    ),
  };
}

/** The page with what it shows in a group that has a text, and the id of that. Throws a `DiagramError`. */
export function toldPage(
  page: Page,
  layer: ThingId,
  way: Way,
  telling: Telling,
): { page: Page; group: ThingId } {
  const { scope: drawn, header } = drawnOn(page);
  const isSql = telling === 'sql';
  const scope =
    telling === 'mermaid' ? drawn : telling === 'dynamo' ? designOn(drawn) : tablesOn(drawn);
  const empty = newShape('group', layer, { x: 0, y: 0, width: 0, height: 0 });
  const home = { ...way, layer: empty.id };
  const found: Scribed | undefined = isSql
    ? scribedSql(scope, home)
    : scribed(HEADERS[telling] ?? header, scope, home);
  if (found === undefined || found.keys.size === 0)
    throw new DiagramError(`nothing on the page can be told in ${isSql ? 'SQL' : 'Mermaid'}`);
  const group: Shape = { ...empty, told: { text: found.text } };
  const things = [...page.things, group];
  const whole = { family: familyOf(things), things: scope.things };
  const next = refitted(gathered({ ...page, things }, group, whole, found.keys), group.id);
  return { page: next, group: group.id };
}
