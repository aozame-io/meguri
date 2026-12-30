/**
 * Whatever hand, key or button does what, in whatever order, a drawing that is tried shows a screen that can be used:
 *
 *   hold a button, drag, press a key, go back, press beside a dialog, … → one screen in front, those behind it at rest
 *
 * Nothing here is worked out from the code: these are the rules that a prototype keeps after any press.
 */
import { afterEach, beforeEach, expect } from 'bun:test';

import {
  array,
  boolean,
  constant,
  constantFrom,
  integer,
  nat,
  oneof,
  option,
  record,
  type Arbitrary,
} from 'fast-check';

import { ModeId, StyleId, sure } from '../../packages/core/src/brands';
import type { Thing } from '../../packages/core/src/model';
import { PASSAGE_PLACES, PASSAGES, type Passage } from '../../packages/core/src/passage';
import { createPlayer, type Player } from '../../packages/core/src/play/player';
import type { Styles } from '../../packages/core/src/style';
import { HAND_CUES, type Check, type Deed, type Trigger } from '../../packages/core/src/trigger';
import {
  cancel,
  down,
  hostOf,
  key,
  move,
  up,
  withPlaces,
} from '../../packages/core/tests/handSamples';
import { thingId } from '../../packages/core/tests/ids';
import { all, line, pageOf, shape } from '../../packages/core/tests/playSamples';
import { setupDom } from '../dom';
import { oracle } from './oracle';

setupDom();
let restore: (() => void) | undefined;
beforeEach(() => {
  restore = withPlaces();
});
afterEach(() => {
  restore?.();
});

const SCREENS = 4;
/** On each screen: two places to press, one of them on the other. */
const PARTS = ['large', 'small'] as const;
type Way = {
  from: number;
  part: 'large' | 'small' | undefined;
  to: number;
  trigger: Trigger | undefined;
  passage: Passage | undefined;
  when: Check | undefined;
};
type Act = { does: (typeof ACTS)[number]; x: number; y: number; which: number };
const ACTS = [
  'move',
  'down',
  'up',
  'cancel',
  'click',
  'key',
  'back',
  'go',
  'beside',
  'restart',
] as const;
type Made = { ways: Way[]; deeds: Deed[][]; acts: Act[] };
const STYLES: Styles = {
  colors: [],
  texts: [],
  lengths: [{ id: sure(StyleId, 'count'), name: 'Count', length: 1 }],
  words: [{ id: sure(StyleId, 'said'), name: 'Said', words: 'small' }],
  switches: [
    {
      id: sure(StyleId, 'on'),
      name: 'On',
      on: true,
      modes: { [sure(ModeId, 'night')]: { on: false } },
    },
  ],
  modes: [{ id: sure(ModeId, 'night'), name: 'Night' }],
};

const trigger: Arbitrary<Trigger> = oneof(
  constantFrom(...HAND_CUES).map((on): Trigger => ({ on })),
  constantFrom('a', 'Enter').map((name): Trigger => ({ on: 'key', key: name })),
  constant<Trigger>({ on: 'wait', time: 60_000 }),
);
const passage: Arbitrary<Passage> = record({
  as: constantFrom(...PASSAGES),
  side: option(constantFrom(...PASSAGE_PLACES), { nil: undefined }),
  time: constant(0),
  keeps: boolean(),
});
const when: Arbitrary<Check | undefined> = option(
  constantFrom<Check[]>(
    { style: sure(StyleId, 'count'), how: 'more', than: 2 },
    { style: sure(StyleId, 'count'), how: 'less', than: 2 },
    { style: sure(StyleId, 'on'), how: 'is', than: true },
    { style: sure(StyleId, 'said'), how: 'isNot', than: 'small' },
  ),
  { nil: undefined },
);
const deed: Arbitrary<Deed> = record({
  does: constantFrom<Deed[]>(
    { does: 'back' },
    { does: 'add', style: sure(StyleId, 'count'), by: 1 },
    { does: 'add', style: sure(StyleId, 'count'), by: -1 },
    { does: 'set', style: sure(StyleId, 'said'), to: '' },
    { does: 'set', style: sure(StyleId, 'said'), to: 'small' },
    { does: 'turn', style: sure(StyleId, 'on') },
    { does: 'mode', mode: sure(ModeId, 'night') },
    { does: 'mode', mode: undefined },
  ),
  trigger: option(trigger, { nil: undefined }),
  when,
}).chain(({ does, ...own }) => constantFrom<Deed>({ ...does, ...own }));
const inputs: Arbitrary<Made> = record({
  ways: array(
    record({
      from: nat(SCREENS - 1),
      part: constantFrom(...PARTS, undefined),
      to: nat(SCREENS - 1),
      trigger: option(trigger, { nil: undefined }),
      passage: option(passage, { nil: undefined }),
      when,
    }),
    { minLength: 1, maxLength: 12 },
  ),
  deeds: array(array(deed, { maxLength: 3 }), { minLength: SCREENS, maxLength: SCREENS }),
  acts: array(
    record({
      does: constantFrom(...ACTS),
      x: integer({ min: -20, max: 220 }),
      y: integer({ min: -20, max: 420 }),
      which: nat(20),
    }),
    { minLength: 5, maxLength: 40 },
  ),
});

