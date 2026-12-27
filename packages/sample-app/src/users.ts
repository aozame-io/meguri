import { workflowOf } from 'meguri/preact';

import { savesIn } from './flow';
import { choosesFrom } from './form';
import type { Kept } from './useKept';

/** The names of the boards and flows that go by a table. */
export const usersOf = (
  { boards, flows }: Pick<Kept, 'boards' | 'flows'>,
  table: string,
): string[] =>
  [
    ...Object.values(boards).filter((board) => choosesFrom(board, table)),
    ...Object.values(flows).filter(({ drawing }) => savesIn(workflowOf(drawing), table)),
  ].map(({ name }) => name);
