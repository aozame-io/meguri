/** Room that is put in or taken away between what stands on the page. */
import { expect, test } from 'bun:test';

import { roomAt, withRoomAt } from '../src/editor/makingRoom';
import { readDrawio } from '../src/file/read';
import type { Page } from '../src/model';
import { cells, vertex } from './samples';
import { open } from './toldEditor';

const at = (x: number, y: number): string =>
  `x="${String(x)}" y="${String(y)}" width="100" height="40"`;
const sceneOf = async (...inside: string[]) =>
  open(await readDrawio(cells(inside.join('')))).editor.scene();
const spots = ({ things }: Page): Record<string, [number, number]> =>
  Object.fromEntries(
    things.flatMap((thing) =>
      thing.kind === 'shape' ? [[thing.id, [thing.box.x, thing.box.y] as [number, number]]] : [],
    ),
  );
const FOUR = [
  vertex('a', '', '', at(0, 0)),
  vertex('b', '', '', at(200, 0)),
  vertex('c', '', '', at(0, 200)),
  vertex('d', '', '', at(200, 200)),
];

test('all that begins after the place goes along one axis', async () => {
  const scene = await sceneOf(...FOUR);
  expect(spots(withRoomAt(scene, 150, 'x', 50))).toEqual({
    a: [0, 0],
    b: [250, 0],
    c: [0, 200],
    d: [250, 200],
  });
  expect(spots(withRoomAt(scene, 150, 'y', 30))).toEqual({
    a: [0, 0],
    b: [200, 0],
    c: [0, 230],
    d: [200, 230],
  });
});
test('a shape that the place goes through stays, and one right at it goes', async () => {
  const scene = await sceneOf(...FOUR);
  expect(spots(withRoomAt(scene, 50, 'x', 10))['a']).toEqual([0, 0]);
  expect(spots(withRoomAt(scene, 200, 'x', 10))['b']).toEqual([210, 0]);
});
test('no more room is taken away than there is', async () => {
  const scene = await sceneOf(...FOUR);
  expect(roomAt(scene, 150, 'x')).toBe(50);
  expect(roomAt(scene, 500, 'x')).toBe(0);
});
test('what lies in a container goes with it, and locked and hidden things stay', async () => {
  const scene = await sceneOf(
    vertex('box', '', 'swimlane;container=1;', at(200, 0)),
    vertex('in', '', '', at(10, 30)).replace('parent="1"', 'parent="box"'),
    vertex('held', '', 'locked=1;', at(300, 0)),
    vertex('gone', '', '', at(300, 0)).replace('<mxCell ', '<mxCell visible="0" '),
  );
  expect(spots(withRoomAt(scene, 0, 'x', 40))).toMatchObject({
    box: [240, 0],
    in: [10, 30],
    held: [300, 0],
  });
});
test('the corners and the free ends of lines go each by where they are', async () => {
  const scene = await sceneOf(
    ...FOUR,
    '<mxCell id="l" edge="1" parent="1" source="a"><mxGeometry relative="1" as="geometry"><mxPoint x="400" y="20" as="targetPoint"/><Array as="points"><mxPoint x="120" y="20"/><mxPoint x="160" y="20"/></Array></mxGeometry></mxCell>',
    '<mxCell id="tied" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>',
  );
  const { things } = withRoomAt(scene, 150, 'x', 50);
  expect(things.find(({ id }) => id === 'l')).toMatchObject({
    via: [
      { x: 120, y: 20 },
      { x: 210, y: 20 },
    ],
    from: { thing: 'a' },
    to: { point: { x: 450, y: 20 } },
  });
  const tied = (page: Page) => page.things.find(({ id }) => id === 'tied');
  expect(tied({ ...scene.page, things })).toBe(tied(scene.page));
});
test('no room is no change', async () => {
  const scene = await sceneOf(...FOUR);
  expect(withRoomAt(scene, 150, 'x', 0)).toBe(scene.page);
});
