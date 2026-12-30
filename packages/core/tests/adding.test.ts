/** What a press in the list of shapes puts on the page: where nothing lies yet. */
import { describe, expect, test } from 'bun:test';

import { overlaps, type Box } from '../src/canvas/geometry';
import { guessed } from '../src/draw/text';
import { textAround } from '../src/draw/textMarks';
import { readDrawio } from '../src/file/read';
import type { Shape } from '../src/model';
import { thingIds } from './ids';
import { cells } from './samples';
import { open } from './toldEditor';

const opened = async (inner = '') => {
  const { editor, commands } = open(await readDrawio(cells(inner)));
  const boxes = (): Box[] =>
    editor
      .page()
      .things.filter((thing): thing is Shape => thing.kind === 'shape' && thing.shape !== 'group')
      .map(({ box }) => box);
  return { editor, commands, boxes };
};
const apart = (boxes: readonly Box[]): boolean =>
  boxes.every((box, i) => boxes.every((other, at) => at <= i || !overlaps(box, other)));

describe('a press in the list', () => {
  test('puts shapes of other sizes beside each other, not on each other', async () => {
    const { commands, boxes } = await opened();
    ['rectangle', 'ellipse', 'rhombus', 'cylinder', 'netServer'].forEach(commands.addToMiddle);
    expect(boxes()).toHaveLength(5);
    expect(apart(boxes())).toBe(true);
  });
  test('the second one stands in the same row', async () => {
    const { commands, boxes } = await opened();
    commands.addToMiddle('rectangle');
    commands.addToMiddle('rectangle');
    const [first, second] = boxes();
    expect(second?.y).toBe(first?.y ?? Number.NaN);
    expect(second?.x).toBeGreaterThan((first?.x ?? Number.NaN) + (first?.width ?? Number.NaN));
  });
  test('the names below icons do not run into each other', async () => {
    const { editor, commands } = await opened();
    const icon = await readDrawio(
      cells(
        '<mxCell id="i" value="Amazon API Gateway" style="shape=image;verticalLabelPosition=bottom;verticalAlign=top;" vertex="1" parent="1"><mxGeometry width="60" height="60" as="geometry"/></mxCell>',
      ),
    );
    const things = (icon.pages[0]?.things ?? []).filter(({ kind }) => kind === 'shape');
    commands.addToMiddle(things);
    commands.addToMiddle(things);
    const names = [...editor.scene().placed.values()].map(({ shape, box }) =>
      textAround(shape.text, shape.textLook, box, guessed),
    );
    expect(names).toHaveLength(2);
    expect(apart(names)).toBe(true);
  });
  test('where all is full, none lies on just the same place as another', async () => {
    const { commands, boxes } = await opened();
    Array.from({ length: 60 }).forEach(() => {
      commands.addToMiddle('rectangle');
    });
    expect(new Set(boxes().map(({ x, y }) => `${String(x)} ${String(y)}`)).size).toBe(60);
  });
  test('in the chosen container too', async () => {
    const { editor, commands } = await opened(
      '<mxCell id="box" style="swimlane;" vertex="1" parent="1"><mxGeometry width="400" height="300" as="geometry"/></mxCell>',
    );
    const inside = (): Shape[] =>
      editor
        .page()
        .things.filter((one): one is Shape => one.kind === 'shape' && one.parent === 'box');
    editor.select(thingIds('box'));
    commands.addToMiddle('rectangle');
    editor.select(thingIds('box'));
    commands.addToMiddle('ellipse');
    expect(inside()).toHaveLength(2);
    expect(apart(inside().map(({ box }) => box))).toBe(true);
  });
});
