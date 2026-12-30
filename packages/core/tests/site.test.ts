/** Pages of HTML, CSS and JavaScript, built from the screens of a drawing. */
import { expect, test } from 'bun:test';

import { StyleId, sure } from '../src/brands';
import { archiveOf } from '../src/draw/exports';
import { guessed } from '../src/draw/text';
import { STACK } from '../src/editor/newShapes';
import { type Diagram, richOf } from '../src/model';
import { siteFiles, siteInOne } from '../src/site/files';
import { buildSite, type Site, type SiteOptions } from '../src/site/site';
import { NO_STYLES } from '../src/style';
import { thingId } from './ids';
import { button, cart, drawn, leads, screen, shape, shop } from './siteSamples';

const built = (diagram: Diagram, options: SiteOptions = {}): Site => {
  const site = buildSite(diagram, { measure: guessed, ...options });
  if (site === undefined) throw new Error('nothing was built');
  return site;
};

test('a page without screens is no prototype', () => {
  expect(
    buildSite(drawn(shape(thingId('Alone'), [0, 0, 80, 40])), { measure: guessed }),
  ).toBeUndefined();
  expect(() => buildSite(shop, { page: 4 })).toThrow(RangeError);
});

test('each screen is a section with its buttons, and only the first is seen', () => {
  const { html } = built(shop, { title: 'Tea & more', lang: 'en' });
  expect(html).toStartWith('<!doctype html>\n<html lang="en">');
  expect(html).toContain('<title>Tea &amp; more</title>');
  expect([...html.matchAll(/<section id="(?<id>[^"]*)"[^>]*>/gu)].map(([tag]) => tag)).toEqual([
    '<section id="teas" class="screen" aria-label="Teas" tabindex="-1">',
    '<section id="tea" class="screen" aria-label="Tea" tabindex="-1" hidden>',
    '<section id="sure" class="screen" aria-label="Sure?" tabindex="-1" hidden>',
  ]);
  expect(html).toMatch(/<button type="button" id="green-tea" class="[^"]*">Green tea<\/button>/u);
});

test('the script says on one line what a press does', () => {
  const { js } = built(shop);
  expect(js).toContain("// Teas\nonPress('green-tea', () => go('tea', { as: 'push', time: 60 }));");
  expect(js).toContain(
    "onPress('order-it', () => go('sure', { as: 'over', from: 'bottom', time: 60 }));",
  );
  expect(js).toContain("onPress('teas-again', () => go('teas'));");
  expect(js).toEndWith("begin('teas');\n");
  // What no screen asks for is not there
  expect(js).not.toContain('function onKey');
  expect(js).not.toContain('function whileOver');
});

test('other ways to go on than a press', () => {
  const on = (trigger: NonNullable<Parameters<typeof leads>[2]>['trigger'], y: number) => {
    const id = `b${String(y)}`;
    return [button(id, thingId('One'), y), leads(id, 'Two', { trigger })];
  };
  const { js } = built(
    drawn(
      screen('One', 0),
      screen('Two', 300),
      ...on({ on: 'key', key: 'a' }, 0),
      ...on({ on: 'wait', time: 500 }, 50),
      ...on({ on: 'drag' }, 100),
      ...on({ on: 'hover' }, 150),
      ...on({ on: 'hold' }, 200),
      ...on({ on: 'up' }, 250),
    ),
  );
  [
    "onKey('one', 'a', () => go('two'));",
    "onWait('one', 500, () => go('two'));",
    "onDrag('b100', () => go('two'));",
    "whileOver('b150', () => go('two'));",
    "whilePressed('b200', () => go('two'));",
    "onPointer('b250', 'pointerup', () => go('two'));",
  ].forEach((line) => expect(js).toContain(line));
});

test('what stands on a place to press is in the button', () => {
  const { html, js } = built(
    drawn(
      screen('Teas', 0),
      button('Card', thingId('Teas'), 40, { text: [] }),
      shape(thingId('Name'), [30, 50, 80, 20], {
        parent: thingId('Teas'),
        shape: 'text',
        text: richOf('Oolong'),
      }),
      screen('Tea', 300),
      leads('Card', 'Tea'),
    ),
  );
  expect(html).toMatch(/<button [^>]*id="tea-2"[^>]*>\s*<span class="oolong">Oolong<\/span>/u);
  expect(js).toContain("onPress('tea-2', () => go('tea'));");
});

