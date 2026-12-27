/** The app with a store of the test. */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, named, one } from '../../../tests/stage';
import { memoryStore } from './memoryStore';

describe('with any store', () => {
  setupDom();
  afterEach(clear);
  const start = async () => {
    const [{ App }, { load }] = await Promise.all([import('../src/app'), import('../src/useKept')]);
    // The one before may have ended on another page
    location.hash = '';
    localStorage.clear();
    await Bun.sleep(0);
    const { store, state } = memoryStore();
    draw(App, { store, loaded: await load(store) });
    await flush();
    return { store, state, again: () => load(store) };
  };
  /** A button or a link, also one in a menu. */
  const buttonWith = (text: string): HTMLElement | undefined =>
    all('button, a').find(({ textContent }) => textContent === text);
  const button = (text: string): HTMLElement => {
    const found = buttonWith(text);
    if (found === undefined) throw new Error(`no button ${text}`);
    return found;
  };
  const press = async (...texts: string[]): Promise<void> => {
    const [text, ...others] = texts;
    if (text === undefined) return;
    const isNamed = text.includes(': ') || text === 'Back';
    // The page before may still be drawn
    await waitFor(
      () => (isNamed ? all(`[aria-label="${text}"]`)[0] : buttonWith(text)) !== undefined,
    );
    (isNamed ? named(text) : button(text)).click();
    await flush();
    await press(...others);
  };
  const heading = (): string => one('.page > .head h1').textContent;
  const follow = (): Promise<void> => press('Flows', 'Open: Approve an expense');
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
  const lanes = (): string[] =>
    all('.lane').map(
      (lane) => `${lane.getAttribute('aria-label')}: ${lane.querySelectorAll('h3').length}`,
    );

  test('a card goes on when it is approved, and comes back when it is sent back', async () => {
    const { again } = await start();
    await follow();
    const first = ['Sent back: 1', 'Waits for Team lead: 1', 'Waits for Director: 1', 'Done: 1'];
    expect(lanes()).toEqual(first);
    await press('Open: Train to Osaka');
    button('Approve as Director').click();
    await waitFor(() => one('[role="status"]').textContent === 'Done');
    await press('Back');
    expect(lanes().slice(2)).toEqual(['Waits for Director: 0', 'Done: 2']);
    await press('Open: Book on type');
    // It waits for somebody else than who uses the app now
    expect(all('button').map(({ textContent }) => textContent)).not.toContain('Send back');
    expect(one('.page').textContent).toContain('It can be approved by: Mika Sato.');
    await use('Mika Sato (Team lead)');
    button('Send back').click();
    await waitFor(() => one('[role="status"]').textContent === 'Sent back');
    const { rows, runs } = await again();
    expect(runs.filter(({ isReturned }) => isReturned)).toHaveLength(2);
    // It says who did it
    expect(runs.find(({ id }) => id === 'claim-0')).toMatchObject({
      by: 'Mika Sato',
      approvedBy: ['Aya Mori'],
    });
    // The one that is through is kept in the database, beside the one that was there
    expect(Object.values(rows).map(({ length }) => length)).toEqual([3, 3, 10]);
  });

  const fill = (texts: readonly string[]): void =>
    all('.form input').forEach((field, i) => {
      if (field instanceof HTMLInputElement) field.value = texts[i] ?? '';
    });
  const titles = (): string[] => all('tbody th a').map(({ textContent }) => textContent);

  test('a board is just there, and its button keeps what is on it', async () => {
    const { again } = await start();
    await press('Open: Add a member');
    expect(all('.page button').map(({ textContent }) => textContent)).toEqual(['Edit', 'Add']);
    await press('Add');
    expect(one('.form [role="status"]').textContent).toBe('Some fields are not right yet.');
    fill(['Rin Abe', 'Sales']);
    button('Add').click();
    await waitFor(() => one('.form [role="status"]').textContent === 'Saved in Members.');
    const { rows } = await again();
    expect(Object.values(rows).map(({ length }) => length)).toEqual([4, 3, 9]);
  });

  test('each part makes the others, and a flow goes without a board', async () => {
    await start();
    await press('DB');
    await press('New');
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
    expect(one('.changes').textContent).toBe('NewNew table: New field is new (Text).');
    await press('Apply');
    expect(one('.page').textContent).not.toContain('the DB does not have yet');
    await press('Make a board for it');
    // It is there to be edited, with a button that begins a flow of its own
    await press('Done');
    fill(['First', 'More']);
    button('Go').click();
    await waitFor(() => one('.form [role="status"]').textContent === 'Saved in New table.');
    await press('Flows');
    expect(titles()).toEqual(['Approve an expense', 'Keep a member', 'New table']);
    await press('Open: New table');
    await press('Begin it here');
    fill(['Second', '']);
    button('Go').click();
    await waitFor(() => all('.lane').length > 0);
    expect(lanes()).toEqual(['Done: 2']);
    await press('DB');
    expect(all('tbody tr').at(-1)?.textContent).toContain('2');
    // Only what no other table refers to can go
    const held = all('tbody tr').map((row) => {
      const item = [...row.querySelectorAll('button')].find((el) => el.textContent === 'Delete');
      return item?.hasAttribute('disabled') === true || item?.ariaDisabled === 'true';
    });
    expect(held).toEqual([true, true, false, false]);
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
    expect(said).toContain('WhoMika Sato');
    await press('Back');
    expect(heading()).toBe('Expenses at a glance');
  });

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
    expect(Object.values(rows).map(({ length }) => length)).toEqual([0, 3, 9]);
  });

  test('a board goes by who uses the app: what waits for them, what they sent, and what is only for some', async () => {
    await start();
    await press('Open: For you');
    const parts = (): string[] =>
      all('.shown').map((part) =>
        [part.querySelector('h2'), ...part.querySelectorAll('tbody a')]
          .map((el) => el?.textContent)
          .join(' | '),
      );
    expect(parts()).toEqual([
      'Waits for you | Train to Osaka',
      'Sent by you | Monitor',
      'Your expenses | Book on tests | Train to Sendai | Keyboard',
      'Expenses of all, for the director',
    ]);
    await use('Mika Sato (Team lead)');
    expect(parts()).toEqual([
      'Waits for you | Book on type',
      'Sent by you | Bus to a client | Train to Osaka',
      'Your expenses | Bus to a client | Bus to a client | Train to Nagoya',
    ]);
    // It is approved from there, and the way back leads to the board
    await press('Open: Book on type');
    button('Approve as Team lead').click();
    await waitFor(() => one('[role="status"]').textContent === 'Done');
    await press('Back');
    expect(heading()).toBe('For you');
    expect(parts()[0]).toBe('Waits for you');
  });

  test('somebody comes into the organization, and the flows go on without it', async () => {
    await start();
    await press('Organization');
    await press('Add a person');
    expect(heading()).toBe('New person');
    await press('Back');
    expect(one('main').textContent).toContain('New person');
    await press('Flows');
    await press('Open: Approve an expense');
    expect(one('main').textContent).not.toContain('New person');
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
    const { load } = await import('../src/useKept');
    draw(App, { store, loaded: await load(store) });
    await flush();
    expect(colors()).toEqual(chosen);
  });

  test('a new board and a new flow open to be edited at once', async () => {
    await start();
    await press('New');
    expect(heading()).toBe('New board');
    expect(all('.list button').map(({ textContent }) => textContent)).toContain('Button');
    button('Text').click();
    await press('Button');
    const problem = 'Say which flow “Button” begins.';
    expect(one('.settings').textContent).toContain(problem);
    button('Make a flow that saves in the DB').click();
    await waitFor(() => !one('.settings').textContent.includes(problem));
    await press('Done');
    expect(all('.form label').map(({ textContent }) => textContent)).toEqual(['Text']);
    await press('Flows');
    await press('New');
    expect(heading()).toBe('New flow');
    expect(one('.settings').textContent).toContain('Choose the table to save in.');
  });

  test('says so when the store fails, and shows what it still has', async () => {
    const { state } = await start();
    await follow();
    const hasFailed = (): boolean => one('main').textContent.includes('could not be kept');
    const told = spyOn(console, 'error').mockImplementation(() => undefined);
    state.isBroken = true;
    await press('Open: Train to Osaka');
    button('Approve as Director').click();
    await waitFor(() => hasFailed());
    await flush();
    expect(one('[role="status"]').textContent).toBe('Waits for Director');
    state.isBroken = false;
    button('Approve as Director').click();
    await waitFor(() => !hasFailed());
    expect(one('[role="status"]').textContent).toBe('Done');
    told.mockRestore();
  });
});
