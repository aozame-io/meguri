/** The props of the components on a map: what the args of their stories say, and that a flow keeps what was set. */
import { expect, test } from 'bun:test';

import { readDiagram, writeDiagram, type PartDetails } from '@meguri-dev/core';

import { argsIn, withArgs } from '../src/storyArgs';

const NOTHING: PartDetails = { name: '', props: [], imports: [], stories: new Map() };

test('the args of the stories become fields, by their values and their arg types', () => {
  const primary = argsIn(
    'button--primary',
    { label: 'Order', size: 'm', count: 2, onClick: () => undefined, items: ['a'] },
    {
      size: { options: ['s', 'm'] },
      disabled: { type: { name: 'boolean' } },
      hidden: { type: { name: 'string' }, table: { disable: true } },
      fixed: { type: 'string', control: false },
    },
  );
  const { props, stories } = withArgs(NOTHING, [primary]);
  expect(props).toEqual([
    { name: 'size', kind: 'choice', options: ['s', 'm'] },
    { name: 'disabled', kind: 'boolean', options: [] },
    { name: 'label', kind: 'text', options: [] },
    { name: 'count', kind: 'number', options: [] },
  ]);
  expect(stories.get('button--primary')?.given).toEqual({ label: 'Order', size: 'm', count: 2 });
});
test('what the catalog says about a prop stays, and so does the code of a story', () => {
  const known: PartDetails = {
    ...NOTHING,
    props: [{ name: 'label', kind: 'text', options: [], about: 'What it does.' }],
    stories: new Map([['a--b', { given: {}, snippet: '<A label={text} />' }]]),
  };
  const { props, stories } = withArgs(known, [argsIn('a--b', { label: 'Order' }, undefined)]);
  expect(props).toEqual(known.props);
  expect(stories.get('a--b')).toEqual({ given: { label: 'Order' }, snippet: '<A label={text} />' });
});
test('a flow keeps the props that were set for a screen', async () => {
  const flow = await readDiagram(
    JSON.stringify({
      epic: 'Shop',
      nodes: [{ id: 'a', data: { label: 'A', storyId: 'shop--a' } }],
      edges: [],
    }),
  );
  const [page] = flow.pages;
  if (page === undefined) throw new Error('no page');
  const datum = { name: 'props', value: '{"title":"コーヒー"}' };
  const things = page.things.map((thing) =>
    thing.id === 'a' ? { ...thing, data: [...(thing.data ?? []), datum] } : thing,
  );
  const again = await readDiagram(writeDiagram({ ...flow, pages: [{ ...page, things }] }));
  expect(again.pages[0]?.things.find(({ id }) => id === 'a')?.data).toContainEqual(datum);
});
