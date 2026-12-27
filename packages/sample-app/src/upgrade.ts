/** What a newer app does to what an older one has kept, so that nobody loses it. */
import { readDiagram, workflowOf } from 'meguri/preact';

import { PEOPLE_BOARD } from './route';
import { boardForYou, boardOfPeople, PEOPLE_NAME, withForms, withUrgent } from './seedBoards';
import { flowOfUrgent, URGENT_NAME } from './seedFlows';
import type { Design } from './store';
import { tablesOf } from './tables';
import { say } from './words';

/** Goes up with each change after which the kept form is another one. Then a step below brings what was kept there. */
export const VERSION = 6;

/** The page for each one who uses the app came with version 5. */
async function withPageForYou(design: Design): Promise<Design> {
  const expenses = tablesOf(await readDiagram(design.database)).find(({ fields }) => {
    const kinds = fields.slice(2, 5).map(({ asks }) => asks);
    return kinds.join(' ') === 'row row number';
  });
  if (expenses === undefined || Object.hasOwn(design.boards, 'you')) return design;
  const you = { name: say('For you', 'マイページ'), form: boardForYou(expenses) };
  return { ...design, boards: { ...design.boards, you } };
}

/** The first board for expenses has two buttons since version 6, each with a flow of its own. */
async function withTwoButtons(design: Design): Promise<Design> {
  const { claims } = design.boards;
  const { approvals } = design.flows;
  if (claims === undefined || approvals === undefined) return design;
  const { steps } = workflowOf(await readDiagram(approvals.drawing));
  const table = steps.find(({ kind }) => kind === 'save')?.data['table'] ?? '';
  const form = await withUrgent(claims.form);
  return form === claims.form
    ? design
    : {
        ...design,
        boards: { ...design.boards, claims: { ...claims, form } },
        flows: { ...design.flows, urgent: { name: URGENT_NAME, drawing: flowOfUrgent(table) } },
      };
}

/** With version 6 the organization, which had a page of its own, is a board, and the page for each one begins with the forms. */
async function withParts(design: Design): Promise<Design> {
  const { you } = design.boards;
  return {
    ...design,
    boards: {
      ...design.boards,
      ...(you && { you: { ...you, form: await withForms(you.form) } }),
      [PEOPLE_BOARD]: design.boards[PEOPLE_BOARD] ?? { name: PEOPLE_NAME, form: boardOfPeople() },
    },
  };
}

export async function upgraded(design: Design): Promise<Design> {
  const { version = 4 } = design;
  const next = version < 5 ? await withPageForYou(design) : design;
  return {
    ...(version < 6 ? await withTwoButtons(await withParts(next)) : next),
    version: VERSION,
  };
}
