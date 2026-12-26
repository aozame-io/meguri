/** The stage alone on a page of a real Chrome: no Najimu, no framework and no CSS but its own. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { cells, fileOf, PAIR } from './samples';

warmChrome();

let dir: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-stage-'));
  const from = (name: string): string => JSON.stringify(join(import.meta.dir, '../src', name));
  await Bun.write(
    join(dir, 'page.ts'),
    `import { createStage, readDiagram } from ${from('index.ts')};
    import ${from('stage.css')};
    const diagram = await readDiagram(${JSON.stringify(fileOf(cells(PAIR)))});
    let stage;
    window.changes = 0;
    window.show = (fixed, of = diagram) => {
      stage?.destroy();
      const host = document.querySelector('#plan');
      stage = createStage(host, { diagram: of, fixed, onChange: () => { window.changes += 1; }, screens });
      stage.appear();
      stage.commands.fit();
      window.stage = stage;
    };
    // The screen \`page\` is another page in an iframe, and the others are elements of this one
    window.opened = [];
    const screens = (name) => {
      if (name === 'nothing') return undefined;
      window.opened.push(name);
      const made = document.createElement(name === 'page' ? 'iframe' : 'div');
      const inside = '<button onclick="this.textContent = Number(this.textContent) + 1" style="width:100%;height:100%">0</button>';
      if (name === 'page') Object.assign(made, { title: name, srcdoc: '<body style="margin:0;height:100vh">' + inside });
      else made.innerHTML = inside;
      return made;
    };
    window.showing = (fixed, names) => {
      window.opened = [];
      window.changes = 0;
      window.show(fixed, { ...diagram, pages: diagram.pages.map((page) => ({ ...page, things: page.things.map((thing) =>
        names[thing.id] === undefined ? thing : { ...thing, data: [{ name: 'screen', value: names[thing.id] }] }) })) });
    };
    // The shape \`b\` stands on \`a\`, and one of them has a screen
    window.over = (id, by, name) => {
      const { things } = diagram.pages[0];
      const { box } = things.find((thing) => thing.id === 'a');
      window.show(false, { ...diagram, pages: [{ ...diagram.pages[0], things: things.filter(({ kind }) => kind !== 'line').map((thing) => ({
        ...thing,
        ...(thing.id === 'b' ? { box: { x: box.x + by.x, y: box.y + by.y, width: 20, height: 20 } } : {}),
        ...(thing.id === id ? { data: [{ name: 'screen', value: name }] } : {}),
      })) }] });
    };`,
  );
  const built = await Bun.build({ entrypoints: [join(dir, 'page.ts')], target: 'browser' });
  const files = new Map(built.outputs.map((file) => [file.path.split('.').at(-1), file]));
  const sent = (kind: 'css' | 'js', type: string): Response =>
    new Response(files.get(kind), { headers: { 'content-type': type } });
  server = Bun.serve({
    port: 0,
    fetch: ({ url }) => {
      if (url.endsWith('.js')) return sent('js', 'text/javascript');
      if (url.endsWith('.css')) return sent('css', 'text/css');
      return new Response(
        '<!doctype html><link rel="stylesheet" href="/page.css"><div id="plan" style="width:600px;height:400px"></div><script type="module" src="/page.js"></script>',
        { headers: { 'content-type': 'text/html' } },
      );
    },
  });
  const path = process.env['BUN_CHROME_PATH'];
  const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  view = new Bun.WebView({
    backend: {
      type: 'chrome',
      url: false,
      argv,
      ...(path === undefined || path === '' ? {} : { path }),
    },
  });
  await view.navigate(server.url.href);
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
  await rm(dir, { recursive: true, force: true });
});

const { seen, spotOf, drag } = handsOn(() => view);
const SHAPE = '.meguri-paper [data-thing="a"]';
/** Drags the shape `a` 60 to the right, and says how far it went and how many changes were told. */
async function dragged(fixed: boolean): Promise<{ by: number; changes: number }> {
  await seen('window.show', `(window.changes = 0, window.show(${String(fixed)}))`);
  const [x, y] = await spotOf(SHAPE);
  await drag([x, y], [x + 60, y]);
  const [after] = await spotOf(SHAPE);
  return { by: Math.round(after - x), changes: await view.evaluate<number>('window.changes') };
}

test('the drawing fills its place, and lies on white', async () => {
  await seen('window.show', 'window.show(true)');
  const paper = await seen<unknown[]>(
    "document.querySelector('.meguri-paper [data-thing]')",
    `(() => {
      const paper = document.querySelector('.meguri-paper');
      const { width, height } = paper.getBoundingClientRect();
      return [width, height, getComputedStyle(paper).backgroundColor, paper.querySelectorAll('[data-thing]').length];
    })()`,
  );
  expect(paper).toEqual([600, 400, 'rgb(255, 255, 255)', 3]);
});
test('a shape goes with the pointer, and the page is told', async () => {
  const { by, changes } = await dragged(false);
  expect(by).toBeGreaterThan(40);
  expect(changes).toBeGreaterThan(0);
});
test('nothing changes in a drawing that is only looked at', async () => {
  const { changes } = await dragged(true);
  expect(changes).toBe(0);
});

