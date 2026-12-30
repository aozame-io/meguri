/** Shapes that are turned in space: where they are seen, what is drawn of them, and what files, CSS and motions say. */
import { describe, expect, test } from 'bun:test';

import { boxAround, type Box } from '../src/canvas/geometry';
import { after, backThrough, lensOf, seenAt, tiltedBox } from '../src/draw/lens';
import { motionRules } from '../src/draw/motionRules';
import { boundsOfAll, sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withTilt } from '../src/editor/repeating';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram, Page, Shape } from '../src/model';
import { motionLike } from '../src/motion';
import { shapeBy } from '../src/shapes/larger';
import { pageAt } from '../src/shapes/motions';
import { cornersOn, type Placed } from '../src/shapes/place';
import { FLAT, soundTilt, tiltRule, type Tilt } from '../src/tilt';
import { thingId } from './ids';
import { pageOf, shape } from './playSamples';

const BOX = { x: 0, y: 0, width: 200, height: 100 };
const card = (tilt: Tilt | undefined, more: Partial<Shape> = {}): Shape =>
  shape(thingId('card'), 0, { box: BOX, tilt, ...more });
const SIDE: Tilt = { ...FLAT, y: 60, camera: 400 };
const diagramOf = (...shapes: Shape[]): Diagram => ({
  pages: [pageOf(...shapes)],
  kept: undefined,
});
const drawn = (...shapes: Shape[]): string => drawSvg(diagramOf(...shapes), { measure: guessed });
const placedAs = (of: Shape): Placed => ({ shape: of, box: of.box, rotation: of.rotation });
const near = (box: Box): number[] =>
  [box.x, box.y, box.width, box.height].map((value) => Math.round(value * 10) / 10 + 0);
const firstOf = ({ things }: Page): Shape => {
  const found = things.find((thing): thing is Shape => thing.kind === 'shape');
  if (found === undefined) throw new Error('no shape');
  return found;
};

test('there is a way back to the shape, unless it is seen from its side', () => {
  const lens = lensOf(placedAs(card(SIDE, { rotation: 20 })), SIDE);
  const back = backThrough(lens);
  const at = back && seenAt(back, seenAt(lens, { x: 30, y: 80 }));
  expect([at?.x, at?.y].map((value) => Math.round((value ?? 0) * 100) / 100)).toEqual([30, 80]);
  const edge = { ...FLAT, y: 90 };
  expect(backThrough(lensOf(placedAs(card(edge)), edge))).toBeUndefined();
});

describe('where it is seen', () => {
  test('is as CSS says it', () => {
    // From getBoundingClientRect of Chromium
    const seen = (tilt: Tilt, rotation = 0): number[] => {
      const placed = placedAs(card(tilt, { rotation }));
      const lens = lensOf(placed, tilt);
      return near(boxAround(cornersOn(placed).map((at) => seenAt(lens, at))) ?? BOX);
    };
    expect(seen(SIDE)).toEqual([36.2, -13.8, 104.9, 127.6]);
    expect(seen({ x: 40, y: 0, depth: 50, camera: 500 })).toEqual([-19.7, 10.3, 239.3, 85.6]);
    expect(seen({ x: 30, y: 40, depth: 0, camera: 0 })).toEqual([23.4, -25.4, 153.2, 150.9]);
    expect(seen({ x: 20, y: -35, depth: 30, camera: 600 }, 25)).toEqual([-1.2, -5.6, 216.5, 127.1]);
  });
  test('stays in front of the eye, however near it comes', () => {
    const close = { ...FLAT, x: 80, depth: 5000, camera: 100 };
    const { x, y, width, height } = tiltedBox(BOX, placedAs(card(close)), close);
    expect([x, y, width, height].every((value) => Number.isFinite(value))).toBe(true);
  });
  test('goes through one after the other', () => {
    const [one, two] = [
      lensOf(placedAs(card(SIDE)), SIDE),
      lensOf(placedAs(card({ ...FLAT, x: 30 }, { box: { ...BOX, x: 70 } })), { ...FLAT, x: 30 }),
    ];
    const at = { x: 20, y: 90 };
    const [both, each] = [seenAt(after(one, two), at), seenAt(two, seenAt(one, at))];
    expect(both.x).toBeCloseTo(each.x, 6);
    expect(both.y).toBeCloseTo(each.y, 6);
  });
  test('counts for how large the drawing is', () => {
    const bounds = boundsOfAll(sceneOf(pageOf(card(SIDE)), { measure: guessed, live: true }));
    expect(bounds?.width).toBeLessThan(125);
    expect(bounds?.height).toBeGreaterThan(120);
  });
});

