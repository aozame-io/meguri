/** Giving frames their columns. */
import { columnsFor, soundColumns, type Columns } from '../columns';
import type { Page } from '../model';
import { patched } from './edits';
import { canStack } from './stacks';

/** The page with those columns in the frames; without any for nothing. What is left out stays as it is. */
export const withColumns = (
  page: Page,
  ids: readonly string[],
  change: Partial<Columns> | undefined,
): Page =>
  patched(page, ids, (thing) => {
    if (thing.kind !== 'shape' || !canStack(thing)) return thing;
    const { columns = columnsFor(thing.box.width) } = thing;
    return { ...thing, columns: change && soundColumns({ ...columns, ...change }) };
  });
