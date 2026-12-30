/** Frames that scroll while the screens are tried. */
import { afterEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { ThingId } from '../src/brands';
import { sceneOf, type Scene } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Shape, Thing } from '../src/model';
import { isPlayable } from '../src/play/playable';
import { createPlayer, type Player } from '../src/play/player';
import { contentOf, scrolledScreen } from '../src/play/scrolling';
import { thingId } from './ids';
import { all, line, one, pageOf, shape } from './playSamples';

setupDom();

const inFrame = (id: string, parent: ThingId, more: Partial<Shape>): Shape =>
  shape(thingId(id), 0, { parent, ...more });
/** A screen of 200 × 400 with a page of 1000, and in it a row of 500. */
const LONG: readonly Thing[] = [
  shape(thingId('phone'), 300, { container: true, clips: true, scrolls: 'down' }),
  inFrame('end', thingId('phone'), { box: { x: 20, y: 950, width: 100, height: 50 } }),
  inFrame('row', thingId('phone'), {
    box: { x: 0, y: 100, width: 200, height: 80 },
    container: true,
    clips: true,
    scrolls: 'across',
  }),
  inFrame('last', thingId('row'), { box: { x: 400, y: 10, width: 100, height: 60 } }),
  shape(thingId('next'), 800),
  line('end', 'next'),
  line('last', 'next'),
];
const sceneWith = (...things: readonly Thing[]): Scene =>
  sceneOf(pageOf(...things), { measure: guessed, live: true });

test('a frame scrolls as far as its content goes, the way that it is told', () => {
  const scene = sceneWith(...LONG);
  // What is beyond the row counts for the row, not for the page
  expect(contentOf(scene, thingId('phone'))).toEqual({ width: 200, height: 1000 });
  expect(contentOf(scene, thingId('row'))).toEqual({ width: 500, height: 80 });
  const [phone, ...rest] = LONG;
  if (phone?.kind !== 'shape') throw new Error('no phone');
  expect(
    contentOf(sceneWith({ ...phone, scrolls: 'across' }, ...rest), thingId('phone')),
  ).toBeUndefined();
  expect(
    contentOf(sceneWith({ ...phone, clips: undefined }, ...rest), thingId('phone')),
  ).toBeUndefined();
  const padding = { top: 8, right: 8, bottom: 30, left: 8 };
  const stack = { way: 'column', gap: 0, padding, align: 'start', along: 'start' } as const;
  expect(contentOf(sceneWith({ ...phone, stack }, ...rest), thingId('phone'))?.height).toBe(1030);
});

test('what is scrolled is seen elsewhere, and nothing of it beyond the frame', () => {
  const by = new Map([
    ['phone', { x: 0, y: 60 }],
    ['row', { x: 300, y: 0 }],
  ]);
  const { seenBox, markOf } = scrolledScreen(
    sceneWith(...LONG),
    thingId('phone'),
    (id) => by.get(id) ?? { x: 0, y: 0 },
  );
  expect(seenBox(thingId('last'))).toEqual({ x: 400, y: 50, width: 100, height: 60 });
  expect(seenBox(thingId('end'))).toBeUndefined();
  expect(JSON.stringify(markOf(thingId('last')))).toContain('translate(-300 0)');
});

test('what stays goes with no scrolling of its frame, but with that around it', () => {
  const bar = { box: { x: 0, y: 360, width: 200, height: 40 }, stays: true, container: true };
  const scene = sceneWith(
    ...LONG,
    inFrame('bar', thingId('phone'), bar),
    inFrame('in bar', thingId('bar'), { box: { x: 10, y: 5, width: 30, height: 30 } }),
    inFrame('mark', thingId('row'), {
      box: { x: 180, y: 0, width: 20, height: 20 },
      stays: true,
    }),
    // Nothing that stays can be scrolled to
    inFrame('low', thingId('phone'), {
      box: { x: 0, y: 2000, width: 20, height: 20 },
      stays: true,
    }),
  );
  expect(contentOf(scene, thingId('phone'))).toEqual({ width: 200, height: 1000 });
  const { seenBox } = scrolledScreen(scene, thingId('phone'), () => ({ x: 50, y: 60 }));
  expect(seenBox(thingId('bar'))).toMatchObject({ x: 300, y: 360 });
  expect(seenBox(thingId('in bar'))).toMatchObject({ x: 310, y: 365 });
  expect(seenBox(thingId('mark'))).toMatchObject({ x: 430, y: 40 });
});

test('both forms of files keep it, and such a page is one to try', async () => {
  const page = pageOf(...LONG.slice(0, 2), inFrame('bar', thingId('phone'), { stays: true }));
  expect(isPlayable({ pages: [page] }, page)).toBe(true);
  await Promise.all(
    (['json', 'drawio'] as const).map(async (form) => {
      const read = await readDiagram(writeDiagram({ pages: [page], kept: undefined }, form));
      expect(read.pages[0]?.things.find(({ id }) => id === 'phone')).toMatchObject({
        clips: true,
        scrolls: 'down',
      });
      expect(read.pages[0]?.things.find(({ id }) => id === 'bar')).toMatchObject({ stays: true });
    }),
  );
});

describe('on the screen', () => {
  let player: Player | undefined;
  afterEach(() => {
    player?.destroy();
    document.body.replaceChildren();
  });

  test('the areas lie in each other, with the places to press in them, and the picture follows', () => {
    const host = document.createElement('div');
    Object.defineProperties(host, { clientWidth: { value: 200 }, clientHeight: { value: 400 } });
    document.body.append(host);
    player = createPlayer(host, { page: pageOf(...LONG), start: thingId('phone') });
    const [page, row] = all('.meguri-play-scroll');
    if (page === undefined || row === undefined) throw new Error('no areas');
    expect(row.parentElement).toBe(page);
    expect([row.style.translate, row.style.width]).toEqual(['0px 100px', '200px']);
    const places = (area: HTMLElement): string[] =>
      [...area.children].flatMap((child) =>
        child instanceof HTMLButtonElement ? [child.style.translate] : [],
      );
    expect([places(page), places(row)]).toEqual([['20px 950px'], ['400px 10px']]);
    page.scrollTop = 600;
    page.dispatchEvent(new Event('scroll'));
    expect(one('.meguri-play > svg').innerHTML).toContain('translate(0 -600)');
    one('.meguri-play-scroll button').click();
    expect(player.now()?.id).toBe('next');
    expect(all('.meguri-play-scroll')).toHaveLength(0);
  });

  test('the place of what stays lies beside the area', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const cart = inFrame('cart', thingId('phone'), {
      box: { x: 140, y: 340, width: 40, height: 40 },
      stays: true,
    });
    const page = pageOf(...LONG, cart, line('cart', 'next'));
    player = createPlayer(host, { page, start: thingId('phone') });
    const [button] = all('.meguri-play > button');
    expect(button?.style.translate).toBe('140px 340px');
  });
});