const A = '[data-screen="a"]';
/** The same page with real screens in some shapes. */
const showing = (fixed: boolean, names: Record<string, string>): Promise<unknown> =>
  seen('window.showing', `(window.showing(${String(fixed)}, ${JSON.stringify(names)}), 1)`);
const twice = async ([x, y]: [number, number]): Promise<void> => {
  await view.click(x, y);
  await view.click(x, y, { clickCount: 2 });
};
/** What the button in the screen says, which counts its clicks. */
const COUNT = `(document.querySelector('${A} iframe')?.contentDocument ?? document.querySelector('${A}'))?.querySelector('button')?.textContent`;

test('a real screen lies on its shape, and goes with it', async () => {
  await showing(false, { a: 'part', b: 'nothing' });
  const [x, y] = await spotOf(A);
  expect(await spotOf(SHAPE)).toEqual([x, y]);
  await drag([x, y], [x + 60, y]);
  const [after] = await spotOf(A);
  expect(after - x).toBeGreaterThan(40);
  // It is the one of before, and the shape without a screen is not asked for again
  expect(
    await view.evaluate(`[window.opened, document.querySelectorAll('.meguri-screen').length]`),
  ).toEqual([['part'], 1]);
});
test.each([
  ['part', false],
  ['part', true],
  ['page', false],
  ['page', true],
])('a double click lets the pointer into %p (only looked at: %p)', async (name, fixed) => {
  await showing(fixed, { a: name });
  await seen(`${COUNT} === '0'`, '1');
  const at = await spotOf(A);
  await twice(at);
  await seen(`!document.querySelector('${A}').inert`, '1');
  // Until then a click was for the shape
  expect(await view.evaluate<string>(COUNT)).toBe('0');
  await view.click(...at);
  await seen(`${COUNT} === '1'`, '1');
  // A press beside it ends that, here on the page around the drawing
  await view.click(5, 5);
  expect(await view.evaluate<boolean>(`document.querySelector('${A}').inert`)).toBe(true);
  await view.click(...at);
  expect(await view.evaluate<string>(COUNT)).toBe('1');
});
test('Enter goes into it, and Escape out of it', async () => {
  await showing(false, { a: 'part' });
  await view.click(...(await spotOf(A)));
  await view.press('Enter');
  await seen(`document.activeElement.closest('${A}') !== null`, '1');
  await view.press('Escape');
  // The keys are at the drawing again, where the field of the chosen shape waits for a letter
  const waits = `document.activeElement.matches('#plan > .meguri-waiting')`;
  await seen(`document.querySelector('${A}').inert && ${waits}`, '1');
  // The shape is still there: its text was not typed, and it was not removed
  expect(await view.evaluate<number>('window.changes')).toBe(0);
});
test('what the drawing has before a screen is seen over it, and what is behind is not', async () => {
  await seen(
    'window.over',
    `(() => {
      window.over('a', { x: 20, y: 20 }, 'part');
    })()`,
  );
  const front = `Array.from(document.querySelectorAll('.meguri-front [data-thing]'), (one) => one.dataset.thing)`;
  await seen(`${front}.length > 0`, '1');
  expect(await view.evaluate<string[]>(front)).toEqual(['b']);
  // The pointer goes through it to the shape
  const [x, y] = await spotOf('.meguri-paper [data-thing="b"]');
  await view.click(x, y);
  expect(await view.evaluate<string[]>('window.stage.editor.selection()')).toEqual(['b']);
  await view.evaluate(`window.over('b', { x: 20, y: 20 }, 'part')`);
  await seen(`document.querySelector('[data-screen="b"]') !== null`, '1');
  expect(await view.evaluate<string[]>(front)).toEqual([]);
});
test('one that was never in sight is not made', async () => {
  await showing(false, { a: 'part', b: 'other' });
  await seen("window.opened.includes('other')", '1');
  await view.evaluate(
    `(() => { window.showing(false, { a: 'part', b: 'other' }); const { editor } = window.stage; editor.set({ view: { x: 5000, y: 5000, scale: 1 } }); })()`,
  );
  await view.evaluate('new Promise((next) => setTimeout(next, 100))');
  expect(await view.evaluate<string[]>('window.opened')).toEqual([]);
});
test('a shape without a screen says why, has nothing to go into, and fades with its scenario', async () => {
  await showing(false, {});
  await view.evaluate(`(() => {
    const diagram = window.stage.editor.diagram();
    const data = [{ name: 'noStoryReason', value: 'Planned for May' }, { name: 'scenarios', value: 'later' }];
    window.show(false, { ...diagram, pages: diagram.pages.map((page) => ({ ...page, things: page.things.map((thing) =>
      thing.id === 'a' ? { ...thing, data } : thing) })) });
  })()`);
  await seen(`document.querySelector('${A}')?.textContent === 'Planned for May'`, '1');
  await twice(await spotOf(A));
  expect(await view.evaluate<boolean>(`document.querySelector('${A}').inert`)).toBe(true);
  await view.evaluate(`(() => { window.stage.editor.set({ scenario: 'now' }); })()`);
  await seen(`document.querySelector('${A}').style.opacity === '0.2'`, '1');
});
