/** Another story of a screen, to look at. */
import { expect, test } from 'bun:test';

import { readDiagram, writeDiagram } from '@meguri-dev/core';

import { withStory } from '../src/withStory';

const stories = [{ id: 'shop--open' }, { id: 'shop--sold-out' }];
const FLOW = {
  epic: 'Shop',
  nodes: ['a', 'b'].map((id) => ({ id, data: { label: id, stories } })),
  edges: [],
};

test('the chosen story comes first, no story is lost, and the other screens stay', async () => {
  const diagram = await readDiagram(JSON.stringify(FLOW));
  const written: unknown = JSON.parse(writeDiagram(withStory(diagram, 'a', 'shop--sold-out')));
  expect(written).toMatchObject({
    nodes: [
      { id: 'a', data: { stories: stories.toReversed() } },
      { id: 'b', data: { stories } },
    ],
  });
});
