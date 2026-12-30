/** Icons of the clouds have colors of our own where theirs would not be seen, until somebody chooses one. */
import { expect, test } from 'bun:test';

import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newPage, type Diagram, type Look, type Shape } from '../src/model';
import { FORMS } from '../src/shapes/forms';
import { thingId } from './ids';
import { cells, fileOf } from './samples';

const box = { x: 0, y: 0, width: 80, height: 80 };
const looked = (diagram: Diagram, look: Partial<Look>): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({
    ...page,
    things: page.things.map((one) =>
      one.kind === 'shape' ? { ...one, look: { ...one.look, ...look } } : one,
    ),
  })),
});
const shapesIn = ({ pages }: Diagram): Shape[] =>
  (pages[0]?.things ?? []).filter((one) => one.kind === 'shape');
const colorsIn = (diagram: Diagram) =>
  shapesIn(diagram).map(({ shape, look }) => [shape, look.fill, look.stroke]);
const again = async (diagram: Diagram): Promise<Diagram> =>
  readDiagram(writeDiagram(diagram, 'drawio'));

const page = newPage('One');
const [layer] = page.things;
const all: Diagram = {
  pages: [
    {
      ...page,
      things: [
        ...page.things,
        ...Object.keys(FORMS).map((name, i) =>
          newShape(name, layer?.id ?? thingId('l'), { ...box, x: i * 100 }),
        ),
      ],
    },
  ],
  kept: undefined,
};
test.each<[fill: Look['fill'], stroke: Look['stroke']]>([
  [undefined, undefined],
  ['#ffffff', '#ffffff'],
  ['#ff0000', undefined],
  [undefined, '#ffffff'],
])('fill %p and line %p stay on every form in a .drawio file', async (fill, stroke) => {
  const now = looked(all, { fill, stroke });
  expect(colorsIn(await again(now))).toEqual(colorsIn(now));
  // The same when it was opened from a file, and once more
  const opened = looked(await again(all), { fill, stroke });
  const once = await again(opened);
  expect(colorsIn(once)).toEqual(colorsIn(opened));
  expect(writeDiagram(once, 'drawio')).toBe(writeDiagram(opened, 'drawio'));
});

const ICON =
  'shape=mxgraph.kubernetes.icon;prIcon=pod;html=1;fillColor=#2875E2;strokeColor=#ffffff;';
test('an icon of somebody else gets a line that is seen, and its file stays as it is', async () => {
  const file = fileOf(
    cells(
      `<mxCell id="a" style="${ICON}" vertex="1" parent="1"><mxGeometry width="50" height="48" as="geometry"/></mxCell>`,
    ),
  );
  const opened = await readDiagram(file);
  expect(colorsIn(opened)).toEqual([['kubePod', '#2875E2', '#3b5b8c']]);
  expect(writeDiagram(opened, 'drawio')).toContain(ICON);
  // Another fill leaves the line as it was seen
  const red = looked(opened, { fill: '#ff0000' });
  expect(colorsIn(await again(red))).toEqual([['kubePod', '#ff0000', '#3b5b8c']]);
  const bare = looked(opened, { fill: undefined });
  expect(colorsIn(await again(bare))).toEqual([['kubePod', undefined, '#3b5b8c']]);
});
