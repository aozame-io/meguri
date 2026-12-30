/** A page as the code of a React component. */
import { afterAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { componentName, drawReact } from '../packages/core/src/draw/react';
import { drawSvg } from '../packages/core/src/draw/svg';
import { guessed } from '../packages/core/src/draw/text';
import { readDiagram } from '../packages/core/src/file/open';

const folder = await mkdtemp(join(import.meta.dir, 'made-'));
afterAll(() => rm(folder, { recursive: true }));

const EVIL = '"}</text><script>ran=1</script>{alert(1)}`$ {ran=1} \\ & é';
const diagram = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      {
        id: 'one',
        name: 'order flow */',
        things: [
          { id: 'a', text: EVIL, box: [0, 0, 160, 60], look: { fill: '#dae8fc' } },
          {
            id: 'b',
            text: '倉庫  へ',
            box: [300, 0, 160, 60],
            link: 'https://example.com/?a=1&b=2',
          },
          { from: 'a', to: 'b', text: 'goes' },
        ],
      },
    ],
  }),
);

const isPart = (value: unknown): value is FunctionComponent<{ width: number }> =>
  typeof value === 'function';

test('the component draws what the SVG draws', async () => {
  const code = drawReact(diagram, { measure: guessed });
  expect(code).toContain('export function OrderFlow(');
  const file = join(folder, 'made.tsx');
  await Bun.write(file, code);
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- nobody knows the type of a file that was just written
  const made: Record<string, unknown> = await import(file);
  const OrderFlow = Object.values(made).find(isPart);
  if (OrderFlow === undefined) throw new Error('no component');
  const drawn = renderToStaticMarkup(createElement(OrderFlow, { width: 300 }));
  expect(drawn).toContain('width="300"');
  expect(drawn).not.toContain('<script');
  const bare = (svg: string): string =>
    svg
      .replace(/<svg[^>]*>/u, '')
      .replaceAll('-OrderFlow', '')
      .replaceAll(/><\/(?:path|rect|ellipse|polygon|circle|image|stop)>/gu, '/>')
      .replaceAll('&#x27;', "'");
  expect(bare(drawn)).toBe(bare(drawSvg(diagram, { measure: guessed })));
});
test('its name is one that code can have', () => {
  expect(['order flow', '1. Café', '注文', 'a*/b'].map(componentName)).toEqual([
    'OrderFlow',
    'Drawing1Cafe',
    'Drawing',
    'AB',
  ]);
});
