/** Shapes that move by themselves: the numbers, the files, and the page in the middle of it. */
import { describe, expect, test } from 'bun:test';

import { motionRules } from '../src/draw/motionRules';
import { reelOf } from '../src/draw/moving';
import { drawSvg } from '../src/draw/svg';
import { eased, NAMED_EASES } from '../src/ease';
import { readOwn } from '../src/file/ownRead';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { newDiagram, type Diagram, type Shape, type Thing } from '../src/model';
import {
  clockOf,
  isOver,
  MOTION_KINDS,
  motionLike,
  movedAt,
  REST,
  roundOf,
  soundMotion,
  valueAt,
  withKey,
  type Motion,
} from '../src/motion';
import { thingIds } from './ids';
import { pageOf, part } from './playSamples';

const slide: Motion = {
  length: 1000,
  keys: {
    x: [
      { at: 200, to: 0 },
      { at: 600, to: 100, ease: 'even' },
    ],
  },
};
const diagramOf = (...things: Thing[]): Diagram => ({
  ...newDiagram(),
  pages: [pageOf(...things)],
});
const motionsIn = ({ pages }: Diagram): (Motion | undefined)[] =>
  pages.flatMap(({ things }) =>
    things.flatMap((one) => (one.kind === 'shape' ? [one.motion] : [])),
  );

describe('the clock', () => {
  test('once stays at the end, again begins anew, and back turns around', () => {
    const times = [-5, 0, 400, 1000, 1300, 2100];
    const at = (again: Motion['again']) => times.map((time) => clockOf({ ...slide, again }, time));
    expect(at(undefined)).toEqual([0, 0, 400, 1000, 1000, 1000]);
    expect(at('loop')).toEqual([0, 0, 400, 0, 300, 100]);
    expect(at('back')).toEqual([0, 0, 400, 1000, 700, 100]);
  });
  test('every ease begins at 0 and ends at 1, and only the spring goes too far', () => {
    NAMED_EASES.forEach((ease) => {
      const way = Array.from({ length: 101 }, (_, i) => eased(ease, i / 100));
      expect([way[0], way.at(-1)]).toEqual([0, 1]);
      expect(Math.max(...way) > 1).toBe(ease === 'spring');
      expect(Math.min(...way)).toBe(0);
    });
    // As browsers have them
    expect(eased('both', 0.5)).toBeCloseTo(0.5, 4);
    expect(eased('out', 0.5)).toBeCloseTo(0.6846, 3);
    expect(eased('in', 0.5)).toBeCloseTo(0.3154, 3);
    expect([eased('even', -1), eased('even', 0.3), eased('in', 2)]).toEqual([0, 0.3, 1]);
  });
  test('nothing changes before the first key and after the last', () => {
    const at = (clock: number): number => valueAt('x', slide.keys.x, clock);
    expect([0, 200, 400, 600, 1000].map(at)).toEqual([0, 0, 50, 100, 100]);
    expect(valueAt('scale', undefined, 5)).toBe(1);
    expect(valueAt('opacity', [], 5)).toBe(1);
  });
  test('what never ends has no last picture', () => {
    expect(movedAt(slide, Infinity)).toEqual({ ...REST, x: 100 });
    expect(movedAt({ ...slide, again: 'loop' }, Infinity)).toEqual(REST);
  });
  test('how long all of them take together', () => {
    const lasting = (length: number, again?: Motion['again']): Motion => ({
      ...slide,
      length,
      again,
    });
    expect(roundOf([])).toBe(0);
    expect(roundOf([lasting(500), lasting(800)])).toBe(800);
    expect(roundOf([lasting(400, 'loop'), lasting(300, 'back')])).toBe(1200);
    expect(isOver([lasting(500), lasting(800)], 799)).toBe(false);
    expect(isOver([lasting(500), lasting(800)], 800)).toBe(true);
    expect(isOver([lasting(500, 'loop')], 1e9)).toBe(false);
  });
});

