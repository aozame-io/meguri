/** How far a workflow is, on its drawing, and a picture whose colors go by the page around it. */
import { expect, test } from 'bun:test';

import type { Color } from '../src/brands';
import { diagramFromWorkflow, drawSvg, withStates, workflowOf } from '../src/index';
import { thingId } from './ids';

const flow = diagramFromWorkflow(
  {
    steps: [
      { id: 'a', kind: 'approval', text: 'Team lead' },
      { id: 'b', kind: 'approval' },
    ],
    lines: [{ id: 'ab', from: thingId('a'), to: thingId('b') }],
  },
  { steps: [{ name: 'approval', title: 'Approval' }] },
);

test('a step in a state looks like it, and says it below its text', () => {
  const states = {
    a: { fill: '#d5e8d4', says: 'Approved' },
    ab: { stroke: '#2d7600' },
    gone: {},
  } as const;
  const [page] = withStates(flow, states).pages;
  const [a, b] = page?.things.filter(({ kind }) => kind === 'shape') ?? [];
  expect(a).toMatchObject({ look: { fill: '#d5e8d4', stroke: '#000000' } });
  expect(a?.text.map(({ text }) => text).join('')).toBe('Team lead\nApproved');
  expect(b).toBe(flow.pages[0]?.things.find(({ id }) => id === 'b') ?? b);
  expect(page?.things.find(({ id }) => id === 'ab')).toMatchObject({ look: { stroke: '#2d7600' } });
  // The drawing itself stays as it is
  expect(workflowOf(flow).steps[0]?.text).toBe('Team lead');
  expect(withStates(flow, {})).toBe(flow);
});

test('with `auto` each color has one for dark paper beside it', () => {
  const svg = drawSvg(withStates(flow, { a: { fill: '#d5e8d4' } }), { theme: 'auto' });
  expect(svg).toMatch(/fill="light-dark\(#d5e8d4, #[\da-f]{6}\)"/u);
  expect(drawSvg(flow)).not.toContain('light-dark');
  const [page] = flow.pages;
  if (page === undefined) throw new Error('no page');
  const on = (background: Color): string =>
    drawSvg({ ...flow, pages: [{ ...page, background }] }, { theme: 'auto' });
  expect(on('#fffbe6')).toMatch(/<rect[^>]* fill="light-dark\(#fffbe6, /u);
  // Its colors are chosen for dark paper already
  expect(on('#101010')).not.toContain('light-dark');
});
