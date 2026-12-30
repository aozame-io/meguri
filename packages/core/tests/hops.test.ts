/** Lines that hop over the lines they cross. */
import { expect, test } from 'bun:test';

import { sceneOf, type Scene } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { moved } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Line, Page } from '../src/model';
import { thingId, thingIds } from './ids';
import { cells, fileOf } from './samples';

const line = (id: string, style: string, from: string, to: string): string => {
  const [[x1, y1], [x2, y2]] = [from.split(','), to.split(',')];
  return `<mxCell id="${id}" style="edgeStyle=none;endArrow=none;${style}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="${x1}" y="${y1}" as="sourcePoint"/><mxPoint x="${x2}" y="${y2}" as="targetPoint"/></mxGeometry></mxCell>`;
};
const down = (id: string, x: number, style = ''): string =>
  line(id, style, `${String(x)},0`, `${String(x)},100`);
const across = (style: string): string => line('h', style, '0,50', '200,50');

const read = async (...all: string[]) => readDrawio(fileOf(cells(all.join(''))));
const pageOf = async (...all: string[]): Promise<Page> => {
  const { pages } = await read(...all);
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  return page;
};
const drawn = (page: Page, before?: Scene): Scene =>
  sceneOf(page, { measure: guessed, live: false }, before);
/** The way of a line as it is seen, the first path of its mark. */
const wayOf = (scene: Scene, id = 'h'): unknown => {
  const child = scene.markOf(thingId(id))?.children[0];
  return typeof child === 'object' ? child.attrs['d'] : undefined;
};
const jumping = (as: string, size = 9): string => `jumpStyle=${as};jumpSize=${String(size)};`;

test('a line hops over the lines drawn before it, and not over those after it', async () => {
  const page = await pageOf(down('a', 100), across(jumping('gap')), down('b', 150));
  expect(wayOf(drawn(page))).toBe('M0 50L95 50M105 50L200 50');
  expect(wayOf(drawn(page), 'a')).toBe('M100 0L100 100');
});

test('it goes over in a bow, in a peak, or with two strokes', async () => {
  const seen = async (as: string): Promise<unknown> =>
    wayOf(drawn(await pageOf(down('a', 100), across(jumping(as)))));
  expect(await seen('arc')).toMatch(/^M0 50L95 50C95 47\.\d+ 97\.\d+ 45 100 45C.* 105 50L200 50$/u);
  expect(await seen('sharp')).toBe('M0 50L95 50L100 45L105 50L200 50');
  expect(await seen('line')).toBe('M0 50L95 50M95 45L95 55M105 45L105 55M105 50L200 50');
  expect(await seen('none')).toBe('M0 50L200 50');
});

test('lines side by side are crossed at once, and one at the end is not hopped over', async () => {
  const page = await pageOf(
    down('a', 100),
    down('b', 104),
    down('c', 198),
    across(jumping('sharp')),
  );
  expect(wayOf(drawn(page))).toBe('M0 50L95 50L102 45L109 50L200 50');
});

test('a line hops up or to the right, whichever way it goes', async () => {
  const back = line('h', jumping('sharp'), '200,50', '0,50');
  expect(wayOf(drawn(await pageOf(down('a', 100), back)))).toBe('M200 50L105 50L100 45L95 50L0 50');
  const up = line('h', jumping('sharp'), '100,100', '100,0');
  const flat = line('a', '', '0,50', '200,50');
  expect(wayOf(drawn(await pageOf(flat, up)))).toBe('M100 100L100 55L105 50L100 45L100 0');
});

test('a line that ends on another does not cross it', async () => {
  const page = await pageOf(line('a', '', '100,50', '100,0'), across(jumping('gap')));
  expect(wayOf(drawn(page))).toBe('M0 50L200 50');
});

test('the hop follows the line it goes over, and other lines keep their marks', async () => {
  const page = await pageOf(down('a', 100), down('b', 20), across(jumping('gap')));
  const first = drawn(page);
  expect(drawn({ ...page }, first).markOf(thingId('h'))).toBe(first.markOf(thingId('h')));
  const things = page.things.map((thing) => {
    if (thing.id !== 'a' || thing.kind !== 'line') return thing;
    const at = (x: number, y: number): Line['from'] => ({ ...thing.from, point: { x, y } });
    return { ...thing, from: at(60, 0), to: at(60, 100) };
  });
  const next = drawn({ ...page, things }, first);
  expect(wayOf(next)).toBe('M0 50L15 50M25 50L55 50M65 50L200 50');
  expect(next.markOf(thingId('b'))).toBe(first.markOf(thingId('b')));
  const gone = drawn(
    { ...page, things: page.things.filter(({ id }) => id !== 'a' && id !== 'b') },
    next,
  );
  expect(wayOf(gone)).toBe('M0 50L200 50');
});

test('step after step the hops are those of the page as it is, also where a line went away', async () => {
  const many = Array.from({ length: 8 }, (_, i) => down(`v${String(i)}`, 20 + i * 22));
  const page = await pageOf(
    ...many,
    across(jumping('gap')),
    line('i', jumping('gap'), '0,80', '200,20'),
  );
  const steps = [
    ['v3', 9],
    ['v3', 400],
    ['h', 5],
    ['v3', -380],
    ['v0', 30],
  ] as const;
  let now = page;
  let scene = drawn(page);
  steps.forEach(([id, x]) => {
    now = moved(now, thingIds(id), { x, y: 3 });
    scene = drawn(now, scene);
    const fresh = drawn(now);
    expect(['h', 'i'].map((one) => scene.lines.get(thingId(one))?.hops)).toEqual(
      ['h', 'i'].map((one) => fresh.lines.get(thingId(one))?.hops),
    );
  });
});

test('files of both forms keep what a line does at crossings', async () => {
  const diagram = await read(down('a', 100), across('jumpStyle=arc;'));
  const jumpIn = async (text: string): Promise<unknown> => {
    const { pages } = await readDiagram(text);
    const found = pages[0]?.things.find(({ id }) => id === 'h');
    return found?.kind === 'line' ? found.jump : undefined;
  };
  expect(await jumpIn(writeDiagram(diagram, 'json'))).toEqual({ as: 'arc', size: 6 });
  expect(await jumpIn(writeDiagram(diagram, 'drawio'))).toEqual({ as: 'arc', size: 6 });
  expect(writeDiagram(diagram, 'drawio')).toContain('jumpStyle=arc;');
  expect(drawSvg(diagram)).toContain('C');
});
