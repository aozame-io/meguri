/** Curves and springs of one's own. */
import { describe, expect, test } from 'bun:test';

import { assert, double, property, tuple } from 'fast-check';

import { bounceEase, curveEase, curveOf, eased, easeOf, easeRule, type Ease } from '../src/ease';

const way = (ease: Ease): number[] => Array.from({ length: 201 }, (_, i) => eased(ease, i / 200));

describe('what a file says', () => {
  test.each([
    ['spring', 'spring'],
    ['curve_0.3_0_0.2_1', 'curve_0.3_0_0.2_1'],
    // No time goes back, and no way goes on without an end
    ['curve_-1_-9_4_9', 'curve_0_-2_1_3'],
    ['bounce_0.5', 'bounce_0.5'],
    ['bounce_7', 'bounce_1'],
    ['bounce_0.5_1', undefined],
    ['bounce_', undefined],
    ['curve_0.3_0_0.2', undefined],
    ['curve_a_b_c_d', undefined],
    ['curve_0_0_1_Infinity', undefined],
    ['wobbly', undefined],
    [undefined, undefined],
  ])('%s', (text, ease) => expect(easeOf(text)).toBe(ease as Ease | undefined));
  test('whatever is made is read again', async () => {
    const part = double({ min: -5, max: 5, noNaN: true });
    await assert(
      property(tuple(part, part, part, part), (points) => {
        const ease = curveEase(points);
        expect(easeOf(ease)).toBe(ease);
      }),
    );
  });
});

describe('the way', () => {
  test.each([0, 0.2, 0.5, 1])('of a spring of %d ends where it should', (bounce) => {
    const all = way(bounceEase(bounce));
    expect([all[0], all.at(-1)]).toEqual([0, 1]);
    expect(all.at(-2)).toBeCloseTo(1, 1);
    // The more it bounces, the farther it goes
    expect(Math.max(...all) > 1.01).toBe(bounce > 0.1);
    expect(Math.max(...all)).toBeLessThan(2);
  });
  test('of a curve is that of the browsers', () => {
    expect(eased('curve_0.42_0_0.58_1', 0.3)).toBeCloseTo(eased('both', 0.3), 6);
    expect(Math.min(...way('curve_0.36_0_0.66_-0.56'))).toBeLessThan(0);
    expect(curveOf('curve_0.36_0_0.66_-0.56')).toEqual([0.36, 0, 0.66, -0.56]);
  });
  test('in the words of CSS', () => {
    expect(easeRule('in')).toBe('ease-in');
    expect(easeRule('curve_0.3_0_0.2_1')).toBe('cubic-bezier(0.3, 0, 0.2, 1)');
    expect(easeRule('bounce_0.5')).toMatch(/^linear\(0, .*, 1\)$/u);
  });
});
