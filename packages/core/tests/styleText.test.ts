/** The look of things as a text. */
import { expect, test } from 'bun:test';

import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import { styleChanges, styleTextOf, withStyleChanges } from '../src/file/styleText';
import { writeDrawio } from '../src/file/write';
import type { Diagram, Thing } from '../src/model';
import { diagramFromText } from '../src/written/fromText';
import { cells, fileOf, vertex } from './samples';

const get = (diagram: Diagram, id: string): Thing => {
  const thing = diagram.pages[0]?.things.find((one) => one.id === id);
  if (thing === undefined) throw new Error(`no ${id}`);
  return thing;
};
const withThing = (diagram: Diagram, thing: Thing): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({
    ...page,
    things: page.things.map((one) => (one.id === thing.id ? thing : one)),
  })),
});
const at = 'x="10" y="20" width="120" height="80"';
const boxes = fileOf(cells(vertex('a', 'One', 'rounded=1;ours=7;fillColor=#ff0000;', at)));

test('a key on each line, and a text on one line is read too', async () => {
  const a = get(await readDrawio(boxes), 'a');
  expect(styleTextOf(a)).toBe('rounded=1;\nours=7;\nfillColor=#ff0000;');
  expect(styleChanges(a, 'ellipse;ours=7;fillColor=#00ff00')).toEqual({
    '': 'ellipse',
    rounded: undefined,
    fillColor: '#00ff00',
  });
  expect(styleChanges(a, styleTextOf(a))).toEqual({});
});

test('what is changed is seen, and the rest of the thing stays', async () => {
  const diagram = await readDrawio(boxes);
  const a = get(diagram, 'a');
  const now = withStyleChanges(a, { fillColor: '#00ff00', rotation: '30', theirs: 'x' });
  expect(now).toMatchObject({ rotation: 30, look: { fill: '#00ff00' }, text: a.text });
  if (a.kind !== 'shape' || now.kind !== 'shape') throw new Error('not a shape');
  expect(now.box).toEqual(a.box);
  // A key that means nothing here goes into the file
  const written = writeDrawio(withThing(diagram, now));
  expect(written).toContain('ours=7;fillColor=#00ff00;rotation=30;theirs=x;');
  expect(get(await readDrawio(written), 'a')).toMatchObject({ rotation: 30 });
});

test('works for what was made here, and stays in our own file', async () => {
  const diagram = diagramFromText('flowchart LR\n  a[One] --> b[Two]');
  const line = diagram.pages[0]?.things.find(({ kind }) => kind === 'line');
  if (line?.kind !== 'line') throw new Error('no line');
  expect(styleTextOf(line)).toContain('edgeStyle=');
  const now = withStyleChanges(line, { endArrow: 'none', theirs: 'x' });
  expect(now).toMatchObject({ from: line.from, to: line.to, end: { head: 'none' } });
  const back = get(await readDiagram(writeDiagram(withThing(diagram, now))), line.id);
  expect(styleTextOf(back)).toContain('theirs=x;');
  expect(back).toMatchObject({ end: { head: 'none' } });
});
