/** Styles as variables while the screens are tried: what they are worth, and what a press gives them. */
import { describe, expect, test } from 'bun:test';

import { ModeId, StyleId, sure } from '../src/brands';
import { isMet, withSetting, worthOf } from '../src/play/values';
import type { Styles } from '../src/style';
import type { Check, Deed, Worth } from '../src/trigger';
import { PLAY_STYLES as STYLES } from './playSamples';

describe('a value', () => {
  test('each kind of style has one, in the mode that the drawing is in', () => {
    const night = { ...STYLES, mode: sure(ModeId, 'night') };
    expect(['ink', 'count', 'hello', 'agreed', 'gone'].map((id) => worthOf(STYLES, id))).toEqual([
      '#111111',
      2,
      'Hello',
      false,
      undefined,
    ]);
    expect(['ink', 'count', 'hello'].map((id) => worthOf(night, id))).toEqual([
      '#eeeeee',
      2,
      'Good night',
    ]);
  });
  test.each([
    [{ style: sure(StyleId, 'count'), how: 'is', than: 2 }, true],
    [{ style: sure(StyleId, 'count'), how: 'is', than: 3 }, false],
    [{ style: sure(StyleId, 'count'), how: 'isNot', than: 3 }, true],
    [{ style: sure(StyleId, 'count'), how: 'more', than: 1 }, true],
    [{ style: sure(StyleId, 'count'), how: 'more', than: 2 }, false],
    [{ style: sure(StyleId, 'count'), how: 'less', than: 3 }, true],
    [{ style: sure(StyleId, 'count'), how: 'less', than: 2 }, false],
    [{ style: sure(StyleId, 'agreed'), how: 'is', than: false }, true],
    [{ style: sure(StyleId, 'hello'), how: 'is', than: 'Hello' }, true],
    // Words have no more and less
    [{ style: sure(StyleId, 'hello'), how: 'more', than: 'A' }, false],
    // Another kind than it was
    [{ style: sure(StyleId, 'count'), how: 'is', than: '2' }, false],
    [{ style: sure(StyleId, 'gone'), how: 'is', than: 'x' }, true],
  ] as const satisfies [Check, boolean][])('%p: %p', (check, met) => {
    expect(isMet(STYLES, check)).toBe(met);
  });
  test('without a check it always holds', () => {
    expect(isMet(STYLES, undefined)).toBe(true);
  });
  test('it can be set, added to and turned', () => {
    const then = (...deeds: Exclude<Deed, { does: 'back' | 'film' }>[]): Styles =>
      deeds.reduce(withSetting, STYLES);
    expect(worthOf(then({ does: 'set', style: sure(StyleId, 'hello'), to: 'Hi' }), 'hello')).toBe(
      'Hi',
    );
    expect(worthOf(then({ does: 'set', style: sure(StyleId, 'ink'), to: '#ff0000' }), 'ink')).toBe(
      '#ff0000',
    );
    expect(worthOf(then({ does: 'add', style: sure(StyleId, 'count'), by: 3 }), 'count')).toBe(5);
    const turn = { does: 'turn', style: sure(StyleId, 'agreed') } as const;
    expect(worthOf(then(turn), 'agreed')).toBe(true);
    expect(worthOf(then(turn, turn), 'agreed')).toBe(false);
  });
  test('it can be worked out, as long as the kind stays', () => {
    const then = (style: StyleId, term: string): Worth | undefined =>
      worthOf(withSetting(STYLES, { does: 'work', style, term }), style);
    expect(then(sure(StyleId, 'count'), '({count} + 1) * 2')).toBe(6);
    expect(then(sure(StyleId, 'count'), '{count} - 5')).toBe(0);
    expect(then(sure(StyleId, 'hello'), '{hello} + " " + {count}')).toBe('Hello 2');
    expect(then(sure(StyleId, 'agreed'), '{count} > 1')).toBe(true);
    expect(then(sure(StyleId, 'ink'), '"#22" + "3344"')).toBe('#223344');
    // Each of these leaves it as it was
    expect(then(sure(StyleId, 'ink'), '{hello}')).toBe('#111111');
    expect(then(sure(StyleId, 'count'), '{hello}')).toBe(2);
    expect(then(sure(StyleId, 'count'), '{gone} + 1')).toBe(2);
    expect(then(sure(StyleId, 'count'), '1 +')).toBe(2);
  });
  test('a condition holds as it is written, and one that is none always does', () => {
    const met = (term: string): boolean => isMet(STYLES, { term });
    expect([met('{count} > 1 and not {agreed}'), met('{count} > 2 or {agreed}')]).toEqual([
      true,
      false,
    ]);
    expect([met('{gone} == 1'), met('{count} >'), met('{count}')]).toEqual([true, true, true]);
  });
  test('a sum has no more digits than its parts', () => {
    const tenth = {
      ...STYLES,
      lengths: [{ id: sure(StyleId, 'count'), name: 'Count', length: 0.1 }],
    };
    const sum = withSetting(tenth, { does: 'add', style: sure(StyleId, 'count'), by: 0.2 });
    expect(worthOf(sum, 'count')).toBe(0.3);
  });
  test('a length is never less than none', () => {
    expect(
      worthOf(withSetting(STYLES, { does: 'add', style: sure(StyleId, 'count'), by: -9 }), 'count'),
    ).toBe(0);
  });
  test('in a mode it is changed for that one', () => {
    const night = { ...STYLES, mode: sure(ModeId, 'night') };
    const said = withSetting(night, {
      does: 'set',
      style: sure(StyleId, 'hello'),
      to: 'Sleep well',
    });
    expect(worthOf(said, 'hello')).toBe('Sleep well');
    expect(worthOf({ ...said, mode: undefined }, 'hello')).toBe('Hello');
  });
  test.each([
    { does: 'set', style: sure(StyleId, 'count'), to: 'many' },
    { does: 'set', style: sure(StyleId, 'count'), to: 2 },
    { does: 'set', style: sure(StyleId, 'gone'), to: 2 },
    { does: 'add', style: sure(StyleId, 'hello'), by: 1 },
    { does: 'turn', style: sure(StyleId, 'count') },
    { does: 'mode', mode: sure(ModeId, 'gone') },
    { does: 'mode', mode: undefined },
  ] as const)('%p changes nothing', (deed) => {
    expect(withSetting(STYLES, deed)).toBe(STYLES);
  });
});
