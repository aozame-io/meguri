/** What is taken away from the DB, and how it comes back. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, one } from '../../../tests/stage';
import { press, start } from './appPage';

describe('in the DB', () => {
  setupDom();
  afterEach(clear);

  test('rows can be taken away: one, or several at once', async () => {
    const { again } = await start();
    await press('DB', 'Open: Members');
    expect(all('tbody tr')).toHaveLength(3);
    // It says first who refers to it
    const ask = all('dialog').find(({ textContent }) => textContent.includes('Mika Sato'));
    expect(ask?.textContent).toContain('Expenses');
    const confirm = ask?.querySelectorAll('button');
    [...(confirm ?? [])].find(({ textContent }) => textContent === 'Delete')?.click();
    await waitFor(() => all('tbody tr').length === 2);
    one('tbody tr:first-child input[type="checkbox"]').click();
    await flush();
    one('tbody tr:last-child input[type="checkbox"]').click();
    await flush();
    expect(one('.picked [role="status"]').textContent).toBe('2 chosen');
    const both = all('dialog').find(({ textContent }) => textContent.startsWith('Delete 2 rows?'));
    [...(both?.querySelectorAll('button') ?? [])]
      .find(({ textContent }) => textContent === 'Delete')
      ?.click();
    await waitFor(() => all('.picked').length === 0);
    const { rows } = await again();
    expect(Object.values(rows).map(({ length }) => length)).toEqual([3, 0, 3, 9]);
  });

  test('a deleted table comes back from a snapshot with its rows', async () => {
    const { store } = await start();
    await press('DB');
    const names = () => all('tbody th').map(({ textContent }) => textContent);
    const [before, counts] = [names(), all('tbody tr').map(({ textContent }) => textContent)];
    const row = all('tbody tr').find(({ textContent }) => textContent.includes('Expenses'));
    [...(row?.querySelectorAll('dialog button') ?? [])]
      .find(({ textContent }) => textContent === 'Delete')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await waitFor(() => names().length === before.length - 1);
    expect(await store.readSnapshots()).toHaveLength(1);
    all('[role="tab"]').at(-1)?.click();
    await flush();
    await press('Open: Before a table was deleted');
    expect(one('.changes').textContent).toContain('The table “Expenses” is new');
    all('dialog button')
      .findLast(({ textContent }) => textContent === 'Go back to this')
      ?.click();
    // The way there can be gone back as well
    await waitFor(() => names().length === 2);
    all('[role="tab"]')[0]?.click();
    await waitFor(() => names().length === before.length);
    expect(names()).toEqual(before);
    expect(all('tbody tr').map(({ textContent }) => textContent)).toEqual(counts);
  });
});
