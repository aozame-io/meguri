/** What a newer app does to what an older one has kept, so that nobody loses it. */
import { formOf, readDiagram, workflowOf, writeDiagram, type FormField } from 'meguri/preact';

import { BY, FLOW, SEEN, SENT, WHO } from './appTables';
import { carried } from './draft';
import { boardOf, COLUMNS, partsOf, TREE } from './form';
import { migrationOf } from './migrations';
import { PEOPLE_BOARD } from './route';
import {
  boardForYou,
  boardOfPeople,
  chartOf,
  FORMS,
  listsOf,
  PEOPLE_NAME,
  withUrgent,
  type Part,
} from './seedBoards';
import { flowOfUrgent, shortFlow, URGENT_NAME } from './seedFlows';
import { changesOf, snapshotOf } from './snapshots';
import type { Design, People, Store } from './store';
import { ME, tablesOf } from './tables';
import { withPeople, withTables } from './upgradePeople';
import { say } from './words';

/** Goes up with each change after which the kept form is another one. Then a step below brings what was kept there. */
export const VERSION = 8;

/** Until version 7 there were parts for one thing each. All of them are tables and charts of tables now. */
function partsFrom(part: FormField, people: People): readonly Part[] {
  const { id, kind, text, data, span } = part;
  const { for: whom, flow = '', whose = '', which } = data;
  const seen = { id, text, span };
  const own = whom === undefined ? {} : { for: whom };
  if (kind === 'orgChart')
    return [
      {
        ...seen,
        kind: TREE,
        data: {
          ...chartOf(people).data,
          ...own,
        },
      },
    ];
  if (kind === 'people')
    return listsOf(people, id).map((one): Part => {
      const { data: shown } = one;
      return { id: one.id, kind: one.kind, text: one.text ?? '', span, data: { ...shown, ...own } };
    });
  if (kind === 'boards') {
    const { where, is, ...all } = FORMS.data ?? {};
    const picked = which === 'all' ? {} : { where: where ?? '', is: is ?? '' };
    return [{ ...seen, kind: 'rows', data: { ...all, ...picked, ...own } }];
  }
  if (kind !== 'runs') return [part];
  const picks = [
    ...(whose === '' ? [] : [[whose === 'mine' ? BY : WHO, ME] as const]),
    ...(flow === '' ? [] : [[FLOW, flow] as const]),
  ];
  const [first, second] = picks;
  const hides = whose === 'mine' ? `${SEEN[SENT]} ${BY}` : SEEN[SENT];
  return [
    {
      ...seen,
      kind: 'rows',
      data: {
        table: SENT,
        hides,
        ...(first && { where: first[0], is: first[1] }),
        ...(second && { also: second[0], alsoIs: second[1] }),
        ...own,
      },
    },
  ];
}
async function withTablesOnly(form: string, people: People): Promise<string> {
  const { columns, fields } = formOf(await readDiagram(form));
  const parts = fields.map((part) => partsFrom(part, people));
  const isSame = parts.every((own, i) => own.length === 1 && own[0] === fields[i]);
  return isSame ? form : writeDiagram(boardOf(parts.flat(), columns));
}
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
async function withParts(design: Design, people: People): Promise<Design> {
  const { you } = design.boards;
  return {
    ...design,
    boards: {
      ...design.boards,
      ...(you && { you: { ...you, form: await withFirst(you.form, FORMS) } }),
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
      JSON.stringify(workflowOf(shortFlow(people.members.table)).steps);
  return isFirst && !used.has('joining') ? { ...design, boards, flows } : { ...design, boards };
}

/** Brings it to the form of now, all of it or nothing. The database of before stays as a snapshot. */
export async function upgrade(store: Store, kept: Design): Promise<Design> {
  const { version = 4, applied: known = [] } = kept;
  if (version >= VERSION) return kept;
  const database = await readDiagram(kept.database);
  const { database: after, people } = withTables(database);
  const [all, runs, before] = await Promise.all([
    store.readMigrations(),
    store.readRuns(),
    Promise.all(
      tablesOf(database).map(async ({ id }) => [id, await store.rowsOf(id)] as const),
    ).then((entries) => Object.fromEntries(entries)),
  ]);
  const rows = withPeople(people, before, { organization: kept.organization, database });
  const name = say('The organization is in the DB', '組織を DB のテーブルにした');
  const made = migrationOf({ before: database, after }, { name }, { rows: before, all });
  const draft = kept.draft === undefined ? undefined : await readDiagram(kept.draft);
  const { organization: _organization, ...design } = kept;
  const boards = await Promise.all(
    Object.entries(kept.boards).map(async ([id, board]) => {
      const form = await withTablesOnly(board.form, people);
      return [id, { ...board, form }] as const;
    }),
  );
  const eighth: Design = {
    ...design,
    version: VERSION,
    people,
    database: writeDiagram(after),
    draft: draft && writeDiagram(carried(draft, database, after)),
    applied: [...known, made.id],
    boards: Object.fromEntries(boards),
  };
  const fifth = version < 5 ? await withPageForYou(eighth) : eighth;
  const sixth = version < 6 ? await withTwoButtons(await withParts(fifth, people)) : fifth;
  const seventh = version < 7 ? await withOrgChart(sixth, people) : sixth;
  const next = await withoutJoining(seventh, people, new Set(runs.map(({ flow }) => flow)));
  await store.replace(next, changesOf(before, rows), {
    before: snapshotOf({ database, applied: known }, before, { why: 'apply' }),
    made,
  });
  return next;
}
