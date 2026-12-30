/** What the parts of an icon set put on the page. */
import { expect, test } from 'bun:test';

import { partThings, type SetFrame, type SetIcon, type SetPlan } from '../src/iconSet';
import { plain, type Line, type Shape, type Thing } from '../src/model';
import { thingId } from './ids';

const PLACE = { layer: thingId('layer'), route: 'around' } as const;
const icon: SetIcon = {
  kind: 'icon',
  id: 'pay',
  name: 'Team: Pay',
  label: 'Pay',
  group: 'Services',
  image: 'data:image/svg+xml;base64,PHN2Zy8+',
};
const frame: SetFrame = {
  kind: 'frame',
  id: 'zone',
  name: 'Zone',
  group: 'Frames',
  color: '#1f5fbf',
  width: 300,
  height: 200,
};
const plan: SetPlan = {
  kind: 'plan',
  id: 'all',
  name: 'All',
  group: 'Plans',
  things: [
    { of: 'zone', x: 10, y: 20, width: 500 },
    { of: 'pay', in: 'zone', x: 40, y: 60 },
    { of: 'pay', id: 'again', in: 'zone', x: 240, y: 60, label: 'Pay again' },
    { of: 'gone', x: 0, y: 0 },
    { of: 'all', x: 0, y: 0 },
  ],
  lines: [
    { from: 'pay', to: 'again', text: 'later', sides: ['top', 'left'] },
    { from: 'pay', to: 'gone' },
  ],
};
const shapes = (things: readonly Thing[]): Shape[] =>
  things.filter((thing) => thing.kind === 'shape');
const lines = (things: readonly Thing[]): Line[] => things.filter((thing) => thing.kind === 'line');

test('an icon is a picture with its short name below it', () => {
  const [shape] = shapes(partThings(icon, [icon], PLACE));
  expect(shape).toMatchObject({ shape: 'image', image: icon.image, parent: 'layer' });
  expect(plain(shape?.text ?? [])).toBe('Pay');
  expect(shape?.look.fill).toBeUndefined();
  expect(shape?.darks).toBeUndefined();
});
test('what is behind an icon keeps its color on dark paper', () => {
  const [shape] = shapes(partThings({ ...icon, back: '#ffffff' }, [], PLACE));
  expect(shape?.look.fill).toBe('#ffffff');
  expect(shape?.darks).toEqual({ '#ffffff': '#ffffff' });
});
test('a frame holds others, and can be seen through', () => {
  const [shape] = shapes(partThings(frame, [], PLACE));
  expect(shape).toMatchObject({ container: true, foldable: false, image: undefined });
  expect(shape?.look).toMatchObject({ fill: undefined, stroke: '#1f5fbf', dash: [] });
  expect(shape?.box).toEqual({ x: 0, y: 0, width: 300, height: 200 });
});
test('a frame has its picture in the corner, and its title beside that', () => {
  const [shape] = shapes(
    partThings({ ...frame, image: icon.image, edge: 'dashed', stays: true }, [], PLACE),
  );
  expect(shape?.small).toMatchObject({ align: 'left', valign: 'top' });
  expect(shape?.textLook.inset.left).toBeGreaterThan(shape?.small?.width ?? 1000);
  expect(shape?.look.dash).not.toEqual([]);
  expect(shape?.darks).toEqual({ '#1f5fbf': '#1f5fbf' });
});
test('a plan is made of the others, and leaves out what the set does not have', () => {
  const things = partThings(plan, [icon, frame, plan], PLACE);
  const [zone, first, second, ...rest] = shapes(things);
  expect(rest).toEqual([]);
  expect(zone).toMatchObject({ parent: 'layer', box: { x: 10, y: 20, width: 500, height: 200 } });
  expect([first?.parent, second?.parent]).toEqual([zone?.id, zone?.id]);
  expect(plain(second?.text ?? [])).toBe('Pay again');
  const [line, ...more] = lines(things);
  expect(more).toEqual([]);
  expect(line?.from).toMatchObject({ thing: first?.id, at: { x: 0.5, y: 0 } });
  expect(line?.to).toMatchObject({ thing: second?.id, at: { x: 0, y: 0.5 } });
  expect(plain(line?.text ?? [])).toBe('later');
});
test('each time it is made of new things', () => {
  const ids = [1, 2].flatMap(() => partThings(plan, [icon, frame], PLACE).map(({ id }) => id));
  expect(new Set(ids).size).toBe(ids.length);
});
