/** What stands in a picture of the drawing where the page has a real screen. */
import { expect, test } from 'bun:test';

import { partShape, withProps } from '../src/catalog/placed';
import type { Props } from '../src/catalog/values';
import { drawSvg } from '../src/draw/svg';
import { readDiagram } from '../src/file/open';
import { newDiagram, type Diagram, type Shape } from '../src/model';
import { thingId } from './ids';

const PICTURE = 'data:image/png;base64,iVBORw0KGgo=';
const part = (props: Props = {}): Shape => {
  const story = { id: 'button--primary', name: 'Primary' };
  const shape = partShape({ catalog: 'https://a.example/', name: 'Button', group: '', story });
  return { ...withProps(shape, props), id: thingId('part') };
};
function drawingOf(shape: Shape): Diagram {
  const fresh = newDiagram();
  const [page] = fresh.pages;
  if (page === undefined) throw new Error('no page');
  const placed = { ...shape, parent: page.things[0]?.id };
  return { ...fresh, pages: [{ ...page, things: [...page.things, placed] }] };
}
const textIn = (svg: string): string =>
  svg
    .replaceAll(/<\/(?:text|tspan)>/gu, '\n')
    .replaceAll(/<[^>]*>/gu, '')
    .trim();

test('without a picture of it, a part says its name and what was set', () => {
  expect(textIn(drawSvg(drawingOf(part())))).toBe('Button');
  const text = textIn(drawSvg(drawingOf(part({ label: 'カートに入れる', disabled: true }))));
  expect(text).toContain('Button');
  expect(text).toContain('label: カートに入れる');
  expect(text).toContain('disabled: true');
});
test('many or long values do not leave the box', () => {
  const props = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`p${String(i)}`, i]));
  const text = textIn(drawSvg(drawingOf(part({ ...props, p0: 'x'.repeat(500) }))));
  expect(text).toContain('p4: 4');
  expect(text).not.toContain('p5');
  expect(text).not.toContain('x'.repeat(41));
  expect(text).toEndWith('…');
});
test('a picture of it takes the place of the words, and the drawing in the file stays', async () => {
  const diagram = drawingOf(part({ label: 'Buy' }));
  const svg = drawSvg(diagram, { screens: new Map([['part', PICTURE]]), embed: true });
  expect(svg).toContain(`href="${PICTURE}"`);
  expect(textIn(svg)).toBe('');
  const read = await readDiagram(svg);
  const [page] = read.pages;
  const shape = page?.things.find(({ kind }) => kind === 'shape');
  expect(shape).toMatchObject({ text: [{ text: 'Button' }] });
  expect(shape).not.toHaveProperty('image', PICTURE);
  expect(shape?.data).toContainEqual({ name: 'props', value: '{"label":"Buy"}' });
});
test('a name beside the shape stays there', () => {
  const shape = part({ label: 'Buy' });
  const beside = { ...shape, textLook: { ...shape.textLook, beside: { x: 0, y: -1 } } };
  expect(textIn(drawSvg(drawingOf(beside)))).toBe('Button');
  const screens = new Map([['part', PICTURE]]);
  expect(textIn(drawSvg(drawingOf(beside), { screens }))).toBe('Button');
});
test('a picture for a shape that is gone changes nothing', () => {
  const diagram = drawingOf(part());
  expect(drawSvg(diagram, { screens: new Map([['gone', PICTURE]]) })).toBe(drawSvg(diagram));
});
