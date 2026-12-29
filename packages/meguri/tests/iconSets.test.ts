/** Icon sets of the app in the list of shapes: read when they are needed, found by name, and put on the page. */
import { afterEach, expect, mock, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { IconSet, SetPart } from '../../core/src/iconSet';
import { forgetLogos } from '../../core/src/logos';
import { newDiagram } from '../../core/src/model';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { clear, drag, open, thing, textsOf, thingsOf, type Opened } from './editorStage';

setupDom();
afterEach(() => {
  forgetLogos();
  clear();
});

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

test('its icons stand above our shapes that are only used for the same', async () => {
  const lambda: SetPart = { kind: 'icon', id: 'fn', name: 'Lambda', group: 'Services', image };
  await openWith(made(async () => [...PARTS, lambda]));
  /** What is seen of these names, from above, and whether it is of the set. */
  const seen = (...wanted: readonly string[]): string[] =>
    all(wanted.map((name) => `${LIST} button[aria-label="${name}"]`).join(', '))
      .filter((el) => el.closest('[hidden]') === null)
      .map(
        (el) =>
          `${el.closest('section[aria-label="Team"]') ? 'Team: ' : ''}${el.getAttribute('aria-label')}`,
      );
  await find('lambda');
  await waitFor(() => seen('Lambda', 'Function').length === 2);
  expect(seen('Lambda', 'Function')).toEqual(['Team: Lambda', 'Function']);
  // Ours that are called so come before
  await find('person');
  expect(seen('Person')).toEqual(['Person', 'Team: Person']);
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
  const shapes = thingsOf(editor.now()).filter((one_) => one_.kind === 'shape');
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
  const shapes = thingsOf(editor.now()).filter((one_) => one_.kind === 'shape');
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

const inFile = (name: string): string =>
  fileOf(
    cells(
      vertex(
        'a',
        'Pay',
        `shape=mxgraph.team.${name};fillColor=#1f5fbf;strokeColor=none;html=1;`,
        'x="0" y="0" width="60" height="60"',
      ),
    ),
  );
const NAMED: readonly SetPart[] = PARTS.map((part) =>
  part.id === 'pay'
    ? { ...part, inFiles: { names: ['mxgraph.team.pay'], colors: ['#1f5fbf'] } }
    : part,
);
const inFiles = (read: IconSet['read']): IconSet => ({ ...made(read), inFiles: 'mxgraph.team.' });
const pictures = (): number => all('[data-thing="a"] image').length;

test('a drawing that names an icon of a set reads it, and shows the icon', async () => {
  const read = mock(async () => NAMED);
  const editor = await open({
    defaultDiagram: await readDrawio(inFile('pay')),
    iconSets: [inFiles(read)],
  });
  await waitFor(() => pictures() === 1);
  expect(read).toHaveBeenCalledTimes(1);
  // Nothing was edited, and the panel does not say that a rule of the page changed it
  expect(editor.edits()).toBe(0);
  await drag(thing('a'), [[30, 30]]);
  expect(one('aside[aria-label="Format"]').textContent).toContain('Fill');
  expect(one('aside[aria-label="Format"]').textContent).not.toContain('style rule');
});
test('a drawing without such a name reads nothing', async () => {
  const read = mock(async () => NAMED);
  await open({
    defaultDiagram: await readDrawio(inFile('pay').replace('mxgraph.team', 'mxgraph.other')),
    iconSets: [inFiles(read)],
  });
  await flush();
  expect(read).not.toHaveBeenCalled();
  expect(pictures()).toBe(0);
});
test('when the set cannot be read, the drawing stays as it was', async () => {
  const read = mock(async () => {
    throw new Error('offline');
  });
  await open({
    defaultDiagram: await readDrawio(inFile('pay')),
    iconSets: [inFiles(read)],
  });
  await waitFor(() => read.mock.calls.length > 0);
  await flush();
  expect(all('[data-thing="a"]')).toHaveLength(1);
  expect(pictures()).toBe(0);
});
test('its drawings are in the window with the templates too', async () => {
  const read = mock(async () => PARTS);
  const editor = await openWith(made(read));
  const dialog = (): Element | undefined =>
    all('dialog').find((el) => el.textContent.includes('Insert a template'));
  expect(read).not.toHaveBeenCalled();
  one(`[commandfor="${dialog()?.id ?? ''}"]`).dispatchEvent(
    new MouseEvent('click', { bubbles: true }),
  );
  const card = (): Element | null | undefined =>
    dialog()?.querySelector('section[aria-label="Team"] button');
  await waitFor(() => card()?.textContent === 'Everything');
  card()?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await flush();
  expect(thingsOf(editor.now()).map(({ kind }) => kind)).toEqual(['shape', 'shape', 'line']);
});
