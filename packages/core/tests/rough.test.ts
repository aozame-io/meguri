/** A drawing as an AI writes it: in short, without places. */
import { expect, test } from 'bun:test';

import { contentsOf } from '../src/editor/outline';
import { checkFile, readDiagram, writeDiagram, type Diagram, type Shape } from '../src/index';
import { thingId, thingIds } from './ids';

type Written = Readonly<Record<string, unknown>>;
const fileOf = (things: readonly Written[], page: Written = {}): string =>
  JSON.stringify({ type: 'meguri', version: 1, pages: [{ id: 'p', name: 'P', things, ...page }] });
const shapesOf = ({ pages }: Diagram): ReadonlyMap<string, Shape> =>
  new Map((pages[0]?.things ?? []).flatMap((one) => (one.kind === 'shape' ? [[one.id, one]] : [])));
const SHORT: readonly Written[] = [
  { id: 'a', text: 'A' },
  { id: 'group', shape: 'swimlane', text: 'Group' },
  { id: 'b', parent: 'group', shape: 'cylinder', text: 'B' },
  { from: 'a', to: 'b', text: 'asks', end: 'open' },
  { from: 'a', to: 'b' },
];

test('it gets places in the direction that was asked for, and ids for its lines', async () => {
  const right = await readDiagram(fileOf(SHORT, { arrange: 'right' }));
  const down = await readDiagram(fileOf(SHORT, { arrange: 'down' }));
  const [across, below] = [right, down].map((one) => shapesOf(one));
  expect(across?.get('group')?.box.x).toBeGreaterThan(across?.get('a')?.box.width ?? 0);
  expect(below?.get('group')?.box.y).toBeGreaterThan(below?.get('a')?.box.height ?? 0);
  expect(right.pages[0]?.things.filter(({ kind }) => kind === 'line').map(({ id }) => id)).toEqual(
    thingIds('a-b', 'a-b-2'),
  );
});

test('written out and read again it is the same, and each time it is read', async () => {
  const text = fileOf(SHORT, { arrange: 'right' });
  const once = writeDiagram(await readDiagram(text), 'json');
  expect(writeDiagram(await readDiagram(text), 'json')).toBe(once);
  expect(writeDiagram(await readDiagram(once), 'json')).toBe(once);
});

test('what has a place stays there, and only the new shape gets one', async () => {
  const things = [
    { id: 'a', box: [500, 300, 100, 40] },
    { id: 'b', box: [700, 300, 100, 40] },
    { id: 'new' },
    { from: 'b', to: 'new' },
  ];
  const shapes = shapesOf(await readDiagram(fileOf(things)));
  expect(shapes.get('a')?.box).toEqual({ x: 500, y: 300, width: 100, height: 40 });
  expect(shapes.get('b')?.box).toEqual({ x: 700, y: 300, width: 100, height: 40 });
  const { findings } = await checkFile(fileOf(things), 'plan.megu');
  expect(findings).toEqual([]);
});

test('the check names what is wrong by its id', async () => {
  const things = [
    { id: 'a', box: [0, 0, 100, 40], colour: 'red' },
    { id: 'b', box: [50, 10, 100, 40] },
    { id: 'l', from: 'a', to: 'nowhere' },
  ];
  const { findings } = await checkFile(fileOf(things), 'plan.megu');
  const told = findings.map(({ level, ids, text }) => `${level} ${ids.join('+')} ${text}`);
  expect(told.some((one) => one.startsWith('error') && one.includes('“colour”'))).toBe(true);
  expect(told.some((one) => one.startsWith('error l') && one.includes('“nowhere”'))).toBe(true);
  expect(told.some((one) => one.startsWith('look a+b'))).toBe(true);
});

test('a new shape goes on in the way of the lines that are there, level with what it is joined with', async () => {
  const things = [
    { id: 'frame', box: [0, 0, 400, 300] },
    { id: 'a', parent: 'frame', box: [20, 20, 60, 60] },
    { id: 'b', parent: 'frame', box: [200, 20, 60, 60] },
    { id: 'a-b', from: 'a', to: 'b', leans: 'across' },
    { id: 'out' },
    { from: 'b', to: 'out' },
    { id: 'in', parent: 'frame', box: [100, 500] },
  ];
  const shapes = shapesOf(await readDiagram(fileOf(things)));
  const { x = 0, y = 0, height = 0 } = shapes.get('out')?.box ?? {};
  expect(x).toBeGreaterThanOrEqual(400);
  expect(y + height / 2).toBe(50);
  // The frame makes room for what is put into it
  const inside = shapes.get('in')?.box;
  expect(shapes.get('frame')?.box.height).toBeGreaterThanOrEqual((inside?.y ?? 0) + 500);
});

const listOf = ({ pages }: Diagram): string[] =>
  pages[0] === undefined ? [] : contentsOf(pages[0]).map(({ id }) => id);

