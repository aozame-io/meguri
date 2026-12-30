/** The drawing as a picture in the page: with its size, the states of its steps, and nothing of the editor. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { diagramFromWorkflow, type WorkflowStep } from '../../core/src/index';
import { DiagramView, type DiagramViewProps } from '../src/diagramView';

setupDom();
afterEach(clear);

const diagram = diagramFromWorkflow(
  { steps: [{ id: 'a', kind: 'approval', text: 'Team <b>lead</b>' }], lines: [] },
  { steps: [{ name: 'approval', title: 'Approval' }] },
);
const show = async (props: Partial<DiagramViewProps> = {}): Promise<HTMLElement> => {
  draw(DiagramView, { label: 'Expenses', diagram, ...props });
  await flush();
  return one('[role="group"][aria-label="Expenses"]');
};

test('is a picture as wide as there is room, up to its own size', async () => {
  const view = await show({ className: 'mine' });
  const svg = one('svg');
  expect(svg.getAttribute('width')).toBe('100%');
  expect(svg.getAttribute('height')).toBeNull();
  expect(view.style.maxWidth).toMatch(/^\d+(?:\.\d+)?px$/u);
  expect(view.className).toBe('mine');
  // What is written on a step is no markup
  expect(view.textContent).toContain('<b>');
  expect(all('b, button, [tabindex]')).toHaveLength(0);
});

test('shows how far each step is, in colors for both themes or on white', async () => {
  const states = { a: { fill: '#d5e8d4', says: 'Approved' } } as const;
  const view = await show({ states });
  expect(view.textContent).toContain('Approved');
  expect(view.innerHTML).toContain('light-dark(#d5e8d4, ');
  await show({ states, paper: 'white' });
  expect(one('svg').innerHTML).not.toContain('light-dark');
});

const button = (id: string): HTMLElement => one(`[role="button"][data-thing="${id}"]`);
const press = (el: Element, key: string, more: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
  el.dispatchEvent(event);
  return event;
};

test('tells the app which step was pressed, with the pointer and the keyboard', async () => {
  const pressed: WorkflowStep[] = [];
  const states = { a: { says: 'Waiting' } };
  await show({ states, onPress: (step) => void pressed.push(step) });
  expect(button('a').getAttribute('aria-label')).toBe('Team <b>lead</b> Waiting');
  expect(button('a').getAttribute('tabindex')).toBe('0');
  button('a')
    .querySelector('text')
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  one('svg').dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(press(button('a'), 'Enter').defaultPrevented).toBe(true);
  expect(press(button('a'), ' ').defaultPrevented).toBe(true);
  press(button('a'), 'Enter', { repeat: true });
  expect(press(button('a'), 'Tab').defaultPrevented).toBe(false);
  // The step as it is in the drawing, without its state
  expect(pressed.map(({ id, text }) => [id, text])).toEqual(
    Array.from({ length: 3 }, () => ['a', 'Team <b>lead</b>']),
  );
});

test('keeps the focus on a step when its state changes, and leaves it alone elsewhere', async () => {
  const onPress = (): void => undefined;
  await show({ onPress });
  const before = button('a');
  before.focus();
  await show({ onPress, states: { a: { says: 'Approved' } } });
  expect(button('a')).not.toBe(before);
  expect(document.activeElement).toBe(button('a'));
  button('a').blur();
  await flush();
  await show({ onPress, states: {} });
  expect(document.activeElement).toBe(document.body);
});

test('a step with a link is a button and no link, and what lies in a step belongs to it', async () => {
  const [page] = diagram.pages;
  const [step] = page?.things.filter(({ kind }) => kind === 'shape') ?? [];
  if (page === undefined || step === undefined) throw new Error('no step');
  const inner = { ...step, id: 'b', parent: 'a', data: undefined, link: undefined };
  const things = page.things.map((thing) =>
    thing.id === 'a' ? { ...thing, link: 'https://example.com' } : thing,
  );
  const nested = { ...diagram, pages: [{ ...page, things: [...things, inner] }] } as typeof diagram;
  await show({ diagram: nested });
  expect(all('a')).toHaveLength(1);
  const pressed: string[] = [];
  await show({ diagram: nested, onPress: ({ id }) => void pressed.push(id) });
  expect(all('a')).toHaveLength(0);
  expect(all('[role="button"]')).toHaveLength(1);
  all('[data-thing="a"]')
    .at(-1)
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(pressed).toEqual(['a']);
});

test('what stands on a button is what it is called, also over more than one line', async () => {
  const text =
    'Somebody who approves a very long title 経費の申請を確かめて承認する担当者のみなさん';
  const long = diagramFromWorkflow(
    {
      steps: [{ id: 'a', kind: 'approval', text, box: { x: 0, y: 0, width: 90, height: 200 } }],
      lines: [],
    },
    { steps: [{ name: 'approval', title: 'Approval' }] },
  );
  await show({ diagram: long, states: { a: { says: 'Approved' } }, onPress: () => undefined });
  expect(button('a').querySelectorAll('text').length).toBeGreaterThan(3);
  expect(button('a').textContent.trim()).toBe(`${text} Approved`);
  expect(button('a').getAttribute('aria-label')).toBe(`${text} Approved`);
});
