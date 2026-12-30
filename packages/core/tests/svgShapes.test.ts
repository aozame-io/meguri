/** Pictures made of forms as shapes: what is read, and that they look the same. */
import { describe, expect, test } from 'bun:test';

import { assert, property, string } from 'fast-check';

import { Color, sure } from '../src/brands';
import { drawSvg } from '../src/draw/svg';
import { newDiagram, newPage, plain, type Shape } from '../src/model';
import { resvg } from '../src/server/resvg';
import { isSvg } from '../src/svg/isSvg';
import { readSvg } from '../src/svg/read';

const svg = (inside: string, attrs = 'width="200" height="100"'): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${inside}</svg>`;
const shapesOf = (inside: string, attrs?: string): readonly Shape[] =>
  readSvg(svg(inside, attrs))?.shapes ?? [];
/** The only one. */
function shapeOf(inside: string, attrs?: string): Shape {
  const [shape, second] = shapesOf(inside, attrs);
  if (shape === undefined || second !== undefined) throw new Error('not one shape');
  return shape;
}

describe('forms', () => {
  test('a rectangle stays one, with its corners and turned', () => {
    expect(
      shapeOf(
        '<rect x="10" y="20" width="60" height="40" rx="8" fill="red" transform="rotate(30 40 40)"/>',
      ),
    ).toMatchObject({
      shape: 'rectangle',
      box: { x: 10, y: 20, width: 60, height: 40 },
      rotation: 30,
      look: { fill: 'red', stroke: undefined, rounded: true },
      params: { absoluteArcSize: 1, arcSize: 16 },
    });
  });
  test('circles and ellipses too', () => {
    expect(shapeOf('<circle cx="50" cy="50" r="20"/>')).toMatchObject({
      shape: 'ellipse',
      box: { x: 30, y: 30, width: 40, height: 40 },
      look: { fill: '#000000' },
    });
    expect(shapeOf('<ellipse cx="50" cy="50" rx="20" ry="10"/>').box.height).toBe(20);
  });
  test('one that leans has points that can be moved', () => {
    const leaning = shapeOf('<rect width="60" height="40" transform="skewX(20)"/>');
    expect(leaning.way?.knots).toHaveLength(4);
    expect(leaning.box.width).toBeCloseTo(60 + 40 * Math.tan(Math.PI / 9), 3);
    expect(shapeOf('<circle r="5" transform="scale(-1 1)"/>').way?.closed).toBe(true);
  });
  test('all of a path is one shape, with the holes in it', () => {
    const ring = shapeOf('<path d="M0 0h40v40h-40zM10 10h20v20h-20z" fill-rule="evenodd"/>');
    expect(ring.way?.starts).toEqual([4]);
    const [outer, inner] = [0, 4].map((from) => ring.way?.knots.slice(from, from + 4) ?? []);
    const area = (knots: typeof outer = []): number =>
      knots.reduce((sum, { at: a }, i) => {
        const b = knots[(i + 1) % knots.length]?.at ?? a;
        return sum + a.x * b.y - b.x * a.y;
      }, 0);
    expect(Math.sign(area(outer))).toBe(-Math.sign(area(inner)));
  });
  test('lines have no fill, and one without a color is not there', () => {
    expect(shapeOf('<line x1="0" y1="5" x2="50" y2="5" stroke="blue"/>')).toMatchObject({
      box: { width: 50, height: 0 },
      look: { fill: undefined, stroke: 'blue' },
    });
    expect(shapesOf('<line x1="0" y1="5" x2="50" y2="5"/>')).toEqual([]);
    expect(
      shapesOf('<rect width="5" height="5" fill="none"/><rect width="0" height="5"/>'),
    ).toEqual([]);
  });
  test('two bent sides have an area between them, and two straight ones do not', () => {
    const leaf = shapeOf('<path d="M30 86C26 48 52 28 92 28C94 68 72 94 30 86Z" fill="#00ff00"/>');
    expect(leaf.look.fill).toBe('#00ff00');
    expect(shapesOf('<path d="M0 0L10 10Z" fill="#00ff00"/>')).toHaveLength(0);
  });
  test('a polygon is closed and a polyline is open', () => {
    expect(shapeOf('<polygon points="0,0 10,0 5,10"/>').way?.closed).toBe(true);
    const open = shapeOf('<polyline points="0 0 10 0 5 10 7" fill="none" stroke="red"/>');
    expect([open.way?.closed, open.way?.knots.length]).toEqual([false, 3]);
  });
});

describe('looks', () => {
  test('attributes count less than rules, and those less than the own style', () => {
    const inside = `<style>/* a */ @media print { .a { fill: red } } rect { fill: green; stroke: blue } .a, .b { fill: orange } #x { stroke-width: 4 } g > .c { fill: red }</style>`;
    const fill = (attrs: string): string | undefined =>
      shapeOf(`${inside}<rect width="5" height="5" fill="black" ${attrs}/>`).look.fill;
    expect(fill('')).toBe('green');
    expect(fill('class="z a"')).toBe('orange');
    expect(fill('class="a" style="fill:#123456 !important"')).toBe('#123456');
    expect(fill('class="c"')).toBe('green');
    expect(shapeOf(`${inside}<rect id="x" width="5" height="5"/>`)).toMatchObject({
      name: 'x',
      look: { stroke: 'blue', strokeWidth: 4 },
    });
  });
  test('groups pass on their looks, and are seen through together', () => {
    const [, first, second] = shapesOf(
      '<g fill="red" opacity="0.5" color="blue"><rect width="5" height="5"/><g opacity="50%"><circle r="5" fill="currentColor" fill-opacity=".2"/></g></g>',
    );
    expect(first?.look).toMatchObject({ fill: 'red', opacity: 0.5 });
    expect(second?.look).toMatchObject({ fill: 'blue', opacity: 0.25, fade: { fill: 0.2 } });
  });
  test('lines grow with what they are drawn in', () => {
    expect(
      shapeOf(
        '<path d="M0 0L5 5L9 0" fill="none" stroke="red" stroke-width="2" stroke-dasharray="3" stroke-linecap="round" stroke-linejoin="bevel"/>',
        'width="200" height="200" viewBox="0 0 100 100"',
      ).look,
    ).toMatchObject({
      strokeWidth: 4,
      dash: [6, 6],
      dashStays: true,
      border: { cap: 'round', join: 'bevel' },
    });
  });
  test('gradients, also with the colors of another one', () => {
    const defs =
      '<defs><linearGradient id="a"><stop offset="20%" stop-color="red"/><stop offset="1" style="stop-color:blue;stop-opacity:.5"/></linearGradient><linearGradient id="b" href="#a" x2="0" y2="1"/><radialGradient id="r" href="#a"/><linearGradient id="loop" href="#loop"/></defs>';
    const look = (fill: string) =>
      shapeOf(`${defs}<rect width="5" height="5" fill="${fill}"/>`).look;
    expect(look('url(#a)')).toMatchObject({
      fill: undefined,
      paints: [
        {
          as: 'linear',
          angle: 90,
          stops: [
            { at: 0.2, color: 'red' },
            { at: 1, color: 'blue', opacity: 0.5 },
          ],
        },
      ],
    });
    expect(look('url(#b)').paints?.[0]).toMatchObject({ as: 'linear', angle: 180 });
    expect(look('url(#r)').paints?.[0]?.as).toBe('radial');
    expect(look('url(#gone) green').fill).toBe(sure(Color, 'green'));
    expect(shapesOf(`${defs}<rect width="5" height="5" fill="url(#loop)"/>`)).toEqual([]);
  });
});

