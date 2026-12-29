/** What a newer app does to what an older one has kept, so that nobody loses it. */
import { formOf, readDiagram, workflowOf, writeDiagram, type Diagram } from 'meguri/preact';

import { carried } from './draft';
import { drawn, flowFrom } from './flow';
import { boardOf, COLUMNS, partsOf } from './form';
import { migrationOf } from './migrations';
import { PEOPLE_BOARD } from './route';
import { boardOfPeople, chartOf, PEOPLE_NAME, withUrgent, type Part } from './seedBoards';
import { urgentWay } from './seedFlows';
import { changesOf, snapshotOf } from './snapshots';
import type { Design, People, Rows, Store } from './store';
import { tablesOf } from './tables';
import { withApprovalsInTables } from './upgradeApprovals';
import { withOneFlow } from './upgradeFlows';
import { withForms, withoutKinds } from './upgradeLists';
import { withNormal } from './upgradeNormal';
import { FORMS_THEN, pageForYou, withTablesOnly } from './upgradeParts';
import { withPeople, withTables } from './upgradePeople';
import { say } from './words';

/** Goes up with each change after which the kept form is another one. Then a step below brings what was kept there. */
export const VERSION = 13;

/** With one more part at its beginning, if it has none like that yet. */
async function withFirst(form: string, first: Part): Promise<string> {
  const fields = partsOf(await readDiagram(form));
  const isThere = fields.some(
    ({ kind, data }) => kind === first.kind && data['table'] === first.data?.['table'],
  );
  if (isThere) return form;
  // Somebody's own part may have that id
  const id = fields.some((one) => one.id === first.id) ? crypto.randomUUID() : first.id;
  return writeDiagram(boardOf([{ ...first, id, span: COLUMNS }, ...fields]));
}

/** The page for each one who uses the app came with version 5. */
async function withPageForYou(design: Design): Promise<Design> {
  const expenses = tablesOf(await readDiagram(design.database)).find(({ fields }) => {
    const kinds = fields.slice(2, 5).map(({ asks }) => asks);
    return kinds.join(' ') === 'row row number';
  });
  if (expenses === undefined || Object.hasOwn(design.boards, 'you')) return design;
  const you = { name: say('For you', 'マイページ'), form: pageForYou(expenses) };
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
        flows: {
          ...design.flows,
          urgent: { name: URGENT_NAME, drawing: writeDiagram(drawn(urgentWay(table))) },
        },
      };
}

/** With version 6 the organization, which had a page of its own, is a board, and the page for each one begins with the forms. */
async function withParts(design: Design, people: People): Promise<Design> {
  const { you } = design.boards;
  return {
    ...design,
    boards: {
      ...design.boards,
      ...(you && { you: { ...you, form: await withFirst(you.form, FORMS_THEN) } }),
      [PEOPLE_BOARD]: design.boards[PEOPLE_BOARD] ?? {
        name: PEOPLE_NAME,
        form: boardOfPeople(people),
      },
    },
  };
}

/** The board of the organization begins with a chart since version 7. */
async function withOrgChart(design: Design, people: People): Promise<Design> {
  const { [PEOPLE_BOARD]: board } = design.boards;
  if (board === undefined) return design;
  const form = await withFirst(board.form, chartOf(people));
  return { ...design, boards: { ...design.boards, [PEOPLE_BOARD]: { ...board, form } } };
}

/** What stood on the first board for a new member, and in its flow. */
const JOINING = [
  ['name', 'text', say('Name', '名前')],
  ['section', 'text', say('Section', '部署')],
  ['go', 'button', say('Add', '登録する')],
].join(';');
/** People are added on the board of the organization. The board that was only for that goes with its flow, unless somebody changed it. */
async function withoutJoining(design: Design, people: People, used: ReadonlySet<string>) {
  const { members: board, ...boards } = design.boards;
  const { joining, ...flows } = design.flows;
  if (board === undefined) return design;
  const { fields } = formOf(await readDiagram(board.form));
  if (fields.map(({ id, kind, text }) => [id, kind, text]).join(';') !== JOINING) return design;
  const isFirst =
    joining !== undefined &&
    JSON.stringify(workflowOf(await readDiagram(joining.drawing)).steps) ===
      JSON.stringify(workflowOf(flowFrom(people.members.table)).steps);
  return isFirst && !used.has('joining') ? { ...design, boards, flows } : { ...design, boards };
}

const URGENT_NAME = say('Approve an urgent expense', '急ぎの経費の承認');
/** Until version 7 the units and the people stood beside the database, and what the first boards had came with one version after the other. */
async function withEighth(
  kept: Design,
  { database, rows, used }: { database: Diagram; rows: Rows; used: ReadonlySet<string> },
) {
  const { version = 4, organization, ...design } = kept;
  const { database: after, people } = withTables(database);
  const boards = await Promise.all(
    Object.entries(kept.boards).map(async ([id, board]) => {
      const form = await withTablesOnly(board.form, people);
      return [id, { ...board, form }] as const;
    }),
  );
  const eighth: Design = {
    ...design,
    people,
    database: writeDiagram(after),
    boards: Object.fromEntries(boards),
  };
  const fifth = version < 5 ? await withPageForYou(eighth) : eighth;
  const sixth = version < 6 ? await withTwoButtons(await withParts(fifth, people)) : fifth;
  const seventh = version < 7 ? await withOrgChart(sixth, people) : sixth;
  return {
    design: await withoutJoining(seventh, people, used),
    database: after,
    rows: withPeople(people, rows, { organization, database }),
  };
}

/** Brings it to the form of now, all of it or nothing. The database of before stays as a snapshot. */
export async function upgrade(store: Store, kept: Design): Promise<Design> {
  const { version = 4, applied = [] } = kept;
  if (version >= VERSION) return kept;
  const database = await readDiagram(kept.database);
  const [all, runs = [], before] = await Promise.all([
    store.readMigrations(),
    store.oldRuns?.(),
    Promise.all(
      tablesOf(database).map(async ({ id }) => [id, await store.rowsOf(id)] as const),
    ).then((entries) => Object.fromEntries(entries)),
  ]);
  const old = { database, rows: before };
  const eighth =
    version < 8
      ? await withEighth(kept, { ...old, used: new Set(runs.map(({ flow }) => flow)) })
      : { ...old, design: kept };
  const ninth = version < 9 ? await withApprovalsInTables(eighth.design, eighth, runs) : eighth;
  const tenth = await (version < 10 ? withForms(ninth.design) : withoutKinds(ninth.design));
  const {
    database: after,
    rows,
    design,
  } = await withNormal({
    ...ninth,
    design: version < 11 ? await withOneFlow(tenth, tablesOf(ninth.database)) : tenth,
  });
  // Where the tables are somebody's own, nothing but boards, flows and views is different
  if (after === database) {
    const now = { ...design, version: VERSION };
    await store.writeDesign(now);
    return now;
  }
  const name =
    version < 8
      ? say('People and approvals are in the DB', '組織と承認の状態を DB のテーブルに入れた')
      : say('Each thing is kept in one place', 'くり返しの値を別のテーブルに分けた');
  const made = migrationOf({ before: database, after }, { name }, { rows: before, all });
  const draft = kept.draft === undefined ? undefined : await readDiagram(kept.draft);
  const next: Design = {
    ...design,
    version: VERSION,
    database: writeDiagram(after),
    draft: draft && writeDiagram(carried(draft, database, after)),
    applied: [...applied, made.id],
  };
  await store.replace(next, changesOf(before, rows), {
    before: snapshotOf({ database, applied }, before, { why: 'apply' }),
    made,
  });
  return next;
}
