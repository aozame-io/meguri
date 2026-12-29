/** With version 10 a board can have a kind, and the page for each one lists the forms instead of all boards. */
import { readDiagram, workflowOf, writeDiagram } from 'meguri/preact';

import { BOARDS, FORM } from './appTables';
import { boardOf, BUTTON, fieldOf, partsOf } from './form';
import { FORMS, type Part } from './seedBoards';
import type { Design } from './store';
import { say } from './words';

/** What the list of all boards was called. */
const BEFORE = say('Boards', 'ボード');
const isAll = ({ text, data }: Part): boolean =>
  text === BEFORE && data?.['table'] === BOARDS && (data['where'] ?? '') === '';

export async function withKinds(design: Design): Promise<Design> {
  const flows = await Promise.all(
    Object.entries(design.flows).map(async ([id, { drawing }]) => {
      const { steps } = workflowOf(await readDiagram(drawing));
      return steps.some(({ kind }) => kind === 'save') ? [id] : [];
    }),
  );
  const saving = new Set(flows.flat());
  const boards = await Promise.all(
    Object.entries(design.boards).map(async ([id, board]) => {
      const parts = partsOf(await readDiagram(board.form));
      // What is filled in there becomes a new row
      const isForm =
        parts.some((part) => fieldOf(part) !== undefined) &&
        parts.some(({ kind, data }) => kind === BUTTON && saving.has(data['flow'] ?? ''));
      const next = parts.map((part): Part => {
        const { for: whom } = part.data;
        return isAll(part)
          ? {
              ...part,
              kind: FORMS.kind,
              text: FORMS.text ?? '',
              data: { ...FORMS.data, ...(whom !== undefined && { for: whom }) },
            }
          : part;
      });
      const isListed = id === 'you' && parts.some(isAll);
      return [
        id,
        {
          ...board,
          ...(isForm && { kind: board.kind ?? FORM }),
          ...(isListed && { form: writeDiagram(boardOf(next)) }),
        },
      ] as const;
    }),
  );
  return { ...design, boards: Object.fromEntries(boards) };
}
