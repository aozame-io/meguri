/** The organization stands on a board like any other. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear } from '../../../tests/stage';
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
