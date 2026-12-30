/** Frames that cut off what reaches beyond them: on the page, in pictures, while the screens are tried, and in files. */
import { describe, expect, test } from 'bun:test';

import { sceneOf, boundsOfAll, seenBounds, type Scene } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { cssOfShape } from '../src/editor/css';
import { newLine } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import { endAt, endOn, type Diagram, type Shape } from '../src/model';
import { NO_STYLES } from '../src/style';
import { thingId, thingIds } from './ids';
import { line, of, pageOf, shape } from './playSamples';
import { cells, fileOf, vertex } from './samples';

/** A screen of 200 × 400 at the corner of the page. */
const phone = (more: Partial<Shape> = {}): Shape =>
  shape(thingId('phone'), 0, { container: true, clips: true, ...more });
const inPhone = (id: string, x: number, y: number, more: Partial<Shape> = {}): Shape =>
  shape(thingId(id), 0, {
    parent: thingId('phone'),
    box: { x, y, width: 100, height: 50 },
    ...more,
  });
const drawn = (...things: Parameters<typeof pageOf>): Scene =>
  sceneOf(pageOf(...things), { measure: guessed, live: true });

describe('what is cut off', () => {
  test('is only what lies in the frame, and all of the frames count', () => {
    const inner = inPhone('inner', 150, 10, { container: true, clips: true });
    const deep = shape(thingId('deep'), 0, {
      parent: thingId('inner'),
      box: { x: 20, y: 20, width: 90, height: 90 },
    });
    const scene = drawn(phone(), inner, deep, shape(thingId('beside'), 100));
    expect(scene.markOf(thingId('phone'))?.attrs['clip-path']).toBeUndefined();
    expect(scene.markOf(thingId('beside'))?.attrs['clip-path']).toBeUndefined();
    const outer = scene.markOf(thingId('deep'));
    expect(outer?.attrs['clip-path']).toStartWith('url(#meguri-cut-');
    const within = outer?.children[1];
    expect(typeof within === 'object' && within.attrs['clip-path']).toStartWith('url(#meguri-cut-');
    // From 170 to the side of the phone, and from 30 to the lower side of the frame in it
    expect(seenBounds(scene, thingId('deep'))).toEqual({
      x: 170,
      y: 30,
      width: 30,
      height: 30,
    });
  });

  test('is not in the size of a picture', () => {
    const far = inPhone('far', 5000, 10);
    expect(boundsOfAll(drawn(phone(), far))).toEqual({ x: 0, y: 0, width: 200, height: 400 });
    expect(boundsOfAll(drawn(phone({ clips: false }), far))?.width).toBe(5100);
    const page = pageOf(phone({ text: [] }), far);
    const all: Diagram = { pages: [page], kept: undefined };
    expect(drawSvg(all, { margin: 0, measure: guessed })).toContain('viewBox="0 0 200 400"');
    // Taken out by itself, it is whole
    const alone = drawSvg(all, { only: thingIds('far'), margin: 0, measure: guessed });
    expect(alone).toContain('viewBox="5000 10 100 50"');
    expect(alone).not.toContain('clip-path');
  });

  test('a level line is seen', () => {
    const level = {
      ...newLine(thingId('phone'), endOn({ x: 10, y: 20 }), endOn({ x: 900, y: 20 }), 'straight'),
      id: thingId('level'),
    };
    expect(seenBounds(drawn(phone(), level), thingId('level'))).toEqual({
      x: 10,
      y: 20,
      width: 190,
      height: 0,
    });
  });

  test('stays as it was drawn while nothing changes, and follows the frame', () => {
    const things = [phone(), inPhone('card', 150, 10), shape(thingId('other'), 600)] as const;
    const before = drawn(...things);
    const card = before.markOf(thingId('card'));
    const options = { measure: guessed, live: true };
    const same = sceneOf(
      pageOf(things[0], things[1], shape(thingId('other'), 700)),
      options,
      before,
    );
    expect(same.markOf(thingId('card'))).toBe(card);
    const open = sceneOf(pageOf(phone({ clips: false }), things[1], things[2]), options, before);
    expect(open.markOf(thingId('card'))?.attrs['clip-path']).toBeUndefined();
  });
});

test('a card that reaches beyond the screen is on it, and leads on', () => {
  const [card, next] = [inPhone('card', 150, 10), shape(thingId('next'), 600)];
  const wide = inPhone('wide', -50, -50, { box: { x: -50, y: -50, width: 900, height: 900 } });
  const hidden = inPhone('hidden', 20, 900);
  const prototype = of(phone(), wide, card, hidden, next, line('card', 'next'));
  expect(prototype.inside(thingId('phone'))).toEqual(thingIds('wide', 'card', 'hidden'));
  expect(prototype.from(thingId('phone')).map(({ to }) => to)).toEqual(thingIds('next'));
  const open = of(phone({ clips: false }), card, next, {
    ...line('card', 'next'),
    to: endAt(thingId('next')),
  });
  expect(open.inside(thingId('phone'))).toEqual([]);
});

test('files keep it, and the CSS says it', async () => {
  const style = 'container=1;meguriClip=1;';
  const read = await readDrawio(fileOf(cells(vertex('f', '', style, 'width="400" height="300"'))));
  const frame = ({ pages: [page] }: Diagram): Shape | undefined => {
    const found = page?.things.find(({ id }) => id === 'f');
    return found?.kind === 'shape' ? found : undefined;
  };
  expect(frame(read)?.clips).toBe(true);
  expect(frame(await readDiagram(writeDiagram(read, 'json')))?.clips).toBe(true);
  expect(writeDiagram(read, 'drawio')).toContain('meguriClip=1');
  const scene = drawn(phone());
  const placed = scene.placed.get(thingId('phone'));
  if (placed === undefined) throw new Error('no frame');
  expect(cssOfShape(placed, { family: scene.family, styles: NO_STYLES })).toContain(
    'overflow: hidden;',
  );
});
