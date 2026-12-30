/** Components that become other variants while the screens are tried. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import type { Color } from '../src/brands';
import type { Component } from '../src/component';
import { newLine } from '../src/file/fresh';
import { endAt, richOf, type Diagram, type Shape } from '../src/model';
import { createPlayer, type Player } from '../src/play/player';
import { hasTurns } from '../src/play/turning';
import { thingId } from './ids';
import { drawing, made } from './stackSamples';

setupDom();

let player: Player | undefined;
afterEach(() => {
  player?.destroy();
  document.body.replaceChildren();
});

const at = (id: string, [x, y]: readonly [number, number], more: Partial<Shape>): Shape =>
  made(thingId(id), [40, 20], {
    parent: thingId('layer'),
    box: { x, y, width: 40, height: 20 },
    ...more,
  });
const variant = (kind: string, more: Partial<Component>) => ({
  component: { name: 'Switch', set: thingId('s'), kind, ...more },
});
const { look } = made(thingId('look'), [1, 1], { parent: thingId('layer') });
const filled = (fill: Color): Partial<Shape> => ({ look: { ...look, fill } });
const OFF = at('off', [0, 0], {
  ...variant('Off', { press: thingId('on'), hover: thingId('near') }),
  ...filled('#aaaaaa'),
});
const ON = at('on', [0, 40], {
  ...variant('On', { press: thingId('off') }),
  ...filled('#00ff00'),
});
const NEAR = at('near', [0, 80], { ...variant('Near', {}), ...filled('#bbbbbb') });
const screen = (id: string, x: number): Shape =>
  made(thingId(id), [200, 300], {
    parent: thingId('layer'),
    box: { x, y: 0, width: 200, height: 300 },
    text: richOf(id),
  });
const flow = (): Diagram =>
  drawing([
    OFF,
    ON,
    NEAR,
    screen('first', 100),
    at('one', [120, 20], { copyOf: thingId('off'), ...filled('#aaaaaa') }),
    at('two', [120, 60], { copyOf: thingId('off'), ...filled('#aaaaaa') }),
    screen('last', 400),
    {
      ...newLine(thingId('layer'), endAt(thingId('first')), endAt(thingId('last')), 'straight'),
      id: thingId('go'),
    },
  ]);

let changes = 0;
function open(diagram: Diagram): Player {
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  changes = 0;
  const host = document.createElement('div');
  document.body.append(host);
  player = createPlayer(host, {
    diagram,
    page,
    onChange() {
      changes += 1;
    },
  });
  return player;
}
const frame = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.meguri-play');
  if (found === null) throw new Error('no screen');
  return found;
};
const places = (): HTMLButtonElement[] => [...frame().querySelectorAll('button')];
const labels = () => places().map((place) => place.getAttribute('aria-label'));
const colorOf = (id: string): string =>
  /#(?:[0-9a-f]{6})/u.exec(frame().querySelector(`[data-thing="${id}"]`)?.outerHTML ?? '')?.[0] ??
  '';
/** The pointer at a place of the screen, which is as large as it is drawn. */
function point(x: number, y: number, pointerType = 'mouse'): void {
  frame().getBoundingClientRect = () => new DOMRect(10, 10, 200, 300);
  const init = { clientX: x + 10, clientY: y + 10, pointerType, bubbles: true };
  frame().dispatchEvent(new PointerEvent('pointermove', init));
}

test('a press makes one copy another variant, which stays when the screens change', async () => {
  const { now, moves, go, back, canRestart, restart } = open(flow());
  expect([now()?.id, labels(), canRestart()]).toEqual([
    'first',
    ['Switch Off', 'Switch Off'],
    false,
  ]);
  places()[0]?.focus();
  places()[0]?.click();
  await flush();
  expect([colorOf('one'), colorOf('two'), changes]).toEqual(['#00ff00', '#aaaaaa', 1]);
  expect(labels()).toEqual(['Switch On', 'Switch Off']);
  expect(document.activeElement).toBe(places()[0] ?? null);
  const [next] = moves();
  if (next === undefined) throw new Error('no move');
  go(next);
  expect([now()?.id, labels()]).toEqual(['last', []]);
  back();
  expect([colorOf('one'), canRestart()]).toEqual(['#00ff00', true]);
  places()[0]?.click();
  expect(colorOf('one')).toBe('#aaaaaa');
  places()[1]?.click();
  restart();
  expect([colorOf('two'), canRestart()]).toEqual(['#aaaaaa', false]);
});
test('the pointer makes one another variant while it is there, and a press goes on from it', () => {
  open(flow());
  point(30, 30);
  expect([colorOf('one'), colorOf('two'), changes]).toEqual(['#bbbbbb', '#aaaaaa', 0]);
  places()[0]?.click();
  expect(colorOf('one')).toBe('#00ff00');
  point(30, 70);
  expect([colorOf('one'), colorOf('two')]).toEqual(['#00ff00', '#bbbbbb']);
  frame().dispatchEvent(new PointerEvent('pointerleave'));
  expect(colorOf('two')).toBe('#aaaaaa');
  point(30, 70, 'touch');
  expect(colorOf('two')).toBe('#aaaaaa');
});
test('a component on a screen does the same as its copies, and one in a copy has its own state', () => {
  const card = made(thingId('card'), [100, 100], {
    parent: thingId('layer'),
    container: true,
    box: { x: 120, y: 100, width: 100, height: 100 },
    component: { name: 'Card' },
  });
  const inCard = at('own', [10, 10], {
    parent: thingId('card'),
    copyOf: thingId('off'),
    ...filled('#aaaaaa'),
  });
  const copy = {
    ...card,
    id: thingId('copy'),
    component: undefined,
    copyOf: thingId('card'),
    box: { ...card.box, y: 20 },
  };
  const part = {
    ...inCard,
    id: thingId('part'),
    parent: thingId('copy'),
    copyOf: thingId('own'),
  };
  const main = { ...OFF, box: { ...OFF.box, x: 120, y: 260 } };
  const diagram = drawing([ON, NEAR, screen('first', 100), main, card, inCard, copy, part]);
  // Nothing leads anywhere: it begins where something can be pressed
  expect(open(diagram).now()?.id).toBe('first');
  expect(labels()).toHaveLength(3);
  places()[0]?.click();
  expect(['off', 'own', 'part'].map(colorOf)).toEqual(['#00ff00', '#aaaaaa', '#aaaaaa']);
  point(35, 35);
  places()[2]?.click();
  expect(['off', 'own', 'part'].map(colorOf)).toEqual(['#00ff00', '#aaaaaa', '#00ff00']);
});
test('only a page with something that turns can be tried for it', () => {
  const [things, still] = [flow(), drawing([screen('first', 100)])];
  const has = (diagram: Diagram): boolean[] => diagram.pages.map((page) => hasTurns(things, page));
  expect([has(things), has(still)]).toEqual([[true], [false]]);
});
