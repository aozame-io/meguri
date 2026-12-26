/** The drawing as a picture in the page: with its size, the states of its steps, and nothing of the editor. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { diagramFromWorkflow } from '../../core/src/index';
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
  const states = { a: { fill: '#d5e8d4', says: 'Approved' } };
  const view = await show({ states });
  expect(view.textContent).toContain('Approved');
  expect(view.innerHTML).toContain('light-dark(#d5e8d4, ');
  await show({ states, paper: 'white' });
  expect(one('svg').innerHTML).not.toContain('light-dark');
});
