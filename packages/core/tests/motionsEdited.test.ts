/** The page in the middle of the motions of its shapes, and the edits of it there. */
import { describe, expect, test } from 'bun:test';

import type { Line, Shape, Thing } from '../src/model';
import type { Motion } from '../src/motion';
import { drawnFrom, movingOn, pageAt, pageBy } from '../src/shapes/motions';
import { thingId, thingIds } from './ids';
import { line, pageOf, part, shape } from './playSamples';

const slide: Motion = {
  length: 1000,
  keys: {
    x: [
      { at: 200, to: 0 },
      { at: 600, to: 100, ease: 'even' },
    ],
  },
};
const shapeIn = ({ things }: { things: readonly Thing[] }, id: string): Shape => {
  const found = things.find((thing) => thing.id === id);
  if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
  return found;
};

describe('the page in the middle of it', () => {
  const still = (more: Motion['keys']): Motion => ({ length: 1000, keys: more });
  const only = (to: number) => [{ at: 0, to }];
  test('is the same one where nothing moves, or not at that time', () => {
    const page = pageOf(part('a', 0, 0));
    expect(pageAt(page, 500)).toBe(page);
    expect(movingOn(page)).toEqual([]);
    const later = pageOf({ ...part('a', 0, 0), motion: slide });
    expect(pageAt(later, 100)).toBe(later);
    expect(pageBy(later, () => undefined)).toBe(later);
    expect(shapeIn(pageAt(later, 400), 'a').box.x).toBe(50);
  });
  test('a shape grows around its middle, and turns and fades beside what it has', () => {
    const motion = still({ scale: only(2), turn: only(30), opacity: only(0.5), y: only(-10) });
    const one = { ...part('a', 100, 100), rotation: 15, motion };
    const page = pageOf({ ...one, look: { ...one.look, opacity: 0.8 } });
    const now = shapeIn(pageAt(page, 0), 'a');
    expect(now.box).toEqual({ x: 60, y: 75, width: 160, height: 60 });
    expect(now.rotation).toBe(45);
    expect(now.look.opacity).toBeCloseTo(0.4);
    expect(now.textLook.size).toBe(one.textLook.size * 2);
  });
  test('what lies in it goes along, with a motion of its own', () => {
    const inner = {
      ...part('in', 10, 10),
      parent: thingId('box'),
      motion: still({ x: only(5), scale: only(3), opacity: only(0.5) }),
    };
    const tied: Line = {
      ...line('in', 'in', { id: thingId('way') }),
      parent: thingId('box'),
      from: { thing: undefined, at: undefined, point: { x: 1, y: 2 } },
      via: [{ x: 3, y: 4 }],
    };
    const box = shape(thingId('box'), 0, {
      container: true,
      motion: still({ scale: only(2), opacity: only(0.5) }),
    });
    const page = pageAt(pageOf(box, inner, tied, part('out', 500, 0)), 0);
    expect(shapeIn(page, 'box').box).toEqual({ x: -100, y: -200, width: 400, height: 800 });
    // (10 + 5) × 2 is its corner, and 80 × 2 grows to 80 × 6 around the middle
    expect(shapeIn(page, 'in').box).toEqual({ x: -130, y: -40, width: 480, height: 180 });
    expect(shapeIn(page, 'in').look.opacity).toBe(0.25);
    expect(page.things.find(({ id }) => id === 'way')).toMatchObject({
      from: { point: { x: 2, y: 4 } },
      via: [{ x: 6, y: 8 }],
      look: { opacity: 0.5 },
    });
    expect(shapeIn(page, 'out').box.x).toBe(500);
  });

  describe('an edit of it', () => {
    const motion = still({ x: only(30), scale: only(2), turn: only(90), opacity: only(0.5) });
    const drawn = pageOf({ ...part('a', 100, 100), motion }, part('b', 300, 0));
    const at = pageAt(drawn, 0);
    const edited = (change: (one: Shape) => Shape, records = false, id = 'a') => {
      const things = at.things.map((thing) =>
        thing.id === id && thing.kind === 'shape' ? change(thing) : thing,
      );
      return drawnFrom({ drawn, seen: at, time: 0, next: { ...at, things }, records });
    };
    test('that changes nothing gives the page as it is drawn', () => {
      expect(drawnFrom({ drawn, seen: at, time: 0, next: at, records: true })).toBe(drawn);
      const same = edited((one) => ({ ...one }));
      expect(shapeIn(same, 'a')).toEqual(shapeIn(drawn, 'a'));
      expect(same.things[2]).toBe(drawn.things[2]);
    });
    test('counts for all of the time, and leaves the motion', () => {
      const moved = edited((one) => ({ ...one, box: { ...one.box, x: one.box.x + 7 } }));
      expect(shapeIn(moved, 'a').box).toEqual({ x: 107, y: 100, width: 80, height: 30 });
      expect(shapeIn(moved, 'a').motion).toBe(motion);
      const wider = edited((one) => ({ ...one, box: { ...one.box, width: 200 } }));
      // The left side stays where it was seen
      expect(shapeIn(wider, 'a').box).toEqual({ x: 110, y: 100, width: 100, height: 30 });
      expect(pageAt(wider, 0).things[1]).toMatchObject({ box: { x: shapeIn(at, 'a').box.x } });
      const other = edited((one) => ({
        ...one,
        rotation: 100,
        look: { ...one.look, opacity: 0.25, strokeWidth: 6, fill: '#ff0000' },
      }));
      expect(shapeIn(other, 'a')).toMatchObject({
        rotation: 10,
        look: { opacity: 0.5, strokeWidth: 3, fill: '#ff0000' },
      });
    });
    test('becomes keys while it is recorded', () => {
      const moved = edited(
        (one) => ({
          ...one,
          box: { ...one.box, x: one.box.x + 7, y: one.box.y - 3 },
          rotation: 100,
          look: { ...one.look, opacity: 0.25 },
        }),
        true,
      );
      const now = shapeIn(moved, 'a');
      expect(now).toMatchObject({ box: { x: 100, y: 100 }, rotation: 0, look: { opacity: 1 } });
      expect(now.motion?.keys).toEqual({
        x: only(37),
        y: only(-3),
        scale: only(2),
        turn: only(100),
        opacity: only(0.25),
      });
      expect(pageAt(moved, 0).things[1]).toMatchObject({
        box: { x: at.things[1] && shapeIn(at, 'a').box.x + 7 },
      });
    });
    test('gives a shape a motion that had none, and leaves its size to all of the time', () => {
      const moved = edited((one) => ({ ...one, box: { ...one.box, x: 340 } }), true, 'b');
      expect(shapeIn(moved, 'b')).toMatchObject({
        box: { x: 300 },
        motion: { length: 1000, keys: { x: [{ at: 0, to: 40 }] } },
      });
      const wide = edited((one) => ({ ...one, box: { ...one.box, width: 200 } }), true, 'b');
      expect(shapeIn(wide, 'b')).toMatchObject({ box: { x: 300, width: 200 } });
      expect(shapeIn(wide, 'b').motion).toBeUndefined();
    });
    test('takes in what is new, and forgets what is gone', () => {
      const things = [...at.things.filter(({ id }) => id !== 'b'), part('c', 5, 5)];
      const next = drawnFrom({ drawn, seen: at, time: 0, next: { ...at, things }, records: false });
      expect(next.things.map(({ id }) => id)).toEqual(thingIds('layer', 'a', 'c'));
      expect(shapeIn(next, 'a')).toBe(shapeIn(drawn, 'a'));
    });
    test('one that cannot be seen keeps its own opacity', () => {
      const unseen = pageOf({ ...part('a', 0, 0), motion: still({ opacity: only(0) }) });
      const now = pageAt(unseen, 0);
      const things = now.things.map((thing): Thing =>
        thing.kind === 'shape' ? { ...thing, look: { ...thing.look, fill: '#00ff00' } } : thing,
      );
      const next = drawnFrom({
        drawn: unseen,
        seen: now,
        time: 0,
        next: { ...now, things },
        records: true,
      });
      expect(shapeIn(next, 'a')).toMatchObject({ look: { opacity: 1, fill: '#00ff00' } });
      expect(shapeIn(next, 'a').motion?.keys).toEqual({ opacity: only(0) });
    });
  });
});