test('what says no layer is in the list of the layers, and its line in the file stays as it was', async () => {
  const drawing = await readDiagram(fileOf(SHORT));
  expect(listOf(drawing).toSorted()).toEqual(['a', 'a-b', 'a-b-2', 'group']);
  const saved = writeDiagram(drawing, 'json');
  expect(saved).toContain('{"kind":"layer","id":"layer"}');
  expect(saved).not.toContain('"parent":"layer"');
  expect(listOf(await readDiagram(saved))).toEqual(listOf(drawing));
});

test('it goes into the layer that the page has, where all the others say so', async () => {
  const things = [
    { kind: 'layer', id: 'base' },
    { kind: 'layer', id: 'one', parent: 'base' },
    { id: 'old', parent: 'one', box: [0, 0, 80, 40] },
    { id: 'new' },
  ];
  const drawing = await readDiagram(fileOf(things));
  expect(drawing.pages[0]?.things.find(({ id }) => id === 'new')?.parent).toBe(thingId('one'));
  expect(writeDiagram(drawing, 'json')).toContain('"id":"old","parent":"one"');
});

test('what lies in something that is not there is listed too', async () => {
  const drawing = await readDiagram(fileOf([{ id: 'a' }, { id: 'b', parent: 'gone' }]));
  expect(listOf(drawing)).toEqual(['b', 'a']);
});

test('a name in the wrong place is told where it belongs', async () => {
  const things = [{ id: 'a', fill: '#fff' }, { id: 'b' }, { from: 'a', to: 'b', label: 'x' }];
  const { findings } = await checkFile(fileOf(things), 'plan.megu');
  expect(findings[0]?.text).toContain('Write it into “look”');
  expect(findings[1]?.text).toContain('its “text”');
});

const SHOP: readonly Written[] = [
  { id: 'customer', shape: 'person', text: 'お客さん' },
  { id: 'shop', shape: 'swimlane', text: 'Shop' },
  { id: 'web', parent: 'shop', text: 'Web' },
  { id: 'api', parent: 'shop', text: 'API' },
  { id: 'orders', parent: 'shop', shape: 'cylinder', text: 'Orders' },
  { id: 'stock', parent: 'shop', text: 'Stock' },
  { id: 'card', shape: 'cloud', text: 'Card company' },
  { from: 'customer', to: 'web' },
  { from: 'web', to: 'api' },
  { from: 'api', to: 'orders' },
  { from: 'api', to: 'stock' },
];
test('a line out of a container goes around what is beside its start', async () => {
  const pay = { from: 'api', to: 'card', text: '支払い' };
  const { diagram, findings } = await checkFile(
    fileOf([...SHOP, pay], { arrange: 'right' }),
    'shop.megu',
  );
  expect(findings).toEqual([]);
  const lines = (diagram?.pages[0]?.things ?? []).filter((one) => one.kind === 'line');
  expect(lines.map(({ leans }) => leans ?? 'around')).toEqual([
    ...Array.from({ length: 4 }, () => 'across' as const),
    'around',
  ]);
  // One that says how it goes is left as it is written
  const said = await checkFile(
    fileOf([...SHOP, { ...pay, leans: 'across' }], { arrange: 'right' }),
    'shop.megu',
  );
  expect(said.findings.map(({ text }) => text)).toEqual(['the text of the line lies on the shape']);
});

test('a shape between two others goes between them, and nothing else moves', async () => {
  const things = [
    { id: 'a', box: [0, 0, 60, 60] },
    { id: 'b', box: [260, 0, 60, 60] },
    { id: 'c', box: [260, 120, 60, 60] },
    { id: 'a-b', from: 'a', to: 'b' },
    { id: 'new', box: [80, 40] },
    { from: 'a', to: 'new' },
    { from: 'new', to: 'c' },
  ];
  const { diagram, findings } = await checkFile(fileOf(things), 'plan.megu');
  expect(findings).toEqual([]);
  const { x = 0, y = 0 } = (diagram && shapesOf(diagram).get('new')?.box) ?? {};
  expect(x).toBeGreaterThan(60);
  expect(x + 80).toBeLessThan(260);
  expect(y).toBeGreaterThan(30);
});

const LOGO = { shape: 'image', textLook: { valign: 'top', wraps: false, beside: [0, 1] } };
test('the check sees the names below the pictures, and lines that lie on each other', async () => {
  const things = [
    { id: 'frame', box: [0, 0, 200, 200] },
    { id: 'low', parent: 'frame', box: [20, 135, 60, 60], text: 'Low', ...LOGO },
    { id: 'a', box: [300, 0, 60, 60], text: 'A', ...LOGO },
    { id: 'b', box: [300, 200, 60, 60], text: 'B', ...LOGO },
    { id: 'c', box: [500, 200, 60, 60], text: 'C', ...LOGO },
    { id: 'a-b', from: 'a', to: 'b' },
    { id: 'b-c', from: 'b', to: 'c' },
    { id: 'c-b', from: 'c', to: 'b' },
  ];
  const { findings } = await checkFile(fileOf(things), 'plan.megu');
  expect(findings.map(({ ids, text }) => `${ids.join(' ')}: ${text}`)).toEqual([
    'low frame: its name goes over the edge of what it lies in',
    'a-b a: the line leaves through the name of its own shape',
    'b-c c-b: the lines lie on each other and look like one',
  ]);
});
