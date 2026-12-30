/**
 * A drawing that belongs to a text, such as a file of Mermaid or SQL. The text says what there is, and the drawing where
 * it is and how it looks: each can be changed, and the other one follows.
 */
import { answered } from '../designs/later';
import { lettersHere, type Measure } from '../draw/text';
import { retold } from '../editor/retelling';
import { gathered, scopeOf } from '../editor/tellingScope';
import type { Diagram, Page, Shape } from '../model';
import { familyOf } from '../shapes/place';
import { isFlowchart, isScribed, scribed, type Scribed } from '../written/scribe';
import { tellsDrizzle } from '../written/written';
import { DiagramError } from './error';
import { drawnOn, tellersIn } from './mermaid';

type Teller = { readonly page: Page; readonly group: Shape; readonly text: string };
/** The only text in a drawing, of a kind that `isKnown` says. Nothing when there is none, or more than one. */
function tellerIn({ pages }: Diagram, isKnown = isScribed): Teller | undefined {
  const [found, ...others] = pages.flatMap((page) =>
    tellersIn({ family: familyOf(page.things), things: page.things }).map((group) => ({
      page,
      group,
      text: group.told?.text ?? '',
    })),
  );
  return others.length === 0 && found !== undefined && isKnown(found.text) ? found : undefined;
}
/** Whether a drawing can be saved as the text that it was made of. */
export const isTold = (diagram: Diagram): boolean => tellerIn(diagram) !== undefined;
/** A schema of Drizzle for a database that none can be written for changes as well, and the drawing follows it. */
const isFollowed = (text: string): boolean => isScribed(text) || tellsDrizzle(text);
/** Whether `withTold` can put another text into a drawing: that of a file, or a schema of Drizzle. */
export const followsText = (diagram: Diagram): boolean =>
  tellerIn(diagram, isFollowed) !== undefined;

const wayHere = (): { route: 'around'; measure: Measure } => ({
  route: 'around',
  measure: lettersHere(),
});
/** What the drawing says now, in the words of its text. */
function saidIn({ page, group, text }: Teller): Scribed & { scope: ReturnType<typeof scopeOf> } {
  const { family, things } = drawnOn(page).scope;
  // A flowchart has words for all that is there
  const scope = isFlowchart(text)
    ? { family, things: things.filter(({ id }) => id !== group.id) }
    : scopeOf(page, group);
  const said = scribed(text, scope, { ...wayHere(), layer: group.id });
  if (said === undefined) throw new DiagramError('the drawing cannot be told in its text');
  return { ...said, scope };
}

/**
 * The text that a drawing was made of, with what was changed in the drawing. All else in it stays as it was written. Places, looks and
 * what the text has no words for are not in it. Throws a `DiagramError` when there is not one such text in the drawing, or when
 * a change cannot be told in it.
 */
export function writeTold(diagram: Diagram): string {
  const teller = tellerIn(diagram);
  if (teller === undefined) throw new DiagramError('the drawing has not one text to be told in');
  const said = saidIn(teller).text;
  const { text } = teller;
  // What was added gets the ends of the lines that the file has
  const isWindows = /\r\n/u.test(text) && !/(?<!\r)\n/u.test(text);
  return isWindows ? said.replaceAll(/\r?\n/gu, '\r\n') : said;
}

/**
 * The drawing after somebody changed its text, in another program or as an AI does: what the text still tells keeps its
 * place and its look. Throws a `DiagramError` when the text cannot be read, or when there is not one text in the drawing.
 */
export function withTold(diagram: Diagram, text: string): Diagram {
  const teller = tellerIn(diagram, isFollowed);
  if (teller === undefined) throw new DiagramError('the drawing has not one text to be told in');
  const { page, group } = teller;
  const withPage = (next: Page): Diagram => ({
    ...diagram,
    pages: diagram.pages.map((one) => (one === page ? answered(next) : one)),
  });
  if (!isScribed(teller.text))
    return teller.text === text ? diagram : withPage(retold(page, group, text, wayHere()));
  const said = saidIn(teller);
  if (said.text === text) return diagram;
  const own: Shape = { ...group, told: { ...group.told, text: said.text } };
  const next = retold(gathered(page, group, said.scope, said.keys), own, text, wayHere());
  return withPage(next);
}