test('what the screens remember is a state that the script changes', () => {
  const { html, js } = built(cart);
  [
    "const state = { packs: 0, 'as-a-gift': false, hello: 'Hello', paper: '#ffffff' };",
    "onPress('more', () => set({ packs: state.packs + 1 }));",
    "onPress('less', () => set({ packs: Math.max(0, state.packs - 1) }));",
    "onPress('wrap', () => set({ 'as-a-gift': !state['as-a-gift'] }));",
    "onPress('night', () => changeMode('night'));",
    "onPress('order', () => (state.packs === 0 ? go('empty') : go('thanks')));",
  ].forEach((line) => expect(js).toContain(line));
  expect(html).toMatch(/data-words="packs">0</u);
  expect(html).toMatch(/data-shown="as-a-gift" hidden>Ribbon</u);
});

test('a stack is a flexbox, and what lies in it says no place', () => {
  const site = built(
    drawn(
      screen('Teas', 0, {
        stack: {
          ...STACK,
          way: 'column',
          gap: 12,
          padding: { top: 8, right: 8, bottom: 8, left: 8 },
        },
      }),
      button('Green tea', thingId('Teas'), 40, { sizing: { width: 'fill' } }),
      button('Black tea', thingId('Teas'), 90),
    ),
  );
  expect(site.css).toMatch(
    /#teas \{[^}]*display: flex;[^}]*flex-direction: column;[^}]*gap: 12px;/u,
  );
  expect(site.css).not.toMatch(/\.green-tea \{[^}]*position: absolute/u);
});

test('things that look the same share a class, and named colors are variables', () => {
  const badge = shape(thingId('a'), [20, 20, 100, 40], {
    parent: thingId('Teas'),
    name: 'Badge',
  });
  const { fill } = badge.look;
  const diagram = drawn(
    screen('Teas', 0),
    { ...badge, look: { ...badge.look, fill: '#1f7a3d' }, styled: { fill: sure(StyleId, 'leaf') } },
    {
      ...badge,
      id: thingId('b'),
      look: { ...badge.look, fill: '#1f7a3d' },
      styled: { fill: sure(StyleId, 'leaf') },
    },
  );
  expect(fill).not.toBe('#1f7a3d');
  const { html, css } = built({
    ...diagram,
    styles: {
      ...NO_STYLES,
      colors: [{ id: sure(StyleId, 'leaf'), name: 'Leaf green', color: '#1f7a3d' }],
    },
  });
  expect(html.match(/class="badge"/gu)).toHaveLength(2);
  expect(css.match(/^\.badge \{/gmu)).toHaveLength(1);
  expect(css).toContain('--leaf-green: #1f7a3d;');
  expect(css).toContain('var(--leaf-green)');
});

test('what CSS cannot draw is a picture next to the page', async () => {
  const diagram = drawn(screen('Teas', 0), {
    ...shape(thingId('Cloud'), [20, 20, 100, 60], {
      parent: thingId('Teas'),
      name: 'Cloud',
    }),
    shape: 'cloud',
  });
  const site = built(diagram);
  expect(site.pictures.map(({ name }) => name)).toEqual(['images/cloud.svg']);
  expect(site.html).toContain('src="images/cloud.svg"');
  const files = siteFiles(site);
  expect(files.map(({ name }) => name)).toEqual([
    'index.html',
    'style.css',
    'script.js',
    'images/cloud.svg',
  ]);
  const { size } = await archiveOf(files);
  expect(size).toBeGreaterThan(1000);
  const whole = siteInOne(site);
  expect(whole).toContain('src="data:image/svg+xml,');
  expect(whole).not.toMatch(/(?:src|href)="(?:images|style|script)/u);
});

test('a place that is marked on a picture of a real screen is not seen', () => {
  const mark = { ...button('Mark', thingId('Teas'), 40), text: [] };
  const real = { data: [{ name: 'screen', value: 'teas' }] };
  const site = built(
    drawn(screen('Teas', 0, real), screen('Tea', 300), mark, leads('Mark', 'Tea')),
    {
      screens: new Map([['Teas', 'data:image/png;base64,AAAA']]),
    },
  );
  const [, seen = ''] = /<button[^>]* class="(?<name>[^"]*)"/u.exec(site.html) ?? [];
  const [, rules = 'none'] =
    new RegExp(String.raw`\.${seen} \{(?<rules>[^}]*)\}`, 'u').exec(site.css) ?? [];
  expect(rules).toContain('width: 160px');
  expect(rules).not.toMatch(/background|border/u);
});

