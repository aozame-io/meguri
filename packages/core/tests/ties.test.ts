import { expect, test } from 'bun:test';

import { sure, ThingId } from '../src/brands';
import { createCommands } from '../src/editor/commands';
import { moved } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { TIE } from '../src/lines/ties';
import { endAt, type Line, type Shape } from '../src/model';
import { editing } from './stackSamples';

const box = (id: string, x: number, y: number): Shape => ({
  ...newShape('rectangle', 'layer', { x, y, width: 80, height: 40 }),
  id,
});
const joined = (from: string, to: string, change: Partial<Line> = {}): Line => ({
  ...newLine('layer', endAt(from), endAt(to), 'straight'),
  id: `${from}${to}`,
  ...change,
});
function bundled() {
  const editor = editing([box('a', 0, 0), box('b', 0, 200), box('c', 400, 0), box('d', 400, 200)]);
  editor.edit((page) => ({
    ...page,
    things: [...page.things, joined('b', 'd'), joined('a', 'c')],
  }));
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.select(['bd', 'ac']);
  commands.bundle();
  return { editor, commands };
}

test('bundled lines run side by side through the tie, and do not cross on the way', () => {
  const { editor, commands } = bundled();
  const wayOf = (id: string) => editor.scene().lines.get(id)?.points[1];
  expect(wayOf('ac')).toEqual({ x: 240, y: 117 });
  expect(wayOf('bd')).toEqual({ x: 240, y: 123 });
  const [tie = ''] = editor.selection();
  editor.edit((page) => moved(page, [tie], { x: 0, y: 50 }));
  expect(wayOf('ac')).toEqual({ x: 240, y: 167 });
  commands.unbundle();
  expect(editor.scene().lines.get('ac')?.points).toHaveLength(2);
  expect(editor.page().things.some((one) => one.kind === 'shape' && one.shape === TIE)).toBe(false);
});
test('a file keeps the ties, and those of diagrams.net are read', async () => {
  const { editor } = bundled();
  const again = await readDiagram(writeDiagram(editor.diagram(), 'drawio'));
  const lines = again.pages[0]?.things.flatMap((one) => (one.kind === 'line' ? [one] : []));
  expect(lines?.map(({ ties, lanes }) => [ties, lanes])).toEqual([
    [[sure(ThingId, editor.selection()[0] ?? '')], [1]],
    [[sure(ThingId, editor.selection()[0] ?? '')], [0]],
  ]);
});
test('the corners of a line that follows go along with one end', () => {
  const via = [
    { x: 240, y: 20 },
    { x: 240, y: 220 },
  ];
  const editor = editing([box('a', 0, 0), box('d', 400, 200)]);
  editor.edit((page) => ({
    ...page,
    things: [...page.things, joined('a', 'd', { via, follows: true })],
  }));
  editor.edit((page) => moved(page, ['d'], { x: 400, y: 100 }));
  const line = editor.page().things.find(({ id }) => id === 'ad');
  expect(line?.kind === 'line' && line.via).toEqual([
    { x: 440, y: 20 },
    { x: 440, y: 320 },
  ]);
});
