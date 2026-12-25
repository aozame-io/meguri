import { expect, test } from 'bun:test';

import { rulesIn } from '../src/rules';

test('a style sheet becomes rules, with its names filled in', () => {
  const css = `
    @layer a, b;
    @layer b {
      .over { --ink: light-dark(#111, #eee); cursor: grab; }
      /* .gone { fill: red; } */
      .over [data-part="handle"], button:hover { stroke: var(--ink); font: 600 11px/1 system-ui; }
    }`;
  expect(rulesIn(css)).toEqual([
    { on: '.over', set: { cursor: 'grab' } },
    {
      on: '.over [data-part="handle"]',
      set: {
        stroke: 'light-dark(#111, #eee)',
        'font-weight': '600',
        'font-size': '11',
        'font-family': 'system-ui',
      },
    },
  ]);
});