/** One that may not be opened. */
const ADDRESS = ['javascript', 'alert(1)'].join(':');
test('words in the drawing are only words in the page', () => {
  const evil = '*/</style></script><script>alert(1)</script>';
  const site = built(
    drawn(
      screen('One', 0, { name: evil }),
      screen('Two', 300),
      button(evil, thingId('One'), 40),
      leads(evil, 'Two'),
      button('Out', thingId('One'), 90, { link: ADDRESS }),
    ),
    { title: evil, lang: '"><script>' },
  );
  const whole = siteInOne(site);
  // In the style sheet it stands in a comment, which only `</style` ends
  expect(whole.replace(/<style>.*?<\/style>/su, '').match(/<script/gu)).toHaveLength(1);
  expect(whole.match(/<\/script/gu)).toHaveLength(1);
  expect(whole.match(/<\/style/gu)).toHaveLength(1);
  expect(site.css).not.toContain('*/<');
  expect(whole).not.toContain(ADDRESS);
});

test('videos begin something, and buttons control them', () => {
  const film = { src: 'data:video/webm;base64,ZG90cw==' };
  const { js } = built(
    drawn(
      screen('One', 0),
      screen('Two', 300),
      { ...button('clip', thingId('One'), 0), text: [], film },
      leads('clip', 'Two', { trigger: { on: 'end' } }),
      {
        ...button('b', thingId('One'), 100),
        deeds: [
          { does: 'film', how: 'by', time: -5000, film: thingId('clip') },
          { does: 'film', how: 'playOrPause', trigger: { on: 'down' } },
        ],
      },
    ),
  );
  expect(js).toMatch(/onVideo\('(?<name>[\w-]+)', null, \(\) => go\('two'\)\);/u);
  expect(js).toMatch(/onPress\('b', \(\) => direct\('[\w-]+', 'by', -5000\)\);/u);
  expect(js).toContain("onPointer('b', 'pointerdown', () => direct(null, 'playOrPause'));");
  expect(js).toContain('function onVideo');
  expect(js).toContain('function direct');
});

test('sums and conditions are said in the words of the script', () => {
  const [first, ...others] = cart.pages;
  if (first === undefined) throw new Error('no page');
  const all = button('All', thingId('Cart'), 10, {
    deeds: [
      { does: 'work', style: sure(StyleId, 'packs'), term: '({packs} + 1) * 2' },
      { does: 'work', style: sure(StyleId, 'packs'), term: '{packs} / 2 - 1' },
      { does: 'work', style: sure(StyleId, 'wrapped'), term: 'not {wrapped} and {packs} == 2' },
      { does: 'work', style: sure(StyleId, 'packs'), term: '"many"' },
      { does: 'back', trigger: { on: 'down' }, when: { term: '{packs} > 1 or {wrapped}' } },
    ],
  });
  const { js } = built({
    ...cart,
    pages: [{ ...first, things: [...first.things, all] }, ...others],
  });
  expect(js).toContain('set({ packs: (state.packs + 1) * 2 });');
  expect(js).toContain('set({ packs: Math.max(0, Number((state.packs / 2 - 1).toFixed(6))) });');
  expect(js).toMatch(/: !state\S+ && state\.packs === 2 \}\);/u);
  expect(js).not.toContain('many');
  expect(js).toMatch(/if \(state\.packs > 1 \|\| state\S+\) back\(\);/u);
});

test('the fonts of the drawing are files beside the page', async () => {
  const font = { id: 'f', family: 'M PLUS 1p', weight: '400', italic: false };
  const file = 'data:font/ttf;base64,AAEAAA==';
  const title = button('Title', thingId('Teas'), 40);
  const written = { ...title, textLook: { ...title.textLook, family: 'M PLUS 1p' } };
  const made = built({ ...drawn(screen('Teas', 0), written), fonts: [{ ...font, file }] });
  expect(made.css).toStartWith("@font-face{font-family:'M PLUS 1p'");
  expect(made.css).toContain('url(fonts/1.ttf)');
  expect(siteFiles(made).map(({ name }) => name)).toContain('fonts/1.ttf');
  expect(siteInOne(made)).toContain(`url(${file})`);
});
