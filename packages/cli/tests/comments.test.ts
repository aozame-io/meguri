/** What an AI writes on a drawing, and what it is told about it. */
import { expect, test } from 'bun:test';

import { decisions, readDiagram, sure, ThingId } from '@meguri-dev/core';

import { answered, commentedOn } from '../src/comments';

const FILE = JSON.stringify({
  type: 'meguri',
  version: 1,
  pages: [{ id: 'p', name: 'P', things: [{ id: 'queue', text: 'Queue' }] }],
});
const QUEUE = sure(ThingId, 'queue');

test('a decision is left on a shape, and somebody speaks against it', async () => {
  const said = { text: 'Orders come in bursts.', by: 'Claude', as: 'decision' } as const;
  const first = commentedOn(await readDiagram(FILE), 0, QUEUE, said);
  const id = first.pages[0]?.comments?.[0]?.id ?? '';
  const against = { text: 'Costly', by: 'Codex', as: 'objection', isDone: false } as const;
  const told = decisions(answered(first, id, against));
  expect(told).toContain('on rectangle "Queue" id=queue');
  expect(told).toContain(
    '  Claude (decision): Orders come in bursts.\n  Codex (objection): Costly',
  );
});
test('a shape that is not there, and nothing said, are refused', async () => {
  const diagram = await readDiagram(FILE);
  const said = { text: 'x', by: 'Claude' };
  expect(() => commentedOn(diagram, 0, sure(ThingId, 'nope'), said)).toThrow('no shape');
  expect(() => commentedOn(diagram, 0, QUEUE, { ...said, text: '' })).toThrow('say something');
});