const idOf = (screen: number, part?: string): string => [`s${String(screen)}`, part ?? ''].join('');
/** Two whole screens, and two small ones that lie on others. */
const thingsOf = ({ ways, deeds }: Made): Thing[] => [
  ...deeds.flatMap((own, i): Thing[] => {
    const x = i * 400;
    const height = i < 2 ? 400 : 200;
    return [
      shape(thingId(idOf(i)), x, { box: { x, y: 0, width: 200, height } }),
      shape(thingId(idOf(i, 'large')), x, {
        box: { x: x + 20, y: 20, width: 160, height: 160 },
      }),
      shape(thingId(idOf(i, 'small')), x, {
        box: { x: x + 60, y: 60, width: 50, height: 50 },
        deeds: own,
        styled: { shown: sure(StyleId, 'on'), words: sure(StyleId, 'said') },
        text: [{ text: 'small' }],
      }),
    ];
  }),
  ...ways.map((way, i) =>
    line(idOf(way.from, way.part), idOf(way.to), {
      id: thingId(`way${String(i)}`),
      trigger: way.trigger,
      passage: way.passage,
      when: way.when,
    }),
  ),
];

const at = <T>(some: readonly T[], which: number): T | undefined => some[which % some.length];
function act(player: Player, { does, x, y, which }: Act): void {
  const doings: Record<Act['does'], () => void> = {
    move() {
      move(x, y);
    },
    down() {
      down(x, y);
    },
    up() {
      up(x, y);
    },
    cancel,
    click: () => at(all('.meguri-play:not([inert]) button'), which)?.click(),
    key() {
      key(which % 2 === 0 ? 'a' : 'Enter');
    },
    back: player.back,
    go() {
      const next = at(player.moves(), which);
      if (next !== undefined) player.go(next);
    },
    beside: () => all('.meguri-play-shade').at(-1)?.click(),
    restart: player.restart,
  };
  doings[does]();
}

oracle<Made>({
  law: 'whatever is pressed, one screen is in front, the others rest, and the way back leads to the first',
  authority: 'docs/screens.md "Screen flows"',
  inputs,
  edges: [],
  async check(made) {
    const host = hostOf();
    const page = pageOf(...thingsOf(made));
    const diagram = { pages: [page], styles: STYLES };
    const player = createPlayer(host, { diagram, page, start: thingId(idOf(0)) });
    const first = player.now()?.id;
    try {
      made.acts.forEach((one) => {
        act(player, one);
        const frames = all('.meguri-play');
        expect(frames.filter((frame) => !frame.hasAttribute('inert'))).toEqual(frames.slice(-1));
        expect(frames.at(-1)?.getAttribute('aria-label')).toBe(player.now()?.name ?? '');
        // One lies between each two of those that lie on each other
        expect(all('.meguri-play-shade')).toHaveLength(frames.length - 1);
        const placed = frames.map(({ style }) => style.transform).join(' ');
        expect(placed).not.toMatch(/NaN|Infinity/u);
      });
      up(0, 0);
      made.acts.forEach(() => {
        player.back();
      });
      expect([player.now()?.id, player.canGoBack()]).toEqual([first, false]);
      expect(all('.meguri-play')).toHaveLength(1);
    } finally {
      player.destroy();
      host.remove();
    }
    await Promise.resolve();
    expect(document.body.childElementCount).toBe(0);
  },
});