describe('texts and pictures', () => {
  test('a line for each part with a place of its own', () => {
    const [, first, second] = shapesOf(
      '<text x="10" y="20" font-size="10" fill="red">One <tspan font-weight="bold">two</tspan>\n <tspan x="10" dy="1.2em">three</tspan></text>',
    );
    expect(first?.text).toEqual([{ text: 'One ' }, { text: 'two', bold: true }]);
    expect(first?.textLook).toMatchObject({ size: 10, color: 'red', align: 'left', wraps: false });
    expect(first?.box.x).toBe(second?.box.x ?? 0);
    expect(plain(second?.text ?? [])).toBe('three');
    expect((second?.box.y ?? 0) - (first?.box.y ?? 0)).toBeCloseTo(12);
  });
  test('a text lies around its middle, or before its end', () => {
    const text = (anchor: string): Shape =>
      shapeOf(`<text x="100" y="20" text-anchor="${anchor}">Hello</text>`);
    const [mid, end] = [text('middle').box, text('end').box];
    expect(mid.x + mid.width / 2).toBeCloseTo(100);
    expect(end.x + end.width).toBeCloseTo(100);
  });
  test('only a picture that is in the file comes along', () => {
    const picture = (href: string): readonly Shape[] =>
      shapesOf(`<image x="5" y="6" width="30" height="20" href="${href}"/>`);
    expect(picture('data:image/png;base64,ZG90cw==')).toMatchObject([
      { shape: 'image', image: 'data:image/png;base64,ZG90cw==', box: { x: 5, y: 6 } },
    ]);
    expect(picture('https://example.com/a.png')).toEqual([]);
    expect(picture('data:text/html,hi')).toEqual([]);
  });
});