describe('the keys', () => {
  test('are put in order and within what can be drawn, each time once', () => {
    const sound = soundMotion({
      length: 1000.4,
      again: 'loop',
      keys: {
        opacity: [
          { at: 5000, to: 7 },
          { at: -3, to: -1 },
        ],
        scale: [{ at: 0, to: 0 }],
        x: [
          { at: 10, to: 1 },
          { at: 10.2, to: 2 + 4e-5, ease: 'in' },
        ],
        y: [],
      },
    });
    expect(sound).toEqual({
      length: 1000,
      again: 'loop',
      keys: {
        x: [{ at: 10, to: 2, ease: 'in' }],
        scale: [{ at: 0, to: 0.01 }],
        opacity: [
          { at: 0, to: 0 },
          { at: 1000, to: 1 },
        ],
      },
    });
    expect(soundMotion({ length: 1000, keys: { x: [] } })).toBeUndefined();
    expect(soundMotion({ length: 0, keys: slide.keys })?.length).toBe(50);
  });
  test('the first one that is set later begins from what is drawn', () => {
    const empty: Motion = { length: 1000, keys: {} };
    expect(withKey(empty, 'scale', { at: 300, to: 2 }).keys.scale).toEqual([
      { at: 0, to: 1 },
      { at: 300, to: 2 },
    ]);
    expect(withKey(empty, 'x', { at: 0, to: 5 }).keys.x).toEqual([{ at: 0, to: 5 }]);
    // Another value for one that is there keeps its ease
    expect(withKey(slide, 'x', { at: 600, to: 7 }).keys.x?.[1]).toEqual({
      at: 600,
      to: 7,
      ease: 'even',
    });
  });
  test('each of those that are offered can be drawn as it is, and ends as it should', () => {
    MOTION_KINDS.forEach((kind) => {
      [50, 700, 2000].forEach((length) => {
        const motion = motionLike(kind, length);
        expect(soundMotion(motion)).toEqual(motion);
        if (motion.again === undefined)
          expect(movedAt(motion, length)).toEqual(
            kind === 'vanish' ? { ...REST, opacity: 0 } : REST,
          );
      });
    });
  });
});

describe('in a file', () => {
  const motions = MOTION_KINDS.map((kind) => motionLike(kind, 1500));
  const diagram = diagramOf(
    ...motions.map((motion, i) => ({ ...part(`s${String(i)}`, i * 90, 0), motion })),
  );
  test('both forms keep every motion', async () => {
    expect(motionsIn(readOwn(JSON.parse(writeOwn(diagram))))).toEqual(motions);
    expect(motionsIn(await readDrawio(writeDrawio(diagram)))).toEqual(motions);
  });
  test('what no program of ours wrote is left out, and the rest stays', async () => {
    const styled = async (word: string): Promise<Motion | undefined> => {
      const text = writeDrawio(diagramOf({ ...part('a', 0, 0), motion: slide }));
      const read = await readDrawio(text.replace(/meguriMotion=[^;]*;/u, `meguriMotion=${word};`));
      return motionsIn(read)[0];
    };
    expect(await styled('1000|x 200:0 600:100:even')).toEqual(slide);
    expect(await styled('1000 often|x 0:1:never 5 :: a:b 9:|z 0:1')).toEqual({
      length: 1000,
      keys: { x: [{ at: 0, to: 1 }] },
    });
    expect(await styled('soon|x 0:1')).toBeUndefined();
    expect(await styled('1000')).toBeUndefined();
  });
  test('our own form says what is wrong', () => {
    const withMotion = (motion: unknown): string => {
      const own = JSON.parse(writeOwn(diagramOf(part('a', 0, 0)))) as {
        pages: { things: object[] }[];
      };
      const [layer = {}, first = {}] = own.pages[0]?.things ?? [];
      return JSON.stringify({
        ...own,
        pages: [{ ...own.pages[0], things: [layer, { ...first, motion }] }],
      });
    };
    const read = (motion: unknown) => () => readOwn(JSON.parse(withMotion(motion)));
    expect(read({ length: 100, keys: { x: [{ at: 0, to: 1 }] } })).not.toThrow();
    expect(read({ length: 100, keys: {} })).toThrow('at least one key');
    expect(read({ length: 'long', keys: {} })).toThrow('length');
    expect(read({ length: 100, again: 'never', keys: { x: [{ at: 0, to: 1 }] } })).toThrow('again');
    expect(read({ length: 100, keys: { x: [{ at: 0 }] } })).toThrow('to');
  });
});

