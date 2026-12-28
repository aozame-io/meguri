/** The editor of a board: a part is looked at before it is added, and each one is moved, set and deleted where it stands. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, one } from '../../../tests/stage';
import { button, heading, press, start } from './appPage';

setupDom();
afterEach(clear);

const parts = (): string[] =>
  all('.piece').map(
    (piece) =>
      /^Delete: (.*)/mu.exec(
        [...piece.querySelectorAll('[aria-label]')]
          .map((el) => el.getAttribute('aria-label'))
          .join('\n'),
      )?.[1] ?? '',
  );
const key = async (on: HTMLElement, name: string): Promise<void> => {
  on.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  await flush();
};
const add = async (kind: string): Promise<void> => {
  await press('Add a part', `Choose: ${kind}`, 'Add it');
};

test('a new board and a new flow open to be edited at once', async () => {
  await start();
  await press('New', 'A board');
  expect(heading()).toBe('New board');
  await add('Short text');
  await press('Add a part', 'Choose: Button', 'Add it');
  // Without a flow it is not added yet
  const problem = 'Say which flow “Button” begins.';
  expect(one('dialog[open]').textContent).toContain(problem);
  expect(parts()).toEqual(['Short text']);
  await press('Make a flow that saves in the DB');
  await waitFor(() => !one('dialog[open]').textContent.includes(problem));
  await press('Add it');
  expect(parts()).toEqual(['Short text', 'Button']);
  await press('Done');
  expect(all('.form label').map(({ textContent }) => textContent)).toEqual(['Short text']);
  await press('Flows');
  await press('New', 'A flow');
  expect(heading()).toBe('New flow');
  expect(one('.settings').textContent).toContain('Choose the table to write in.');
});

test('the same can be made anew on each page, in the same order', async () => {
  await start();
  await ['Boards', 'DB', 'Flows'].reduce(async (last, page) => {
    await last;
    await press(page, 'New');
    const titles = all('[aria-label="New"] [role="menuitem"]').map(
      ({ textContent }) => textContent,
    );
    expect(titles).toEqual(['A board', 'A table', 'A flow']);
  }, Promise.resolve());
});

test('a press on a part shows a sample and what it is for, and adds nothing', async () => {
  await start();
  await press('New', 'A board', 'Add a part');
  expect(one('dialog[open]').textContent).toContain('Several lines, such as a reason or a note.');
  await press('Choose: Checkbox');
  expect(parts()).toEqual([]);
  all('dialog[open] button')
    .find(({ textContent }) => textContent === 'Cancel')
    ?.click();
  await flush();
  expect(parts()).toEqual([]);
  expect(all('dialog[open]')).toHaveLength(0);
});

test('a part that is deleted comes back with “Undo”', async () => {
  const { again } = await start();
  location.hash = '#/board/claims/edit';
  await Bun.sleep(0);
  await flush();
  const before = parts();
  const [first = '', ...others] = before;
  await press(`Delete: ${first}`);
  expect(parts()).toEqual(others);
  await press('Back');
  location.hash = '#/board/claims/edit';
  await Bun.sleep(0);
  await flush();
  expect(parts()).toEqual(others);
  const [second = '', ...rest] = others;
  await press(`Delete: ${second}`);
  expect(parts()).toEqual(rest);
  one('[aria-label="Undo"]').click();
  await flush();
  expect(parts()).toEqual(others);
  const { boards } = await again();
  expect(boards['claims']).toBeDefined();
});

test('its width and its name are changed where it stands, and typing is one step back', async () => {
  await start();
  await press('New', 'A board');
  await add('Short text');
  const width = (): string | null => one('.edge').getAttribute('aria-valuenow');
  expect(width()).toBe('6');
  await key(one('.edge'), 'ArrowRight');
  expect(width()).toBe('7');
  await press('Settings: Short text');
  const type = async (value: string): Promise<void> => {
    const field = one('.panel input') as HTMLInputElement;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  };
  await type('T');
  await type('Title');
  expect(parts()).toEqual(['Title']);
  one('[aria-label="Undo"]').click();
  await flush();
  expect(parts()).toEqual(['Short text']);
  one('[aria-label="Redo"]').click();
  await flush();
  expect(parts()).toEqual(['Title']);
  expect(button('Done')).toBeDefined();
});
