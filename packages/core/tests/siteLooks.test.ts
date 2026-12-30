/** What CSS has no words for is taken along into a built page all the same. */
import { expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { guessed } from '../src/draw/text';
import { richOf, type Shape } from '../src/model';
import { buildSite, type Site } from '../src/site/site';
import { thingId } from './ids';
import { button, drawn, leads, screen } from './siteSamples';

const PICTURE = 'data:image/png;base64,iVBORw0KGgo=';
const siteWith = (more: Partial<Shape>): Site => {
  const thing = button('Tea', thingId('One'), 40, more);
  const site = buildSite(drawn(screen('One', 0), thing), { measure: guessed });
  if (site === undefined) throw new Error('nothing was built');
  return site;
};
const { look, textLook } = button('Tea', thingId('One'), 40);

const ODD: Readonly<Record<string, Partial<Shape['look']>>> = {
  'a picture as a fill': { paints: [{ as: 'picture', stops: [], image: PICTURE }] },
  'a line of a brush': { border: { brush: 'chalk' } },
  'a line that wavers': { border: { waver: { far: 3, often: 20 } } },
  'a line with dashes of many colors': {
    dash: [3, 3],
    border: { paints: [{ as: 'linear', stops: [{ at: 0, color: sure(Color, '#ff0000') }] }] },
  },
  'a wide line on the edge': { strokeWidth: 10 },
};
Object.entries(ODD).forEach(([name, own]) => {
  test(`${name} is a picture behind the text`, () => {
    const { html } = siteWith({ look: { ...look, ...own } });
    expect(html).toMatch(/<img class="tea-form" src="images\/tea\.svg" alt="">/u);
    expect(html).toContain('Tea');
  });
});
test('a usual line and a wide one inside are left to CSS', () => {
  [{}, { strokeWidth: 10, border: { place: 'inside' as const } }].forEach((own) => {
    expect(siteWith({ look: { ...look, ...own } }).html).not.toContain('<img');
  });
});

test('a text along a line is drawn, and still said', () => {
  const { html } = siteWith({ textLook: { ...textLook, along: 0 } });
  expect(html).toContain('alt="Tea"');
});

test('what is drawn again and again is a picture, unless something in it can be pressed', () => {
  const repeats = { how: 'rows', across: 3, down: 1, gapX: 4, gapY: 0 } as const;
  expect(siteWith({ repeats }).html).toContain('alt="Tea"');
  const pressed = buildSite(
    drawn(
      screen('One', 0),
      screen('Two', 300),
      button('Tea', thingId('One'), 40, { repeats }),
      leads('Tea', 'Two'),
    ),
    { measure: guessed },
  );
  expect(pressed?.html).toMatch(/<button[^>]*>Tea<\/button>/u);
});

test('vertical texts and those from the right keep their way, and stand where they are drawn', () => {
  const at = (more: Partial<Shape['textLook']>): string =>
    siteWith({ textLook: { ...textLook, ...more } }).css;
  const down = at({ direction: 'vertical-rl', align: 'left', valign: 'bottom' });
  ['writing-mode: vertical-rl;', 'text-align: end;', 'align-content: end;'].forEach((rule) => {
    expect(down).toContain(rule);
  });
  const right = at({ direction: 'rtl', align: 'left' });
  expect(right).toContain('direction: rtl;');
  expect(right).toContain('text-align: end;');
});

test('a line without room stands over both edges, as it is drawn', () => {
  const long = { text: richOf('A name that is far too long for its box, and goes on') };
  const nowrap = { ...textLook, wraps: false };
  expect(siteWith({ ...long, textLook: nowrap }).css).toContain('justify-content: center;');
  expect(siteWith({ textLook: nowrap }).css).not.toContain('justify-content');
});

test('what a screen holds is on it, though it stands over the edge', () => {
  const badge = button('New', thingId('One'), -20, {
    box: { x: 180, y: -20, width: 48, height: 48 },
  });
  const site = buildSite(drawn(screen('One', 0), badge), { measure: guessed });
  expect(site?.html).toContain('New');
});
