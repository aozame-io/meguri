/** Activity diagrams of PlantUML as diagrams. */
import { describe, expect, test } from 'bun:test';

import { joins, named, shapes, uml } from './writtenThings';

describe('activities', () => {
  test('questions, and what comes after them', () => {
    const text = uml(`start
      :one;
      if (sure?) then (yes)
        :two
        lines;
      elseif (maybe?) then (so)
        #pink:three|
      else (no)
        stop
      endif
      -> on;
      :four;`);
    expect(joins(text)).toEqual([
      ' [] one',
      'one [] sure?',
      'sure? [yes] two\nlines',
      'sure? [] maybe?',
      'maybe? [so] three',
      'maybe? [no] ',
      'two\nlines [on] four',
      'three [on] four',
    ]);
    expect(named(shapes(text), 'three').shape).toBe('process');
  });
  test('loops go back, and out', () => {
    const text = uml(`:a;
      while (more?) is (yes)
        :b;
        if (enough?) then (yes)
          break
        endif
      endwhile (no)
      repeat
        :c;
        backward :wait;
      repeat while (again?) is (yes) not (no)
      :d;`);
    expect(joins(text)).toEqual([
      'a [] more?',
      'more? [yes] b',
      'b [] enough?',
      'enough? [] more?',
      'more? [no] c',
      'enough? [yes] c',
      'c [] again?',
      'again? [yes] wait',
      'wait [] c',
      'again? [no] d',
    ]);
  });
  test('ways side by side, and one of many', () => {
    const text = uml(`fork
      :a;
      fork again
      :b;
      end fork
      switch (which?)
      case (one)
      :c;
      case (two)
      :d;
      endswitch
      :e;`);
    expect(joins(text)).toEqual([
      ' [] a',
      ' [] b',
      'a [] ',
      'b [] ',
      ' [] which?',
      'which? [one] c',
      'which? [two] d',
      'c [] e',
      'd [] e',
    ]);
  });
  test('lanes stand side by side, and the flow goes down through them', () => {
    const all = shapes(uml('|Us|\n:a;\n|#pink|You|\n:b;\n|Us|\n:c;'));
    const [us, you] = [named(all, 'Us'), named(all, 'You')];
    expect(us.box.height).toBe(you.box.height);
    expect(you.box.x).toBe(us.box.x + us.box.width);
    const [a, b, c] = ['a', 'b', 'c'].map((text) => named(all, text));
    expect([a?.parent, b?.parent, c?.parent]).toEqual([us.id, you.id, us.id]);
    expect(a?.box.y).toBeLessThan(b?.box.y ?? 0);
    expect(b?.box.y).toBeLessThan(c?.box.y ?? 0);
  });
});
