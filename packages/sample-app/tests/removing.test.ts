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
    // The rows go once the store has let go of them, and the marks before that
    await waitFor(() => !all('table').some(({ textContent }) => textContent.includes('Ito')));
    const { rows } = await again();
    expect(Object.values(rows).map(({ length }) => length)).toEqual([3, 2, 0, 3, 3, 11, 13]);
    // Each time they can all be had again
    const { snapshots } = await again();
    expect(snapshots.map(({ why, name, size }) => ({ why, name, size }))).toEqual([
      { why: 'data', name: 'Members', size: 38 },
      { why: 'data', name: 'Members', size: 37 },
    ]);
  });

  test('what is typed in one after another shares a snapshot, and only the newest stay', async () => {
    const { again } = await start();
    const { isCovered, spareOf, KEPT_OF_DATA } = await import('../src/snapshots');
    const add = async (): Promise<void> => {
      await press('DB', 'Open: Members', 'Add a row');
      const [name] = all('form input') as HTMLInputElement[];
      if (name !== undefined) name.value = 'Someone';
      await press('Save');
      await flush();
    };
    await add();
    await add();
    const { snapshots, rows } = await again();
    expect(
      Object.values(rows)
        .flat()
        .filter(({ values }) => Object.values(values).includes('Someone')),
    ).toHaveLength(2);
    expect(snapshots.map(({ size }) => size)).toEqual([38]);
    const [taken] = snapshots;
    if (taken === undefined) throw new Error('none was taken');
    const time = Date.parse(taken.at);
    expect(isCovered(snapshots, time + 4 * 60_000)).toBe(true);
    expect(isCovered(snapshots, time + 6 * 60_000)).toBe(false);
    // Another reason since then, and the data may be other data
    expect(isCovered([...snapshots, { ...taken, why: 'apply' }], time)).toBe(false);
    const many = Array.from({ length: KEPT_OF_DATA + 2 }, (_, i) => ({
      ...taken,
      id: String(i),
      at: new Date(time + i).toISOString(),
    }));
    expect(spareOf([...many, { ...taken, id: 'tables', why: 'apply', at: '2020' }])).toEqual([
      '1',
      '0',
    ]);
  });

  test('a deleted table comes back from a snapshot with its rows', async () => {
    const { store } = await start();
    await press('DB');
    const names = () => all('tbody th').map(({ textContent }) => textContent);
    const [before, counts] = [names(), all('tbody tr').map(({ textContent }) => textContent)];
    const row = all('tbody tr').find(({ textContent }) => textContent.startsWith('Expenses'));
    [...(row?.querySelectorAll('dialog button') ?? [])]
      .find(({ textContent }) => textContent === 'Delete')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await waitFor(() => names().length === before.length - 1);
    expect(await store.readSnapshots()).toHaveLength(1);
    all('[role="tab"]').at(-1)?.click();
    await flush();
    await press('Open: Before a table was deleted');
    // Its rows are read only now
    await waitFor(() => all('.changes').length > 0);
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
