/** The outlines of the things, without what fills and changes them. */
import { expect, test } from 'bun:test';

import { svgText } from '../src/canvas/marks';
import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { createOutlines } from '../src/editor/outlines';
import { readDrawio } from '../src/file/read';
import { cells, fileOf, vertex } from './samples';

const AT = 'x="0" y="0" width="100" height="40"';
test('nothing but thin lines and the letters is left', async () => {
  const { pages } = await readDrawio(
    fileOf(
      cells(
        vertex('a', 'One', 'fillColor=#ff0000;gradientColor=#00ff00;shadow=1;strokeWidth=9;', AT) +
          vertex('b', 'Two', 'fillColor=none;strokeColor=none;opacity=10;', AT),
      ),
    ),
  );
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  const scene = sceneOf(page, { measure: guessed, live: true, colors: 'both' });
  const outlined = createOutlines(guessed);
  const now = outlined(scene);
  const svg = now.marks.map((one) => svgText(one)).join('');
  expect(svg).not.toMatch(/#ff0000|#00ff00|url\(|stroke-width="9"|opacity="0\.1"/u);
  expect(svg.match(/stroke="[^"]*#1b1f24/gu)).toHaveLength(2);
  expect(svg).toContain('One');
  // It can still be pressed where it was filled
  expect(svg.match(/fill="transparent"/gu)).toHaveLength(1);
  expect(outlined(scene)).toBe(now);
});
