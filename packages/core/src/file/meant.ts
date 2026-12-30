/**
 * What a file only says of boxes and lines that somebody drew, or wrote there by hand: `"means": { "as": "table" }`. Here
 * they become so.
 */
import { NO_THING, type ThingId } from '../brands';
import { databaseIn } from '../database/tables';
import { lettersHere } from '../draw/text';
import { joiningOf } from '../editor/joining';
import { drawnAmong, withMeaning } from '../editor/meantTables';
import { settled } from '../editor/settling';
import type { Diagram, Page } from '../model';
import { routeFor } from './fresh';

/** Those that somebody made one of in the editor know how they were before. */
const saidIn = ({ things }: Page): ThingId[] =>
  things
    .filter(
      ({ means }) =>
        means?.was === undefined && (means?.as === 'table' || means?.as === 'relation'),
    )
    .map(({ id }) => id);

/** The drawing with tables and relations of all that is said to be one, and the same one where there is nothing like that. */
export function withMeanings(diagram: Diagram): Diagram {
  if (diagram.pages.every((page) => saidIn(page).length === 0)) return diagram;
  const measure = lettersHere();
  const pages = diagram.pages.map((page) => {
    const joining = joiningOf({
      database: databaseIn,
      measure,
      layer: () => page.things[0]?.id ?? NO_THING,
      route: () => routeFor(diagram),
    });
    const ids = saidIn(page);
    if (ids.length === 0) return page;
    const next = withMeaning(page, drawnAmong(page, ids, true), { joining, measure });
    // A table is as high as its rows, also before the first edit
    return settled(page, next, measure);
  });
  return { ...diagram, pages };
}
