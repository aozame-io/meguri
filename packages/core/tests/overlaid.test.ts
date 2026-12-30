/** What a step of a drag is made of: lists and maps that differ in a little from those before. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import type { ThingId } from '../src/brands';
import { newShape } from '../src/file/fresh';
import type { Thing } from '../src/model';
import { Overlaid } from '../src/shapes/overlaid';
import { familyOf } from '../src/shapes/place';
import { changedBetween, linesAt, placesOf, withChanged } from '../src/shapes/things';
import { thingId } from './ids';

test('a map over another one is in every way like a copy of it', () => {
  const does = tuple(constantFrom('set', 'delete', 'over'), nat(200), nat(9));
  void assert(
    property(nat(150), array(does, { maxLength: 300 }), (size, steps) => {
      let real = new Map(Array.from({ length: size }, (_, i) => [i, i]));
      let over = new Overlaid(real);
      real = new Map(real);
      steps.forEach(([what, key, value]) => {
        if (what === 'over') over = new Overlaid(over);
        else if (what === 'set') expect(over.set(key, value).get(key)).toBe(value);
        else expect(over.delete(key)).toBe(real.has(key));
        if (what === 'set') real.set(key, value);
        if (what === 'delete') real.delete(key);
      });
      expect([...over]).toEqual([...real]);
      expect([...over.keys()]).toEqual([...real.keys()]);
      expect([...over.values()]).toEqual([...real.values()]);
      expect(over.size).toBe(real.size);
      Array.from({ length: 201 }, (_, key) => key).forEach((key) => {
        expect(over.has(key)).toBe(real.has(key));
        expect(over.get(key)).toBe(real.get(key));
      });
    }),
  );
});

describe('a list of things made from another', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const shape = (id: ThingId, parent?: string): Thing => ({
    ...newShape('rectangle', thingId(parent ?? '1'), box),
    id,
  });
  const things = Array.from({ length: 600 }, (_, i) => shape(thingId(String(i)), String(i % 7)));
  const other = (i: number, name: string): [number, Thing] => {
    const thing = things[i] ?? shape(thingId(String(i)));
    return [i, { ...thing, tooltip: name }];
  };

  test('knows where it differs from it, and from others made from the same', () => {
    const one = withChanged(things, new Map([other(3, 'a')]));
    const two = withChanged(things, new Map([other(5, 'b')]));
    const three = withChanged(one, new Map([other(9, 'c')]));
    expect(changedBetween(things, one)).toEqual([3]);
    expect(changedBetween(one, two)?.toSorted()).toEqual([3, 5]);
    expect(changedBetween(one, three)).toEqual([9]);
    expect(changedBetween(one, [...one])).toBeUndefined();
  });
  test('has the family that it would have by itself', () => {
    const one = withChanged(things, new Map([other(3, 'a'), other(10, 'b')]));
    const [known, whole] = [familyOf(one), familyOf([...one])];
    expect([...known.byId]).toEqual([...whole.byId]);
    expect([...known.within]).toEqual([...whole.within]);
  });
  test('is one of its own once much of it is another', () => {
    const many = withChanged(things, new Map(things.map((_, i) => other(i, 'x'))));
    expect(changedBetween(things, many)).toBeUndefined();
    expect(familyOf(many).byId.get('4')?.tooltip).toBe('x');
  });
  test('finds all of several things with one id, and no lines where there are none', () => {
    const twice = [shape(thingId('a')), shape(thingId('b')), shape(thingId('a'))];
    expect([...placesOf(twice, ['a'])]).toEqual([0, 2]);
    expect(linesAt(twice, ['a']).size).toBe(0);
  });
});