describe('what is drawn', () => {
  test('is as before without it', () => {
    expect(drawn(card(undefined))).not.toContain('meguri-lens');
    expect(soundTilt(FLAT)).toBeUndefined();
    expect(soundTilt({ ...FLAT, x: 370 })).toMatchObject({ x: 10 });
  });
  test('is one moved picture without perspective, and new points with it', () => {
    expect(drawn(card({ ...SIDE, camera: 0 }))).toMatch(/matrix\(0\.5 0 0 1 50 0\)/u);
    const far = drawn(card(SIDE, { text: [{ text: 'Hello' }] }));
    expect(far).not.toContain('<rect');
    expect(far).toContain('clip-path="url(#meguri-lens-');
  });
  test('goes through one lens for shapes in shapes, whatever cuts them', () => {
    const inner = (tilt?: Tilt): Shape =>
      shape(thingId('inner'), 0, {
        box: { x: 20, y: 20, width: 300, height: 40 },
        parent: thingId('card'),
        text: [{ text: 'Hello' }],
        tilt,
      });
    const outer = card(SIDE, { clips: true });
    const [one, two] = [drawn(outer, inner()), drawn(outer, inner({ ...FLAT, x: 30 }))];
    // As many pieces, and not pieces of pieces
    expect(two.length).toBeLessThan(one.length * 1.5);
    // Every name is there once
    const names = [...two.matchAll(/ id="(?<id>[^"]+)"/gu)].map(({ groups }) => groups?.['id']);
    expect(new Set(names).size).toBe(names.length);
    const used = [...two.matchAll(/#(?<id>meguri-[\w.-]+)/gu)].map(({ groups }) => groups?.['id']);
    expect(used.filter((id) => !names.includes(id))).toEqual([]);
  });
});

describe('what is kept', () => {
  test('is the same in both kinds of files', async () => {
    const tilt: Tilt = { x: 12.5, y: -40, depth: 30, camera: 0 };
    await Promise.all(
      (['json', 'drawio'] as const).map(async (kind) => {
        const read = await readDiagram(writeDiagram(diagramOf(card(tilt)), kind));
        const [page] = read.pages;
        expect(page && firstOf(page).tilt).toEqual(tilt);
      }),
    );
  });
  test('is what CSS says of it', () => {
    expect(tiltRule({ x: 10, y: 20, depth: 5, camera: 800 })).toBe(
      'perspective(800px) translateZ(5px) rotateX(10deg) rotateY(20deg)',
    );
    expect(tiltRule({ x: 0, y: 20, depth: 0, camera: 0 })).toBe('rotateY(20deg)');
  });
  test('grows with the shape', () => {
    const { tilt } = shapeBy(card({ ...SIDE, depth: 10 }), 2);
    expect(tilt).toEqual({ ...SIDE, depth: 20, camera: 800 });
  });
  test('is set and taken back in the editor', () => {
    const editor = createEditor(diagramOf(card(undefined)), {
      measure: guessed,
      onChange: () => undefined,
      onDraw: () => undefined,
    });
    editor.edit((page) => withTilt(page, ['card'], SIDE));
    expect(firstOf(editor.page()).tilt).toEqual(SIDE);
    editor.edit((page) => withTilt(page, ['card'], FLAT));
    expect(firstOf(editor.page()).tilt).toBeUndefined();
    editor.undo();
    expect(firstOf(editor.page()).tilt).toEqual(SIDE);
  });
});

describe('how it moves', () => {
  test('is on top of how it is turned', () => {
    const page = pageOf(card(SIDE, { motion: motionLike('flip') }));
    expect(firstOf(pageAt(page, 0)).tilt).toEqual({ ...SIDE, y: -30 });
    expect(firstOf(pageAt(page, 2000)).tilt).toEqual(SIDE);
  });
  test('is said in CSS and in a picture that moves', () => {
    const moving = card(undefined, { motion: motionLike('flip') });
    expect(motionRules(moving)).toContain(
      'transform: perspective(800px) translateZ(0px) rotateX(0deg) rotateY(-90deg)',
    );
    expect(drawSvg(diagramOf(moving), { measure: guessed, moves: true })).toContain('meguri-f');
  });
  test('is recorded as keys', () => {
    const editor = createEditor(diagramOf(card(SIDE)), {
      measure: guessed,
      onChange: () => undefined,
      onDraw: () => undefined,
    });
    const commands = createCommands(editor, {
      screen: () => ({ x: 0, y: 0, width: 800, height: 600 }),
      newText: () => 'Text',
      visit: () => undefined,
    });
    editor.select([thingId('card')]);
    commands.showTime(500);
    commands.setMotion('tiltY', 45);
    commands.recordMotions(true);
    editor.edit((page) => withTilt(page, ['card'], { ...SIDE, x: 15 }));
    const { motion, tilt } = firstOf(editor.drawn());
    expect(tilt).toEqual(SIDE);
    expect(motion?.keys.tiltY?.at(-1)).toMatchObject({ at: 500, to: 0 });
    expect(motion?.keys.tiltX?.at(-1)).toMatchObject({ at: 500, to: 15 });
  });
});
