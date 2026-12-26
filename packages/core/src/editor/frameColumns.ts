/** Giving frames what they are laid out by. */
import { columnsFor, soundColumns, soundSquares, type Columns } from '../columns';
import type { Page } from '../model';
import { patched } from './edits';
import { canStack } from './stacks';

const LENGTHS = { columns: 'width', rows: 'height' } as const;
/** The page with those columns, or rows, in the frames; without any for nothing. What is left out stays as it is. */
export const withColumns = (
  page: Page,
  { ids, as = 'columns' }: { ids: readonly string[]; as?: keyof typeof LENGTHS },
  change: Partial<Columns> | undefined,
): Page =>
  patched(page, ids, (thing) => {
    if (thing.kind !== 'shape' || !canStack(thing)) return thing;
    const now = thing[as] ?? columnsFor(thing.box[LENGTHS[as]]);
    return { ...thing, [as]: change && soundColumns({ ...now, ...change }) };
  });
export const withSquares = (page: Page, ids: readonly string[], size: number | undefined): Page =>
  patched(page, ids, (thing) =>
    thing.kind === 'shape' && canStack(thing)
      ? { ...thing, squares: size === undefined ? undefined : soundSquares(size) }
      : thing,
  );
