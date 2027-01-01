/** What hangs on what, by the lines of a page. */
import type { Line, Page, Shape } from '../model';
import type { Family } from '../shapes/place';

export type Branch = { readonly line: Line; readonly from: Shape; readonly to: Shape };
/** Lines from one shape to another that lies in the same thing: only those are in one row. */
export function branchesOf(page: Page, family: Family): Branch[] {
  return page.things.flatMap((line) => {
    if (line.kind !== 'line') return [];
    const from = family.byId.get(line.from.thing ?? '');
    const to = family.byId.get(line.to.thing ?? '');
    return from?.kind === 'shape' &&
      to?.kind === 'shape' &&
      from !== to &&
      from.parent === to.parent
      ? [{ line, from, to }]
      : [];
  });
}
