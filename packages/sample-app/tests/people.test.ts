/** The organization stands on a board like any other. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, one } from '../../../tests/stage';
import { heading, press, start } from './appPage';
import { memoryStore } from './memoryStore';

setupDom();
afterEach(clear);

const goTo = async (hash: string): Promise<void> => {
  location.hash = hash;
  await Bun.sleep(0);
  await flush();
};
const trees = (): number => all('[role="tree"]').length;

test('its board can be copied, changed and deleted, and the people stay', async () => {
  const { again } = await start();
  const { organization } = await again();
  // Where its page was once, its board is now
  await goTo('#/people');
  expect(heading()).toBe('Organization');
  expect(trees()).toBe(1);
  // The chart says who is where
  expect(all('.shown').map(({ textContent }) => textContent)[0]).toMatch(
    /The company.*Aya Mori.*Sales.*Mika Sato.*Design.*Ken Ito/u,
  );
  await press('Boards');
  const row = all('tbody tr').find(({ textContent }) => textContent.includes('Organization'));
  const inRow = (text: string): HTMLElement | undefined =>
    [...(row?.querySelectorAll('button') ?? [])].find(({ textContent }) => textContent === text);
  inRow('Make a copy')?.click();
  await flush();
  await press('Done');
  expect(trees()).toBe(1);
  await press('Boards');
  const names = () => all('tbody th').map(({ textContent }) => textContent);
  expect(names()).toContain('Organization 2');
  all('tbody tr')
    .find(
      ({ textContent }) =>
        textContent.startsWith('Organization') && !textContent.includes('Organization 2'),
    )
    ?.querySelectorAll<HTMLElement>('dialog button')
    .forEach((button) => {
      if (button.textContent === 'Delete') button.click();
    });
  await waitFor(() => !names().includes('Organization'));
  const after = await again();
  expect(after.organization).toEqual(organization);
  expect(Object.values(after.boards).map(({ name }) => name)).toContain('Organization 2');
  // The old link leads to the list then
  await goTo('#/people');
  expect(heading()).toBe('Boards');
});

test('what somebody kept before gets that board, with their people', async () => {
  const kept = memoryStore();
  const { again } = await start(kept);
  const { store } = kept;
  const design = await store.readDesign();
  if (design === undefined) throw new Error('nothing was kept');
  const { people: _people, ...boards } = design.boards;
  const organization = { units: [], members: [{ id: 'x', name: 'Xaver' }] };
  await store.writeDesign({ ...design, version: 5, boards, organization });
  const read = await again();
  expect(read.boards['people']?.name).toBe('Organization');
  expect(read.organization).toEqual(organization);
  // It comes once: whoever deletes it does not get it again
  const now = await store.readDesign();
  await store.writeDesign({ ...design, version: now?.version ?? 0, boards });
  const { boards: left } = await again();
  expect(left['people']).toBeUndefined();
});

test('its board from before gets the chart, once', async () => {
  const kept = memoryStore();
  await start(kept);
  const { store } = kept;
  const [design, { formOf, readDiagram, writeDiagram, diagramFromForm }, { PARTS }] =
    await Promise.all([store.readDesign(), import('meguri/preact'), import('../src/form')]);
  const people = design?.boards['people'];
  if (design === undefined || people === undefined) throw new Error('nothing was kept');
  const kinds = async (form = ''): Promise<string[]> =>
    formOf(await readDiagram(form)).fields.map(({ kind }) => kind);
  expect(await kinds(people.form)).toEqual(['orgChart', 'people']);
  const { fields } = formOf(await readDiagram(people.form));
  const form = writeDiagram(diagramFromForm(fields.slice(1), { steps: PARTS, columns: 2 }));
  const before = { ...design, boards: { ...design.boards, people: { ...people, form } } };
  const { upgraded } = await import('../src/upgrade');
  const next = await upgraded({ ...before, version: 6 });
  expect(await kinds(next.boards['people']?.form)).toEqual(['orgChart', 'people']);
  // Whoever takes it away again does not get it back
  expect(await upgraded({ ...before, version: next.version ?? 0 })).toEqual({
    ...before,
    version: next.version ?? 0,
  });
});

test('the menu at the side stays as wide as somebody made it', async () => {
  await start();
  const edge = one('[role="separator"]');
  const width = Number(edge.getAttribute('aria-valuenow'));
  edge.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  await flush();
  const now = edge.getAttribute('aria-valuenow') ?? '';
  expect(Number(now)).toBeGreaterThan(width);
  expect(localStorage.getItem('meguri-sample-settings')).toContain(`"side":${now}`);
});
