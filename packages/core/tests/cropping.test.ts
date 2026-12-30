/** Pictures in their frames: how they fit, what is cut off, and what files keep of it. */
import { describe, expect, test } from 'bun:test';

import type { Box } from '../src/canvas/geometry';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withLook } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Diagram, Shape } from '../src/model';
import { boxIn, cropFor, soundCrop, wholeOf } from '../src/picture';
import { cornerRadius } from '../src/shapes/corners';
import { thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

const DOTS = 'data:image/png,ZG90cw==';
const read = (style: string, image = DOTS): Promise<Diagram> =>
  readDrawio(
    fileOf(
      cells(
        vertex(
          'a',
          '',
          `shape=image;${style}image=${image};`,
          'x="100" y="50" width="200" height="100"',
        ),
      ),
    ),
  );
const shapeOf = ({ pages: [page] }: Diagram): Shape => {
  const found = page?.things.find(({ id }) => id === 'a');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
};
const open = async (style: string) => {
  const editor = createEditor(await read(style), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.select(thingIds('a'));
  return { editor, commands, shape: () => shapeOf(editor.diagram()) };
};
const near = ({ x, y, width, height }: Box): number[] =>
  [x, y, width, height].map((length) => Math.round(length * 100) / 100);

describe('what is cut off', () => {
  test('a crop and its box say where the whole picture is', () => {
    const crop = { top: 0.1, right: 0.2, bottom: 0.4, left: 0.3 };
    const box = { x: 100, y: 50, width: 200, height: 100 };
    const whole = wholeOf(box, crop);
    expect(near(whole)).toEqual([-20, 30, 400, 200]);
    expect(near(boxIn(whole, crop))).toEqual(near(box));
    const found = cropFor(whole, box);
    expect(found?.left).toBeCloseTo(0.3);
    expect(found?.bottom).toBeCloseTo(0.4);
  });
  test('leaves something of the picture, and is none where nothing is cut', () => {
    expect(soundCrop({ top: 0, right: 0, bottom: 0, left: 0 })).toBeUndefined();
    const { left = 0, right = 0 } = soundCrop({ top: 0, right: 5, bottom: -1, left: 0.7 }) ?? {};
    expect(left + right).toBeLessThan(1);
    expect(left).toBe(0.7);
  });
  test('from the panel, the rest of the picture stays where it is', async () => {
    const { commands, shape } = await open('');
    commands.cutOff({ left: 0.25 });
    expect(near(shape().box)).toEqual([150, 50, 150, 100]);
    commands.cutOff({ top: 0.5 });
    expect(near(shape().box)).toEqual([150, 100, 150, 50]);
    commands.cutOff({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(near(shape().box)).toEqual([100, 50, 200, 100]);
    expect(shape().crop).toBeUndefined();
  });
  test('of a turned picture, the rest stays where it is as well', async () => {
    const { commands, editor, shape } = await open('rotation=90;');
    commands.cutOff({ left: 0.5 });
    // Its left side is up: the lower half is left
    const { x, y, width, height } = shape().box;
    expect(near({ x: x + width / 2, y: y + height / 2, width, height })).toEqual([
      200, 150, 100, 100,
    ]);
    expect(editor.selection()).toEqual(thingIds('a'));
  });
});

describe('the drawing', () => {
  test('has the whole picture behind a window', async () => {
    const svg = drawSvg(await read('clipPath=inset(0% 50% 0% 0%);'));
    expect(svg).toContain('<svg width="200" height="100"><image');
    expect(svg).toContain('width="400" height="100"');
  });
  test('fits the picture as it is told', async () => {
    const [whole, stretched, filled] = await Promise.all(
      ['', 'imageAspect=0;', 'meguriFit=cover;'].map(async (style) => drawSvg(await read(style))),
    );
    expect(whole).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(stretched).toContain('preserveAspectRatio="none"');
    expect(filled).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(filled).not.toContain('#svgView');
  });
  test('fills a frame with an SVG, which browsers do not do alike by themselves', async () => {
    const filled = async (picture: string): Promise<string> =>
      drawSvg(await read('meguriFit=cover;', `data:image/svg+xml,${btoa(picture)}`));
    // The frame is 200 wide and 100 high
    expect(await filled('<?xml version="1.0"?><svg viewBox="0 0 10 10"/>')).toMatch(
      /<svg x="0" y="0" width="200" height="100"><image x="0" y="-50" width="200" height="200" [^>]*"none"/u,
    );
    expect(await filled('<svg width="40px" height="10"/>')).toContain(
      '<image x="-100" y="0" width="400" height="100"',
    );
    // Its form is not known
    expect(await filled('<svg/>')).toContain('preserveAspectRatio="xMidYMid slice"');
  });
});

test('round corners cut the picture, and a square with corners as round as can be is a circle', async () => {
  const svg = drawSvg(await read('rounded=1;absoluteArcSize=1;arcSize=20;'));
  const [, id = ''] = /<clipPath id="(?<id>[^"]+)"/u.exec(svg) ?? [];
  expect(id).not.toBe('');
  expect(svg).toContain(`<g clip-path="url(#${id})"><image`);
  expect(drawSvg(await read(''))).not.toContain('clipPath');
  expect(cornerRadius(shapeOf(await read('rounded=1;absoluteArcSize=1;arcSize=9999;')))).toBe(50);
});

describe('the frame of a picture', () => {
  test('has a background, a border and a shadow, in the words of diagrams.net', async () => {
    const { editor, shape } = await open('imageBackground=#ffeecc;imageBorder=#112233;shadow=1;');
    expect(shape().look).toMatchObject({ fill: '#ffeecc', stroke: '#112233' });
    const svg = drawSvg(editor.diagram());
    const [back, picture, border] = ['fill="#ffeecc"', '<image', 'stroke="#112233"'].map((part) =>
      svg.indexOf(part),
    );
    expect(back).toBeGreaterThan(0);
    expect(picture).toBeGreaterThan(back ?? 0);
    expect(border).toBeGreaterThan(picture ?? 0);
    expect(svg).toContain('<feDropShadow');
    editor.edit((page) => withLook(page, ['a'], { stroke: '#445566', fill: undefined }));
    const file = writeDiagram(editor.diagram(), 'drawio');
    expect(file).toContain('imageBorder=#445566');
    expect(file).not.toMatch(/imageBackground|strokeColor|fillColor/u);
  });
  test('has no border from a color that diagrams.net does not draw either', async () => {
    const diagram = await read('strokeColor=#ff0000;fillColor=#00ff00;');
    expect(shapeOf(diagram).look).toMatchObject({ fill: undefined, stroke: undefined });
    expect(writeDiagram(diagram, 'drawio')).toContain('strokeColor=#ff0000');
  });
});

describe('files', () => {
  test('of both kinds keep the crop and the fit', async () => {
    const { commands, editor } = await open('');
    commands.cutOff({ left: 0.25, bottom: 0.125 });
    commands.fitPicture('cover');
    const files = (['json', 'drawio'] as const).map((format) =>
      writeDiagram(editor.diagram(), format),
    );
    expect(files[1]).toContain('clipPath=inset(0% 0% 12.5% 25%)');
    const all = await Promise.all(files.map((file) => readDiagram(file)));
    all.forEach((again) => {
      expect(shapeOf(again).fit).toBe('cover');
      expect(shapeOf(again).crop).toEqual({ top: 0, right: 0, bottom: 0.125, left: 0.25 });
    });
  });
  test('keep another way to cut that is not known here', async () => {
    const { commands, editor, shape } = await open('clipPath=circle(40%);');
    expect(shape().crop).toBeUndefined();
    commands.fitPicture('stretch');
    const file = writeDiagram(editor.diagram(), 'drawio');
    expect(file).toContain('clipPath=circle(40%)');
    expect(file).toContain('imageAspect=0');
  });
  test('read the short ways of CSS', async () => {
    const crop = async (inset: string) => {
      const diagram = await read(`clipPath=inset(${inset});`);
      return shapeOf(diagram).crop;
    };
    expect(await crop('10%')).toEqual({ top: 0.1, right: 0.1, bottom: 0.1, left: 0.1 });
    expect(await crop('10% 20%')).toEqual({ top: 0.1, right: 0.2, bottom: 0.1, left: 0.2 });
    expect(await crop('10% 20% round 5%')).toEqual({
      top: 0.1,
      right: 0.2,
      bottom: 0.1,
      left: 0.2,
    });
    expect(await crop('10% auto')).toBeUndefined();
  });
});
