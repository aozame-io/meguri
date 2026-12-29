/** A board can have several buttons, each for a flow of its own. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, clear, one } from '../../../tests/stage';
import { button, press, start } from './appPage';
import { memoryStore } from './memoryStore';

setupDom();
afterEach(clear);

/** What a store begins with, with that on one of its boards. */
async function startWith(id: string, change: (fields: readonly Part[]) => readonly Part[]) {
  const [{ diagramFromForm, formOf, readDiagram, writeDiagram }, { PARTS }] = await Promise.all([
    import('meguri/preact'),
    import('../src/form'),
  ]);
  const kept = memoryStore();
  await start(kept);
  const design = await kept.store.readDesign();
  const board = design?.boards[id];
  if (design === undefined || board === undefined) throw new Error('nothing was kept');
  const { fields } = formOf(await readDiagram(board.form));
  // Boards from before have two columns
  const form = writeDiagram(
    diagramFromForm(
      change(fields).map(({ id: part, kind, text = '', data = {}, span = 6 }) => ({
        id: part,
        kind,
        text,
        data,
        span: span / 6,
      })),
      { steps: PARTS, columns: 2 },
    ),
  );
  const boards = { ...design.boards, [id]: { ...board, form } };
  return { kept, design: { ...design, boards } };
}
type Part = {
  id: string;
  kind: string;
  text?: string;
  data?: Record<string, string>;
  span?: number;
};
const other = { id: 'other', kind: 'button', text: 'Only keep it', data: { flow: 'joining' } };
const texts = (): string[] =>
  all('.form button')
    // The list that a row was opened from stays where it is, out of sight
    .filter((found) => found.closest('[hidden]') === null)
    .map(({ textContent }) => textContent);

test('each begins its own flow', async () => {
  const { kept, design } = await startWith('claims', (fields) => [...fields, other]);
  const [{ flowFrom }, { writeDiagram }] = await Promise.all([
    import('../src/flow'),
    import('meguri/preact'),
  ]);
  const drawing = writeDiagram(flowFrom(design.people?.members.table ?? ''));
  const joining = { name: 'Keep a member', drawing };
  await kept.store.writeDesign({ ...design, flows: { ...design.flows, joining } });
  clear();
  const { again } = await start(kept);
  await press('Open: Claim an expense');
  expect(texts()).toEqual(['Claim it', 'Claim it urgently', 'Only keep it']);
  const { rows } = await again();
  button('Only keep it').click();
  await flush();
  // That flow asks for other fields than the first one
  expect(one('.form [role="status"]').textContent).toContain('Keep a member');
  const after = await again();
  expect(after.rows).toEqual(rows);
});

test('what a button writes, and when it is there, is chosen without any code', async () => {
  await start();
  const pick = async (label: string, option: string): Promise<void> => {
    const found = all('label').find(({ textContent }) => textContent === label);
    const id = found?.getAttribute('for') ?? '';
    const select = document.querySelector(`#${CSS.escape(id)}`);
    if (!(select instanceof HTMLSelectElement)) throw new Error(`no choice ${label}`);
    const value = [...select.options].find(({ textContent }) => textContent === option)?.value;
    if (value === undefined) throw new Error(`no option ${option}`);
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
  };
  await press('Open: Approve: Expenses', 'Edit', 'Settings: Send back');
  expect(one('.panel').textContent).toContain('Shown only when this field …');
  await pick('Shown only when this field …', 'Always shown');
  await press('Done', 'Open: Book on type');
  expect(texts()).toEqual(['Send back']);
});

test('the first board for expenses gets its other button, unless somebody changed it', async () => {
  // Then a button had only a flow
  const alone = (fields: readonly Part[]) =>
    fields.map((part) =>
      part.kind === 'button' ? { ...part, data: { flow: 'approvals' } } : part,
    );
  const { kept, design } = await startWith('claims', (fields) => alone(fields.slice(0, -1)));
  const [{ load }, { readDiagram, formOf, writeDiagram }, { longWay }, { drawn }, { tablesOf }] =
    await Promise.all([
      import('../src/loading'),
      import('meguri/preact'),
      import('../src/seedFlows'),
      import('../src/flow'),
      import('../src/tables'),
    ]);
  const table = tablesOf(await readDiagram(design.database)).find(
    ({ title }) => title === 'Expenses',
  );
  const drawing = writeDiagram(drawn(longWay(table?.id ?? '')));
  const flows = { approvals: { name: 'Approve', drawing } };
  const buttonsAfter = async (old: typeof design): Promise<string[]> => {
    await kept.store.writeDesign({ ...old, flows, version: 5 });
    await load(kept.store);
    const now = await kept.store.readDesign();
    const { fields } = formOf(await readDiagram(now?.boards['claims']?.form ?? ''));
    return fields
      .filter(({ kind }) => kind === 'button')
      .map(({ data }) => `${data['flow'] ?? ''} ${data['answer'] ?? ''}`.trim());
  };
  expect(await buttonsAfter(design)).toEqual(['approvals Claim it', 'approvals Claim it urgently']);
  const changed = await startWith('claims', (fields) => alone(fields.slice(1, -1)));
  expect(await buttonsAfter(changed.design)).toEqual(['approvals']);
});
