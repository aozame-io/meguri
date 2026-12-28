/** A board can have several buttons, each for a flow of its own. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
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
const texts = (): string[] => all('.form button').map(({ textContent }) => textContent);

test('each begins its own flow, and what was sent back goes on in the one it is in', async () => {
  const { kept, design } = await startWith('claims', (fields) => [...fields, other]);
  const [{ shortFlow }, { writeDiagram }] = await Promise.all([
    import('../src/seedFlows'),
    import('meguri/preact'),
  ]);
  const drawing = writeDiagram(shortFlow(design.people?.members.table ?? ''));
  const joining = { name: 'Keep a member', drawing };
  await kept.store.writeDesign({ ...design, flows: { ...design.flows, joining } });
  clear();
  const { again } = await start(kept);
  // The board is one that can be sent, and stands there once
  await press('Open: For you');
  const [forms] = all('.shown');
  expect([...(forms?.querySelectorAll('a') ?? [])].map(({ textContent }) => textContent)).toEqual([
    'Claim an expense',
  ]);
  await press('Open: Claim an expense');
  expect(texts()).toEqual(['Claim it', 'Claim it urgently', 'Only keep it']);
  const { runs } = await again();
  button('Only keep it').click();
  await flush();
  // That flow asks for other fields than the first one
  expect(one('.form [role="status"]').textContent).toContain('Keep a member');
  const after = await again();
  expect(after.runs).toHaveLength(runs.length);
  const returned = runs.find(({ isReturned }) => isReturned);
  location.hash = `#/flow/approvals/run/${returned?.id ?? ''}`;
  await waitFor(() => all('button').some(({ textContent }) => textContent === 'Change'));
  await press('Change');
  expect(texts()).toEqual(['Claim it']);
});

test('the page for each one begins with the forms, also where it was there before', async () => {
  const { kept, design } = await startWith('you', (fields) => fields.slice(1));
  await kept.store.writeDesign({ ...design, version: 5 });
  clear();
  await start(kept);
  await press('Open: For you');
  expect(
    all('.shown h2')
      .map(({ textContent }) => textContent)
      .slice(0, 2),
  ).toEqual(['Forms', 'Waits for you']);
});

test('the first board for expenses gets its other button, unless somebody changed it', async () => {
  const { kept, design } = await startWith('claims', (fields) => fields.slice(0, -1));
  const { urgent: _urgent, ...flows } = design.flows;
  const [{ load }, { readDiagram, formOf }] = await Promise.all([
    import('../src/loading'),
    import('meguri/preact'),
  ]);
  const buttonsAfter = async (old: typeof design): Promise<string[]> => {
    await kept.store.writeDesign({ ...old, flows, version: 5 });
    await load(kept.store);
    const now = await kept.store.readDesign();
    const { fields } = formOf(await readDiagram(now?.boards['claims']?.form ?? ''));
    return fields.filter(({ kind }) => kind === 'button').map(({ data }) => data['flow'] ?? '');
  };
  expect(await buttonsAfter(design)).toEqual(['approvals', 'urgent']);
  const changed = await startWith('claims', (fields) => fields.slice(1, -1));
  expect(await buttonsAfter(changed.design)).toEqual(['approvals']);
});
