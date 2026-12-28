/** What the app kept with version 7: people beside the database, and parts of boards for one thing each. */
import type { OldRun } from '../src/oldRuns';
import type { Design, Organization } from '../src/store';
import { memoryStore } from './memoryStore';

const TABLES = `
CREATE TABLE members (id int PRIMARY KEY, name varchar(80) NOT NULL, section varchar(80));
CREATE TABLE categories (id int PRIMARY KEY, name varchar(80) NOT NULL UNIQUE);
CREATE TABLE expenses (
  id int PRIMARY KEY, title varchar(120) NOT NULL,
  member_id int NOT NULL REFERENCES members (id),
  category_id int NOT NULL REFERENCES categories (id),
  amount int NOT NULL
);
COMMENT ON TABLE members IS 'Members';`;
export const PEOPLE: Organization = {
  units: [
    { id: 'all', name: 'The company' },
    { id: 'sales', name: 'Sales', parent: 'all' },
  ],
  members: [
    { id: 'aya', name: 'Aya Mori', unit: 'all', title: 'Director' },
    { id: 'mika', name: 'Mika Sato', unit: 'sales', title: 'Team lead' },
    { id: 'new', name: 'Rin Abe', unit: 'sales' },
  ],
};

export async function keptBefore(more: Partial<Design> = {}, runs: readonly OldRun[] = []) {
  const [meguri, { tablesOf }, { longWay }, { drawn, flowFrom }] = await Promise.all([
    import('meguri/preact'),
    import('../src/tables'),
    import('../src/seedFlows'),
    import('../src/flow'),
  ]);
  const kept = memoryStore(runs);
  const { store } = kept;
  const database = meguri.diagramFromText(TABLES);
  const [members, categories, expenses] = tablesOf(database);
  if (members === undefined || categories === undefined || expenses === undefined)
    throw new Error('there are no tables');
  const add = (table: typeof members, values: readonly string[]) =>
    store.writeRows(
      [
        {
          table: table.id,
          values: Object.fromEntries(
            table.fields.slice(1).map(({ id }, i) => [id, values[i] ?? '']),
          ),
        },
      ],
      [],
    );
  await add(members, ['Mika Sato', 'Sales']);
  await add(members, ['Ken Ito', 'Design']);
  await add(members, ['Aya Mori', 'Development']);
  // Whoever left is still in an expense
  await add(members, ['Gone', '']);
  await add(categories, ['Travel']);
  await add(expenses, ['Train', '4', '1', '100']);
  await store.removeRow(members.id, '4');
  const boardWith = (
    parts: readonly { id: string; kind: string; text: string; data?: Record<string, string> }[],
  ): string => {
    const steps = [...new Set(parts.map(({ kind }) => kind))].map((name) => ({
      name,
      title: name,
    }));
    return meguri.writeDiagram(meguri.diagramFromForm(parts, { steps, columns: 2 }));
  };
  const design: Design = {
    version: 7,
    database: meguri.writeDiagram(database),
    organization: PEOPLE,
    boards: {
      you: {
        name: 'For you',
        form: boardWith([
          { id: 'forms', kind: 'boards', text: 'Forms' },
          { id: 'waiting', kind: 'runs', text: 'Waits', data: { whose: 'waiting' } },
          { id: 'mine', kind: 'runs', text: 'Mine', data: { whose: 'mine', flow: 'approvals' } },
        ]),
      },
      people: {
        name: 'Organization',
        form: boardWith([
          { id: 'chart', kind: 'orgChart', text: 'Chart' },
          { id: 'people', kind: 'people', text: 'Organization', data: { for: 'Director' } },
        ]),
      },
      members: {
        name: 'Add a member',
        form: boardWith([
          { id: 'name', kind: 'text', text: 'Name', data: { required: 'true' } },
          { id: 'section', kind: 'text', text: 'Section' },
          { id: 'go', kind: 'button', text: 'Add', data: { flow: 'joining' } },
        ]),
      },
      claims: {
        name: 'Claim',
        form: boardWith([
          { id: 'title', kind: 'text', text: 'Title' },
          { id: 'go', kind: 'button', text: 'Send', data: { flow: 'approvals' } },
        ]),
      },
    },
    flows: {
      approvals: {
        name: 'Approve',
        drawing: meguri.writeDiagram(drawn(longWay(expenses.id))),
      },
      joining: { name: 'Keep a member', drawing: meguri.writeDiagram(flowFrom(members.id)) },
    },
    ...more,
  };
  await store.writeDesign(design);
  return { ...kept, design, boardWith, ids: { members, categories, expenses } };
}
