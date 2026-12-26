/** Icon sets of the app in the list of shapes: read when they are needed, found by name, and put on the page. */
import { afterEach, expect, mock, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import type { IconSet, SetPart } from '../../core/src/iconSet';
import { newDiagram } from '../../core/src/model';
import { clear, open, textsOf, thingsOf, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const image = 'data:image/svg+xml;base64,PHN2Zy8+';
const PARTS: readonly SetPart[] = [
  {
    kind: 'frame',
    id: 'zone',
    name: 'Zone',
    group: 'Frames',
    color: '#1f5fbf',
    width: 300,
    height: 200,
  },
  { kind: 'icon', id: 'pay', name: 'Payments', group: 'Services', uses: 'money', image },
  { kind: 'icon', id: 'user', name: 'Person', group: 'Services', image, back: '#ffffff' },
  {
    kind: 'plan',
    id: 'all',
    name: 'Everything',
    group: 'Plans',
    uses: 'money',
    things: [
      { of: 'user', x: 0, y: 0 },
      { of: 'pay', x: 200, y: 0 },
    ],
    lines: [{ from: 'user', to: 'pay' }],
  },
];
const made = (read: IconSet['read']): IconSet => ({
  name: 'Team',
  read,
  credit: { text: 'Drawn by the team', href: 'https://example.com/icons' },
});
const LIST = 'aside[aria-label="Shapes"]';
const details = (title: string): HTMLDetailsElement => {
  const found = all(`${LIST} details`).find(
    (el) => el.querySelector('summary')?.textContent === title,
  );
  if (!(found instanceof HTMLDetailsElement)) throw new Error(`no ${title}`);
  return found;
};
const unfold = async (title: string, isOpen = true): Promise<void> => {
  const found = details(title);
  found.open = isOpen;
  found.dispatchEvent(new Event('toggle'));
  await flush();
};
const find = async (words: string): Promise<void> => {
  const field = one(`${LIST} input[type="search"]`);
  if (!(field instanceof HTMLInputElement)) throw new Error('no field');
  field.value = words;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
const press = async (name: string, init: MouseEventInit = {}): Promise<void> => {
  one(`${LIST} li button[aria-label="${name}"]`).dispatchEvent(
    new MouseEvent('click', { bubbles: true, ...init }),
  );
  await flush();
};
const names = (): (string | null)[] =>
  all(`${LIST} li button`).map((el) => el.getAttribute('aria-label'));
const openWith = (set: IconSet): Promise<Opened> =>
  open({ defaultDiagram: newDiagram(), iconSets: [set] });

test('a set is read when it is opened first, and once', async () => {
  const read = mock(async () => PARTS);
  await openWith(made(read));
  expect(read).not.toHaveBeenCalled();
  await unfold('Team');
  await waitFor(() => all(`${LIST} details details`).length === 3);
  expect(read.mock.calls).toEqual([['en']] as never);
  // The icons are only drawn with their group
  expect(names()).toEqual([]);
  await unfold('Services');
  await waitFor(() => names().length > 0);
  expect(names()).toEqual(['Payments', 'Person']);
  expect(one(`${LIST} a[href="https://example.com/icons"]`).textContent).toBe('Drawn by the team');
  await unfold('Team', false);
  await unfold('Team');
  await find('money');
  expect(read).toHaveBeenCalledTimes(1);
});

test('looking for something reads it too, and says so until it is there', async () => {
  const { promise, resolve } = Promise.withResolvers<readonly SetPart[]>();
  await openWith(made(() => promise));
  await find('money');
  const said = (): string => one(`${LIST} p[role="status"]`).textContent;
  expect(said()).toBe('Loading…');
  resolve(PARTS);
  await waitFor(() => names().length > 0);
  // The icon before the plan that has it
  expect(names()).toEqual(['Payments', 'Everything']);
  expect(said()).toBe('');
  await find('no such thing');
  expect(said()).not.toBe('');
  expect(names()).toEqual([]);
});

test('one that cannot be read says so, and is read when it is opened again', async () => {
  let isOnline = false;
  await openWith(
    made(async () => {
      if (!isOnline) throw new Error('offline');
      return PARTS;
    }),
  );
  await unfold('Team');
  await waitFor(() => all(`${LIST} [role="alert"]`).length === 1);
  expect(one(`${LIST} [role="alert"]`).textContent).toContain('“Team” could not be loaded');
  isOnline = true;
  await unfold('Team', false);
  await unfold('Team');
  await waitFor(() => all(`${LIST} details details`).length === 3);
  expect(all(`${LIST} [role="alert"]`)).toEqual([]);
});

test('a press puts an icon on the page, and a frame around it', async () => {
  const editor = await openWith(made(async () => PARTS));
  await find('payments');
  await waitFor(() => names().length > 0);
  await press('Payments');
  await find('zone');
  await press('Zone');
  expect(editor.edits()).toBe(2);
  const shapes = thingsOf(editor.now()).filter((thing) => thing.kind === 'shape');
  const [frame, icon] = shapes;
  expect(textsOf(editor.now())).toContain('Zone');
  expect(icon).toMatchObject({ shape: 'image', image, parent: frame?.id });
});

test('Alt and a press joins an icon to the chosen shape', async () => {
  const editor = await openWith(made(async () => PARTS));
  await find('p');
  await waitFor(() => names().length > 0);
  await press('Person');
  await press('Payments', { altKey: true });
  const things = thingsOf(editor.now());
  expect(things.filter(({ kind }) => kind === 'line')).toHaveLength(1);
  expect(things.filter(({ kind }) => kind === 'shape')).toHaveLength(2);
});

test('a plan comes as a whole, below what is there', async () => {
  const editor = await openWith(made(async () => PARTS));
  await find('payments');
  await waitFor(() => names().length > 0);
  await press('Payments');
  await find('everything');
  await press('Everything');
  expect(editor.edits()).toBe(2);
  const shapes = thingsOf(editor.now()).filter((thing) => thing.kind === 'shape');
  expect(shapes).toHaveLength(3);
  const [first, ...rest] = shapes;
  rest.forEach(({ box }) => {
    expect(box.y).toBeGreaterThan((first?.box.y ?? 0) + (first?.box.height ?? 0));
  });
});

test('without a set nothing is different', async () => {
  await open({ defaultDiagram: newDiagram() });
  expect(all(`${LIST} details details`)).toEqual([]);
  await find('money');
  expect(one(`${LIST} p[role="status"]`).textContent).not.toBe('Loading…');
});
