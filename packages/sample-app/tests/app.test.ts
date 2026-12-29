/** The app with a store of the test. */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { button, heading, press, start } from './appPage';
import { memoryStore } from './memoryStore';

describe('with any store', () => {
  setupDom();
  afterEach(clear);
  const choice = (text: string): HTMLElement => {
    const label = all('.account label').find(({ textContent }) => textContent === text);
    const field = label?.querySelector('input') ?? all(`.account [title="${text}"]`)[0];
    if (field === undefined) throw new Error(`no choice ${text}`);
    return field;
  };
  /** Another one of the organization uses the app. */
  const use = async (text: string): Promise<void> => {
    choice(text).click();
    await flush();
  };
  const status = (): string => one('.form [role="status"]').textContent;
  const buttons = (): string[] =>
    all('.form button')
      // The list that it was opened from stays where it is, out of sight
      .filter((found) => found.closest('[hidden]') === null)
      .map(({ textContent }) => textContent);

  test('what waits is approved or sent back on a board, by whom it is assigned to', async () => {
    const { again } = await start();
    // Its buttons only change what is there, so it begins with that
    await press('Open: Approve: Expenses');
    await press('Open: Train to Osaka');
    expect(buttons()).toEqual(['Approve', 'Send back']);
    button('Approve').click();
    await waitFor(() => status() === 'Changed.');
    expect(buttons()).toEqual([]);
    expect(one('.form').textContent).toContain('StateApproved');
    await press('Back', 'Open: Book on type');
    // It is assigned to somebody else than who uses the app now
    expect(buttons()).toEqual([]);
    await use('Mika Sato (Team lead)');
    const comment = one('.form textarea') as HTMLTextAreaElement;
    comment.value = 'For whom?';
    button('Send back').click();
    await waitFor(() => status() === 'Changed.');
    const { rows } = await again();
    const own = Object.values(rows).flatMap((kept) =>
      kept.filter(({ values }) => Object.values(values).includes('Book on type')),
    );
    expect(own.map(({ by }) => by)).toEqual(['Mika Sato']);
    // Sent back, and nobody else has it now
    expect(Object.values(own[0]?.values ?? {}).slice(-2)).toEqual(['2', '']);
    // Each of the two presses is noted down, and nothing else is added
    expect(Object.values(rows).map(({ length }) => length)).toEqual([3, 2, 3, 3, 3, 11, 15]);
    const records = Object.values(rows).at(-1)?.slice(-2) ?? [];
    expect(records.map(({ values }) => Object.values(values).slice(0, 4))).toEqual([
      ['9', '1', '3', ''],
      ['10', '2', '2', 'For whom?'],
    ]);
  });

  const fill = (texts: readonly string[]): void =>
    all('.form input').forEach((field, i) => {
      if (field instanceof HTMLInputElement) field.value = texts[i] ?? '';
    });
  const titles = (): string[] => all('tbody th a').map(({ textContent }) => textContent);

  test('a board is just there, and its button keeps what is on it', async () => {
    const { again } = await start();
    await press('Open: Claim an expense');
    expect(all('.page button').map(({ textContent }) => textContent)).toEqual([
      'Claim it',
      'Claim it urgently',
    ]);
    await press('Claim it');
    expect(one('.form [role="status"]').textContent).toBe('Some fields are not right yet.');
    fill(['Desk', '20']);
    (all('.form select') as HTMLSelectElement[]).forEach((field) => {
      field.selectedIndex = 1;
    });
    (one('.form input[type="date"]') as HTMLInputElement).value = '2026-12-01';
    button('Claim it').click();
    await waitFor(() => status() === 'Saved in Expenses.');
    const { rows } = await again();
    const values = Object.values(rows).at(-2)?.at(-1)?.values ?? {};
    // What nobody was asked for comes from the flow
    expect(Object.values(values).slice(-2)).toEqual(['1', '2']);
  });

  test('each part makes the others, and a flow goes without a board', async () => {
    await start();
    await press('DB');
    await press('New', 'A table');
    expect(heading()).toBe('New table');
    await press('Add a field');
    expect(all('.columns > li').map((row) => row.getAttribute('aria-label'))).toEqual([
      'No.',
      'Name',
      'New field',
    ]);
    // The DB has it after a press only
    expect(one('.page').textContent).toContain('the DB does not have yet');
    await press('Look at the changes');
    expect(one('.changes').textContent).toContain('NewNew table: New field is new (Short text).');
    // It is tried on a copy first
    await waitFor(() => !button('Apply').hasAttribute('disabled'));
    await press('Apply');
    await waitFor(() => heading() === 'DB');
    expect(heading()).toBe('DB');
    expect(all('tbody th').map(({ textContent }) => textContent)[0]).toBe(
      '0003 New table: New field is new (Short text)',
    );
    await press('Tables');
    await press('Open: New table');
    expect(one('.page').textContent).not.toContain('the DB does not have yet');
    await press('Make a board for it');
    // It is there to be edited, with a button that begins a flow of its own
    await press('Done');
    fill(['First', 'More']);
    button('Go').click();
    await waitFor(() => one('.form [role="status"]').textContent === 'Saved in New table.');
    await press('Flows');
    expect(titles()).toEqual(['Expenses: from asking to approval', 'New table']);
    await press('Open: New table');
    await press('Begin it here');
    fill(['Second', '']);
    button('Go').click();
    await waitFor(() => all('.maker').length > 0);
    await press('DB');
    const made = all('tbody tr').find(({ textContent }) => textContent.startsWith('New table'));
    expect(made?.textContent).toContain('2');
    // Only what no other table refers to can go
    const held = all('tbody tr').map((row) => {
      const item = [...row.querySelectorAll('button')].find((el) => el.textContent === 'Delete');
      return item?.hasAttribute('disabled') === true || item?.ariaDisabled === 'true';
    });
    expect(held.slice(0, 8)).toEqual([true, true, true, true, true, true, false, false]);
  });

  test('a table gets a dashboard in one press', async () => {
    await start();
    await press('DB');
    await press('Open: Members');
    await press('Make a dashboard of it');
    await press('Done');
    expect(heading()).toBe('Dashboard: Members');
    const [first] = all('.shown');
    expect(first?.textContent).toContain('How many3');
    expect(all('.shown tbody tr')).toHaveLength(3);
  });

  test('a row of the database opens on a board, and the way back leads to the same place', async () => {
    await start();
    await press('Open: Expenses at a glance');
    await press('Open: Bus to a client');
    expect(heading()).toBe('Bus to a client');
    const said = all('dl').map(({ textContent }) => textContent);
    expect(said).toContain('What was it forBus to a client');
    expect(said).toContain('Requested byMika Sato');
    // A row can be changed by hand as well
    await press('Edit');
    const field = one('.page form input') as HTMLInputElement;
    field.value = 'Bus and train';
    await press('Save');
    await waitFor(() => heading() === 'Bus and train');
    await press('Back');
    expect(heading()).toBe('Expenses at a glance');
  });

  test('a board goes by who uses the app: what they have to do, what is theirs, and what is only for some', async () => {
    await start();
    await press('Open: For you');
    const parts = (): string[] =>
      all('.shown').map((part) =>
        [part.querySelector('h2'), ...part.querySelectorAll(':is(tbody, .cards) a')]
          .map((el) => el?.textContent)
          .join(' | '),
      );
    const forms = 'Forms | Claim an expense';
    expect(parts()).toEqual([
      'Assigned to you | Train to Osaka',
      'Sent back to you | Monitor',
      'Your expenses | Monitor | Book on tests | Train to Sendai | Keyboard',
      forms,
      'Expenses of all, for the director',
    ]);
    await use('Mika Sato (Team lead)');
    expect(parts()).toEqual([
      'Assigned to you | Book on type',
      'Sent back to you',
      'Your expenses | Train to Osaka | Bus to a client | Train to Nagoya',
      forms,
    ]);
    // It is approved from there, and the way back leads to the board
    await press('Open: Book on type');
    button('Approve').click();
    await waitFor(() => status() === 'Changed.');
    await press('Back');
    expect(heading()).toBe('For you');
    expect(parts()[0]).toBe('Assigned to you');
    await press('Open: Claim an expense');
    expect(heading()).toBe('Claim an expense');
  });

  test('the colors that were chosen are there the next time', async () => {
    await start();
    await use('Dark');
    await use('Teal');
    const colors = () => [
      document.documentElement.dataset['theme'],
      document.documentElement.style.getPropertyValue('--najimu-accent'),
    ];
    await waitFor(() => colors()[1]?.includes('#0f766e') === true);
    const chosen = colors();
    expect(chosen[1]).toContain('#0f766e');
    clear();
    const { App } = await import('../src/app');
    const { store } = memoryStore();
    const { load } = await import('../src/loading');
    draw(App, { store, loaded: await load(store) });
    await flush();
    expect(colors()).toEqual(chosen);
  });

  test('says so when the store fails, and shows what it still has', async () => {
    const kept = memoryStore();
    await start(kept);
    const { state } = kept;
    await press('Open: Approve: Expenses');
    const hasFailed = (): boolean => one('main').textContent.includes('could not be kept');
    const told = spyOn(console, 'error').mockImplementation(() => undefined);
    state.isBroken = true;
    await press('Open: Train to Osaka');
    button('Approve').click();
    await waitFor(() => hasFailed());
    await flush();
    expect(one('.form').textContent).toContain('StateWaits for approval');
    state.isBroken = false;
    button('Approve').click();
    await waitFor(() => !hasFailed());
    await waitFor(() => one('.form').textContent.includes('StateApproved'));
    told.mockRestore();
  });
});
