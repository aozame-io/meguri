/** A drawing as a prototype: which screens there are, what leads where, and going through them. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import type { ThingId } from '../src/brands';
import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { readDiagram } from '../src/file/open';
import { richOf, type Thing } from '../src/model';
import { prototypeOf } from '../src/play/moves';
import { createPlayer, type Player } from '../src/play/player';
import { scenariosOf } from '../src/play/scenarios';
import { thingId, thingIds } from './ids';
import { all, line, of, one, pageOf, part, screen, shape } from './playSamples';

setupDom();

const SHOP: readonly Thing[] = [
  shape(thingId('shop'), 0, screen('shop')),
  part('buy', 20, 300),
  shape(thingId('cart'), 400, screen('cart')),
  shape(thingId('done'), 800),
  line('buy', 'cart'),
  line('cart', 'done', { text: richOf('Order') }),
];

describe('moves', () => {
  test('a line from a shape on a screen begins at its place, and one from the screen has none', () => {
    const { from, start } = of(...SHOP);
    expect(from(thingId('shop'))).toEqual([
      {
        line: 'buy-cart',
        label: 'buy',
        to: thingId('cart'),
        at: thingId('buy'),
        place: { x: 20, y: 300, width: 80, height: 30 },
      },
    ]);
    expect(from(thingId('cart'))).toEqual([
      {
        line: 'cart-done',
        label: 'Order',
        to: thingId('done'),
        at: thingId('cart'),
        place: undefined,
      },
    ]);
    expect(from(thingId('done'))).toEqual([]);
    expect(start()).toBe(thingId('shop'));
    expect(start(thingId('buy'))).toBe(thingId('shop'));
    expect(start(thingId('gone'))).toBe(thingId('shop'));
  });
  test('the arrows say which way a line leads', () => {
    const arrow = { head: 'classic', size: 6, filled: true };
    const none = { ...arrow, head: 'none' };
    const { from } = of(
      shape(thingId('a'), 0),
      shape(thingId('b'), 400),
      shape(thingId('c'), 800),
      line('a', 'b', { start: arrow, end: arrow }),
      line('b', 'c', { start: arrow, end: none }),
    );
    const ways = ['a', 'b', 'c'].map((id) => from(thingId(id)).map(({ to }) => to));
    expect(ways).toEqual([thingIds('b'), thingIds('a'), [thingId('b')]]);
  });
  test('a drawn screen is what is around its parts, and not what is around screens', () => {
    const { from, inside } = of(
      shape(thingId('all'), -50, { box: { x: -50, y: -50, width: 2000, height: 600 } }),
      shape(thingId('sketch'), 0),
      shape(thingId('card'), 10, { box: { x: 10, y: 10, width: 150, height: 200 } }),
      part('button', 20, 20),
      shape(thingId('next'), 400, screen('next')),
      line('button', 'next'),
      line('card', 'button', { id: thingId('arrow') }),
    );
    expect(from(thingId('sketch')).map(({ to }) => to)).toEqual(thingIds('next'));
    expect(inside(thingId('sketch'))).toEqual(thingIds('card', 'button', 'arrow'));
  });
  test('with no line yet, the first frame is where to begin', () => {
    const frame = { container: true, clips: true };
    expect(of(shape(thingId('one'), 0, frame), shape(thingId('two'), 400, frame)).start()).toBe(
      thingId('one'),
    );
  });
  test('a page without shapes has nowhere to begin', () => {
    expect(of().start()).toBeUndefined();
  });
});

describe('the player', () => {
  let player: Player | undefined;
  let asked: string[] = [];
  afterEach(() => {
    player?.destroy();
    document.body.replaceChildren();
  });
  const open = (start?: ThingId): Player => {
    asked = [];
    const host = document.createElement('div');
    document.body.append(host);
    player = createPlayer(host, {
      page: pageOf(...SHOP),
      start,
      screens(name) {
        asked.push(name);
        return Object.assign(document.createElement('p'), { textContent: `real ${name}` });
      },
    });
    return player;
  };
  const shown = (): (string | undefined)[] =>
    all('.meguri-play svg [data-thing]').map((node) => node.dataset['thing']);

  test('a press on the place goes to the next screen, and back again', async () => {
    const { now, back, canGoBack, restart, moves, go } = open();
    expect([now()?.name, canGoBack()]).toEqual(['shop', false]);
    expect(shown()).toEqual(['buy']);
    one('.meguri-play button[aria-label="buy"]').click();
    await flush();
    expect(one('.meguri-play p').textContent).toBe('real cart');
    expect(document.activeElement).toBe(one('.meguri-play'));
    const [order] = moves();
    if (order === undefined) throw new Error('no move');
    go(order);
    // Without a real screen it is the shape itself
    expect([now()?.id, shown()]).toEqual(['done', ['done']]);
    back();
    expect(now()?.id).toBe('cart');
    restart();
    expect([now()?.id, canGoBack()]).toEqual(['shop', false]);
    expect(asked).toEqual(['shop', 'cart', 'cart', 'shop']);
  });
  test('a press beside the places shows where they are', () => {
    open();
    const frame = one('.meguri-play');
    one('.meguri-play p').click();
    expect(frame.dataset['shows']).toBeUndefined();
    frame.click();
    expect(frame.dataset['shows']).toBe('');
  });
  test('a place without a text is not drawn on a real screen', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const things = SHOP.with(1, { ...part('buy', 20, 300), text: [] });
    const page = pageOf(...things);
    player = createPlayer(host, { page, screens: () => document.createElement('p') });
    expect([shown(), all('.meguri-play button').length]).toEqual([[], 1]);
    player.destroy();
    player = createPlayer(host, { page });
    expect(shown()).toEqual(['shop', 'buy']);
  });
  test('begins with the screen of the shape that is chosen', () => {
    expect(open(thingId('cart')).now()?.id).toBe('cart');
  });
});

describe('scenarios', () => {
  const FLOW = JSON.stringify({
    scenarios: [
      { id: 'buy', label: 'Buy coffee' },
      { id: 'unused', label: 'Nobody goes here' },
    ],
    nodes: [
      { id: 'news', data: { label: 'News', scenarios: ['read'] } },
      { id: 'shop', data: { label: 'Shop', scenarios: ['read', 'buy'] } },
      { id: 'cart', data: { label: 'Cart', scenarios: ['buy'] } },
      { id: 'done', data: { label: 'Done', scenarios: ['buy', 'read'] } },
    ],
    edges: [
      { id: 'a', source: 'news', target: 'shop' },
      { id: 'b', source: 'shop', target: 'cart' },
      { id: 'c', source: 'cart', target: 'done' },
      { id: 'd', source: 'shop', target: 'done', data: { scenarios: ['read'] } },
    ],
  });
  const opened = async () => {
    const diagram = await readDiagram(FLOW);
    const [page] = diagram.pages;
    if (page === undefined) throw new Error('no page');
    const scene = sceneOf(page, { measure: guessed, live: false });
    return { diagram, page, scene };
  };
  test('are those that pass the page, with the names of the file', async () => {
    const { diagram, page } = await opened();
    expect(scenariosOf(diagram, page)).toEqual([
      { id: 'buy', label: 'Buy coffee' },
      { id: 'read', label: 'read' },
    ]);
  });
  test('one has only its own screens and moves', async () => {
    const { scene } = await opened();
    const { from, start } = prototypeOf(scene, 'buy');
    const next = (id: string): string[] => from(thingId(id)).map(({ to }) => to);
    expect(start()).toBe(thingId('shop'));
    // The chosen screen is on another way
    expect(start(thingId('news'))).toBe(thingId('shop'));
    expect(start(thingId('cart'))).toBe(thingId('cart'));
    // Not to `done`: both screens are on the way, and the line says that it is not
    expect(next('shop')).toEqual(['cart']);
    expect(next('news')).toEqual([]);
    expect(prototypeOf(scene).from(thingId('shop'))).toHaveLength(2);
  });
});