describe('as a picture', () => {
  const moving = diagramOf({ ...part('a', 0, 0), motion: slide }, part('b', 0, 100));
  test('an SVG shows the time that is asked for, and the part that is asked for', () => {
    const at = (time?: number): string => drawSvg(moving, { time, margin: 0 });
    expect(at()).toBe(at(0));
    expect(at(600)).not.toBe(at(0));
    const area = { x: -5, y: -5, width: 50, height: 60 };
    expect(drawSvg(moving, { area })).toContain('viewBox="-5 -5 50 60"');
  });
  test('all pictures of a GIF are as large as what is seen on any of them', () => {
    const { time, count, at } = reelOf(moving, { margin: 0 });
    // One second, and one more in which it can be looked at
    expect([time, count]).toEqual([2000, 40]);
    const boxes = Array.from({ length: count }, (_, i) => /viewBox="([^"]*)"/u.exec(at(i))?.[1]);
    expect(new Set(boxes).size).toBe(1);
    const width = Number(boxes[0]?.split(' ')[2]);
    expect(width).toBeGreaterThanOrEqual(180);
    expect(at(0)).not.toBe(at(8));
    expect(at(20)).toBe(at(39));
  });
  test('one that goes on begins again without a stop, and is not endless', () => {
    const like = (length: number, again: Motion['again']) =>
      reelOf(diagramOf({ ...part('a', 0, 0), motion: { ...slide, length, again } })).time;
    expect(like(1000, 'loop')).toBe(1000);
    expect(like(1000, 'back')).toBe(2000);
    expect(like(60_000, 'loop')).toBe(20_000);
    expect(
      reelOf(diagramOf({ ...part('a', 0, 0), motion: { ...slide, length: 60_000 } })).count,
    ).toBe(200);
  });
  test('only what is drawn counts', () => {
    expect(reelOf(moving, { only: thingIds('b') }).count).toBe(1);
    expect(reelOf(moving, { only: thingIds('a') }).count).toBe(40);
    expect(reelOf(diagramOf(part('a', 0, 0))).count).toBe(1);
  });
});

describe('as CSS', () => {
  const css = (motion: Motion, more: Partial<Shape> = {}): string =>
    motionRules({ ...part('a', 0, 0), motion, ...more });
  test('nothing for what does not move', () => {
    expect(motionRules(part('a', 0, 0))).toBe('');
  });
  test('each property has times of its own, and the ease of the key that comes', () => {
    expect(css(motionLike('grow', 1000), { name: 'Big Button!' })).toBe(
      [
        'animation: big-button-scale 1s both, big-button-opacity 1s both;',
        '@keyframes big-button-scale {',
        '  0% { scale: 0.5; animation-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1); }',
        '  60% { scale: 1; }',
        '  100% { scale: 1; }',
        '}',
        '@keyframes big-button-opacity {',
        '  0% { opacity: 0; animation-timing-function: ease-out; }',
        '  60% { opacity: 1; }',
        '  100% { opacity: 1; }',
        '}',
      ].join('\n'),
    );
  });
  test('it goes on, or back, as in the drawing', () => {
    expect(css(motionLike('turn', 500))).toContain('animation: motion-rotate 0.5s infinite both;');
    expect(css(motionLike('pulse', 500), { name: '2nd' })).toContain(
      'animation: motion-2nd-scale 0.5s infinite alternate both;',
    );
  });
  test('across and down are one property: in steps where they go apart', () => {
    const along = [
      { at: 0, to: 0 },
      { at: 1000, to: 100, ease: 'even' as const },
    ];
    expect(css({ length: 1000, keys: { x: along, y: along } })).toContain(
      '0% { translate: 0px 0px; animation-timing-function: linear; }\n  100% { translate: 100px 100px; }',
    );
    const apart = css({
      length: 1000,
      keys: {
        x: along,
        y: [
          { at: 0, to: 0 },
          { at: 500, to: 9 },
        ],
      },
    });
    expect(apart.match(/translate:/gu)).toHaveLength(21);
    expect(apart).toContain('50% { translate: 50px 9px;');
  });
  test('the opacity is that of the shape as well', () => {
    const { look } = part('a', 0, 0);
    expect(css(motionLike('appear', 600), { look: { ...look, opacity: 0.5 } })).toContain(
      '100% { opacity: 0.5; }',
    );
  });
});