describe('all of a file', () => {
  test('its size, whatever says it', () => {
    const size = (attrs: string) => readSvg(svg('<rect width="5" height="5"/>', attrs))?.size;
    expect(size('width="20" height="10"')).toEqual({ width: 20, height: 10 });
    expect(size('viewBox="0 0 40 30"')).toEqual({ width: 40, height: 30 });
    expect(size('width="80" viewBox="0 0 40 30"')).toEqual({ width: 80, height: 60 });
    expect(size('height="1in" viewBox="0 0 40 30"')).toEqual({ width: 128, height: 96 });
    expect(size('width="100%" height="100%"')).toEqual({ width: 5, height: 5 });
  });
  test('several are a group with the name of the picture', () => {
    const [group, first] = shapesOf(
      '<title> Logo </title><rect x="10" y="20" width="5" height="5"/><rect x="50" y="60" width="5" height="5"/>',
    );
    expect(group).toMatchObject({
      shape: 'group',
      name: 'Logo',
      box: { x: 10, y: 20, width: 45, height: 45 },
    });
    expect(first).toMatchObject({ parent: group?.id, box: { x: 0, y: 0 } });
  });
  test('parts that are used again are there again, but not without an end', () => {
    const used = shapesOf(
      '<defs><g id="a"><rect width="5" height="5"/></g></defs><use href="#a" x="10"/><use xlink:href="#a" y="10"/>',
    );
    expect(used.slice(1).map(({ box }) => [box.x, box.y])).toEqual([
      [10, 0],
      [0, 10],
    ]);
    expect(shapesOf('<g id="a"><use href="#a"/></g>')).toEqual([]);
    // Ten of ten of ten of… as a small file could ask for
    const many = Array.from(
      { length: 9 },
      (_, i) => `<g id="g${String(i + 1)}">${`<use href="#g${String(i)}"/>`.repeat(10)}</g>`,
    ).join('');
    expect(shapesOf(`<rect id="g0" width="5" height="5"/>${many}`).length).toBeLessThan(5001);
  });
  test('what is not seen does not come along', () => {
    expect(
      shapesOf(
        '<defs><rect width="5" height="5"/></defs><clipPath><rect width="5" height="5"/></clipPath><rect width="5" height="5" display="none"/><g visibility="hidden"><rect width="5" height="5"/></g><script>alert(1)</script>',
      ),
    ).toEqual([]);
  });
  test('an SVG is known by its first tag', () => {
    const plainOne = svg('<rect/>');
    expect(
      [
        plainOne,
        `\n<?xml version="1.0"?>\n<!-- by hand -->\n<!DOCTYPE svg PUBLIC "a" "b">\n${plainOne}\n`,
        '<svg:svg xmlns:svg="x"></svg:svg>',
      ].map(isSvg),
    ).toEqual([true, true, true]);
    expect(['', '<svgs></svgs>', 'an <svg></svg>', '<svg> is a tag', '<p></p>'].map(isSvg)).toEqual(
      Array.from({ length: 5 }, () => false),
    );
  });
  test('a damaged one is none, and no text makes it fail', () => {
    expect(readSvg('<svg><g></svg>')).toBeUndefined();
    void assert(
      property(string(), string(), (data, style) => {
        const clean = (text: string): string => text.replaceAll(/[<>&"]/gu, '');
        readSvg(
          svg(
            `<path d="M0 0 ${clean(data)}" transform="${clean(style)}" style="${clean(style)}"/>`,
          ),
        );
      }),
    );
  });
});

/** The dots of a picture, as resvg draws it. */
async function dotsOf(picture: string): Promise<Uint8ClampedArray | Uint8Array> {
  const { renderAsync } = await import('@resvg/resvg-js');
  const image = await renderAsync(picture, {
    background: 'white',
    font: { loadSystemFonts: false },
  });
  return image.pixels;
}
test('drawn again, all of it looks as it did', async () => {
  expect(await resvg()).toBeDefined();
  // A frame at the edges, so that both pictures have the same size
  const inside = `<rect width="180" height="130" fill="#eeeeee"/>
    <defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs>
    <rect x="5" y="5" width="40" height="30" rx="6" fill="#00aa00" stroke="#000" stroke-width="2"/>
    <rect x="60" y="8" width="30" height="20" transform="rotate(20 75 18)" fill="orange"/>
    <circle cx="120" cy="24" r="14" fill="url(#g)"/>
    <path d="M140 5h35v35h-35zM150 15h15v15h-15z" fill="#333366" fill-rule="evenodd"/>
    <path d="M10 60c10-20 30-20 40 0s-10 30-20 20-20 0-20-20zm10 5a5 5 0 1010 0 5 5 0 10-10 0" fill="#336633"/>
    <path d="M60 60q10-20 20 0t20 0" fill="none" stroke="#cc0000" stroke-width="3" stroke-dasharray="6 3" stroke-linecap="round"/>
    <g transform="translate(110 60) skewX(20)" opacity=".5"><rect width="30" height="20" fill="#ff00ff"/></g>
    <polyline points="10,100 20,120 30,100 40,120" fill="none" stroke="#009900" stroke-width="2"/>`;
  const before = svg(inside, 'width="180" height="130"');
  const shapes = readSvg(before)?.shapes ?? [];
  const page = newPage('Page');
  const [layer] = page.things;
  const things = shapes.map((shape, i) =>
    i === 0 ? Object.assign(shape, { parent: layer?.id }) : shape,
  );
  const drawn = drawSvg({
    ...newDiagram(),
    pages: [{ ...page, things: [...page.things, ...things] }],
  });
  // It has a white edge around it
  const after = drawn.replace(
    /^<svg [^>]*>/u,
    () => '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="130" viewBox="0 0 180 130">',
  );
  const [a, b] = await Promise.all([before, after].map(dotsOf));
  expect(a?.length).toBe(180 * 130 * 4);
  const off = a?.filter((value, i) => Math.abs(value - (b?.[i] ?? 0)) > 40).length ?? 0;
  expect(off / (a?.length ?? 1)).toBeLessThan(0.004);
});
