/** What a newer app does to what an older one has kept, so that nobody loses it. */
import { readDiagram } from 'meguri/preact';

import { PEOPLE_BOARD } from './route';
import { boardForYou, boardOfPeople, PEOPLE_NAME } from './seedBoards';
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

/** The organization had a page of its own until version 6. */
const withPeople = (design: Design): Design =>
  Object.hasOwn(design.boards, PEOPLE_BOARD)
    ? design
    : {
        ...design,
        boards: { ...design.boards, [PEOPLE_BOARD]: { name: PEOPLE_NAME, form: boardOfPeople() } },
      };

export async function upgraded(design: Design): Promise<Design> {
  const { version = 4 } = design;
  const next = version < 5 ? await withPageForYou(design) : design;
  return { ...(version < 6 ? withPeople(next) : next), version: VERSION };
}
