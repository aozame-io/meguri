/** Corners with a radius in pixels, and shadows with a look of their own. */
import { describe, expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { cssOfShape } from '../src/editor/css';
import { withLook } from '../src/editor/edits';
import { readOwn } from '../src/file/ownRead';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import type { Diagram, Page, Shape } from '../src/model';
import { cornerRadius, withRadius } from '../src/shapes/corners';
import { NO_STYLES } from '../src/style';
import { thingId } from './ids';
import { cells, fileOf, vertex } from './samples';

const PLACE = 'x="0" y="0" width="100" height="40"';
const open = (style: string): Promise<Diagram> =>
  readDrawio(fileOf(cells(vertex('a', '', `html=1;${style}`, PLACE))));
const pageOf = ({ pages: [page] }: Diagram): Page => {
  if (page === undefined) throw new Error('no page');
  return page;
};
const shapeOf = (page: Page): Shape => {
  const found = page.things.find(({ id }) => id === 'a');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
};
const radius = async (style: string): Promise<number> =>
  cornerRadius(shapeOf(pageOf(await open(style))));
const cssOf = async (style: string): Promise<string> => {
  const scene = sceneOf(pageOf(await open(style)), { measure: () => 10, live: false });
  const placed = scene.placed.get(thingId('a'));
  if (placed === undefined) throw new Error('not drawn');
  return cssOfShape(placed, { family: scene.family, styles: NO_STYLES });
};
const SOFT =
  'shadow=1;shadowColor=#1f5fbf;shadowOpacity=40;shadowOffsetX=0;shadowOffsetY=30;shadowBlur=20;';

describe('the radius of the corners', () => {
  test('is in percent, or fixed and at most half of the shorter side', async () => {
    expect(await radius('rounded=1;')).toBe(6);
    expect(await radius('rounded=1;absoluteArcSize=1;arcSize=16;')).toBe(8);
    expect(await radius('rounded=1;absoluteArcSize=1;')).toBe(10);
    expect(await radius('rounded=1;absoluteArcSize=1;arcSize=1998;')).toBe(20);
    expect(await radius('rounded=1;absoluteArcSize=1;arcSize=-4;')).toBe(0);
    expect(await radius('rounded=1;absoluteArcSize=0;arcSize=50;')).toBe(20);
  });
  test('of a lane goes no further than its title', async () => {
    expect(await radius('swimlane;startSize=30;absoluteArcSize=1;arcSize=16;')).toBe(8);
    expect(await radius('swimlane;startSize=30;absoluteArcSize=1;arcSize=90;')).toBe(15);
  });
  test('stays the same in another size, and in the file', async () => {
    const diagram = await open('rounded=1;');
    const page = withRadius(pageOf(diagram), ['a'], 12);
    const large = { ...shapeOf(page), box: { x: 0, y: 0, width: 400, height: 300 } };
    expect(cornerRadius(large)).toBe(12);
    const file = writeDrawio({ ...diagram, pages: [page] });
    expect(file).toContain('absoluteArcSize=1');
    expect(cornerRadius(shapeOf(pageOf(await readDrawio(file))))).toBe(12);
  });
});

describe('a shadow of its own', () => {
  test('is read, and what is left out or makes no sense is as usual', async () => {
    const shade = async (style: string) => shapeOf(pageOf(await open(style))).look.shade;
    expect(await shade('shadow=1;')).toBeUndefined();
    expect(await shade(SOFT)).toEqual({ color: '#1f5fbf', opacity: 0.4, x: 0, y: 30, blur: 20 });
    expect(await shade('shadow=1;shadowBlur=-3;shadowOffsetX=1e6;shadowOpacity=x;')).toEqual({
      color: '#000000',
      opacity: 0.25,
      x: 200,
      y: 3,
      blur: 0,
    });
  });
  test('stays in both forms of a file, also while it is switched off', async () => {
    const diagram = await open(SOFT.replace('shadow=1', 'shadow=0'));
    expect(writeDrawio(diagram)).toContain('shadowBlur=20');
    const { look } = shapeOf(pageOf(diagram));
    expect(look).toMatchObject({ shadow: false, shade: { blur: 20 } });
    const shade = { color: '#ff0000', opacity: 0.5, x: 1, y: 2, blur: 3 } as const;
    const next = { ...diagram, pages: [withLook(pageOf(diagram), ['a'], { shadow: true, shade })] };
    [await readDrawio(writeDrawio(next)), readOwn(JSON.parse(writeOwn(next)))].forEach((again) => {
      expect(shapeOf(pageOf(again)).look).toMatchObject({ shadow: true, shade });
    });
  });
  test('is drawn with its color and a soft edge, and the picture has room for it', async () => {
    const svg = drawSvg(await open(SOFT));
    expect(svg).toContain('<feGaussianBlur stdDeviation="10"/>');
    expect(svg).toContain('transform="translate(0 30)" fill="#1f5fbf" fill-opacity="0.4"');
    const heightOf = (text: string): number =>
      Number(/viewBox="\S+ \S+ \S+ (?<height>[\d.]+)"/u.exec(text)?.groups?.['height']);
    expect(heightOf(svg) - heightOf(drawSvg(await open('shadow=1;')))).toBeGreaterThanOrEqual(60);
    expect(drawSvg(await open('shadow=1;'))).not.toContain('<filter');
    expect(drawSvg(await open(`sketch=1;${SOFT}`))).toMatch(/stroke="#1f5fbf"/u);
    expect(drawSvg(await open(SOFT), { theme: 'dark' })).toContain('fill="#1f5fbf"');
  });
  test('and the radius are in the CSS', async () => {
    const css = await cssOf(`rounded=1;absoluteArcSize=1;arcSize=24;${SOFT}`);
    expect(css).toContain('border-radius: 12px;');
    expect(css).toContain('box-shadow: 0 30px 20px rgb(31 95 191 / 40%);');
    expect(await cssOf(SOFT.replace('#1f5fbf', 'tomato'))).toContain(
      'color-mix(in srgb, tomato 40%, transparent)',
    );
  });
});
