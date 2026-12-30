/** HTML that is put on a page as a picture, in a real Chrome: what is seen of it, and what can be done with it. */
import { expect, test } from 'bun:test';

import { handsOn } from '../../../tests/handsOn';
import { isHtml } from '../src/draw/htmlKept';
import { htmlStage } from './htmlStage';

const { view } = htmlStage();

type Seen = { width: number; height: number; left: string[]; colors: string[] };
const look = (
  html: string,
  spots: readonly (readonly [number, number])[] = [[0.5, 0.5]],
  width?: number,
): Promise<Seen | null> =>
  view().evaluate(
    `(async () => (await window.look(${JSON.stringify(html)}, ${JSON.stringify(spots)}, ${String(width)})) ?? null)()`,
  );
const paste = (text: string): Promise<unknown> =>
  view().evaluate(`window.stage.commands.paste(${JSON.stringify(text)}).then(() => 1)`);

const bar = (color: string, size: string): string =>
  `<div style="background:${color};${size}"></div>`;

test('a part of a page is as large as it needs, and clear beside it', async () => {
  expect(
    await look(
      `<div style="display:flex">${bar('#f00', 'width:40px;height:20px;margin-right:40px')}${bar('#00f', 'width:40px;height:40px')}</div>`,
      [
        [0.1, 0.2],
        [0.5, 0.5],
        [0.9, 0.9],
      ],
    ),
  ).toEqual({ width: 120, height: 40, left: [], colors: ['ff0000ff', '00000000', '0000ffff'] });
});
test('a page is as wide as a window, with its own color or white behind it', async () => {
  const page = (style: string): string =>
    `<!doctype html><html><head><style>body{margin:0;${style}}div{height:100px;width:10px}</style></head><body><div></div></body></html>`;
  expect(await look(page(''))).toMatchObject({ width: 1024, height: 100, colors: ['ffffffff'] });
  expect(await look(page('background:#0f0'))).toMatchObject({ colors: ['00ff00ff'] });
  expect(await look(page(''), undefined, 300)).toMatchObject({ width: 300 });
});
test('lengths of the window and of the first letter are those of a window', async () => {
  const page =
    '<!doctype html><style>html{font-size:20px}body{margin:0}.a{height:100vh;background:#f00}.b{height:5rem;background:#00f}</style><div class="a"></div><div class="b"></div>';
  expect(
    await look(page, [
      [0.5, 0.86],
      [0.5, 0.92],
    ]),
  ).toMatchObject({ height: 868, colors: ['ff0000ff', '0000ffff'] });
  // One that fills its window, and one that is as high as that says
  expect(
    await look('<!doctype html><style>html,body{height:100%;margin:0}</style><p>Hi</p>'),
  ).toMatchObject({ width: 1024, height: 784 });
});
test('what is asked of a narrow window is not asked of a narrow part', async () => {
  const card =
    '<style>.c{width:100px;height:20px;background:#0f0}@media(max-width:500px){.c{background:#f00}}</style><div class="c"></div>';
  expect(await look(card)).toMatchObject({ width: 100, colors: ['00ff00ff'] });
  expect(await look(card, [[0.1, 0.5]], 400)).toMatchObject({ width: 400, colors: ['ff0000ff'] });
});
test('there is no picture of nothing', async () => {
  expect(await look('<div></div>')).toBeNull();
  expect(await look('<script>1</script>')).toBeNull();
  expect(await look('')).toBeNull();
});
test('names that only frameworks know do no harm', async () => {
  expect(
    await look(
      `<div @click="go" :class="{ a: 1 }" x-on:click.prevent="b" #ref style="background:#0f0;width:20px;height:20px">\u0001</div>`,
    ),
  ).toMatchObject({ colors: ['00ff00ff'], left: [] });
  expect(
    await look(
      '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:office" xml:lang="ja"><body style="background:#0f0"><p>a<o:p>&nbsp;</o:p></p><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve" width="9" height="9"><use xlink:href="#a"/></svg></body></html>',
    ),
  ).toMatchObject({ colors: ['00ff00ff'], left: [] });
});

test('it says that it ends below, and shows where a picture is missing', async () => {
  expect(await look(bar('#f00', 'height:6000px;width:10px'))).toMatchObject({
    height: 5000,
    left: ['below'],
  });
  // A picture in the HTML itself is there, and the place of another one is
  expect(
    await look(
      `<img style="display:block" src='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="%23f00"/></svg>'>`,
    ),
  ).toEqual({ width: 20, height: 20, left: [], colors: ['ff0000ff'] });
  expect(
    await look('<img style="display:block" width="50" height="30" src="/a.png">'),
  ).toMatchObject({ width: 50, height: 30, colors: ['ddddddff'] });
});

const CARD = '<div style="width:80px;height:40px;background:#0a0">\u3042</div>';
test('pasted HTML is a picture on the page, one step to take back, and as before in a file', async () => {
  await paste(CARD);
  expect(
    await view().evaluate(
      'window.shapes().map(({ box, shape }) => [box.width, box.height, shape])',
    ),
  ).toEqual([[80, 40, 'image']]);
  expect(await view().evaluate('window.source()')).toEqual({
    html: CARD,
    size: { width: 80, height: 40 },
  });
  expect(await view().evaluate<boolean>(`window.again('drawio')`)).toBe(true);
  expect(await view().evaluate<boolean>(`window.again('own')`)).toBe(true);
  expect(await view().evaluate<string[]>('window.exported([[0.9, 0.9]])')).toEqual(['00aa00ff']);
  await view().evaluate('window.begin(), 1');
  await paste(CARD);
  await view().evaluate('window.stage.editor.undo(), 1');
  expect(await view().evaluate<number>('window.shapes().length')).toBe(0);
});
test('it is drawn again from other HTML, as much larger as it was', async () => {
  await paste(CARD);
  const again = await view().evaluate(`(async () => {
    const { editor, commands } = window.stage;
    const { id } = window.shapes()[0];
    editor.edit((page) => ({ ...page, things: page.things.map((thing) =>
      thing.id === id ? { ...thing, box: { ...thing.box, width: 160, height: 80 } } : thing) }));
    const isDone = await commands.redrawHtml('<div style="width:50px;height:50px;background:red">b</div>');
    const [shape] = window.shapes();
    return [commands.hasHtml(), isDone, shape.id === id, shape.box.width, shape.box.height, (await commands.html()).html.includes('red')];
  })()`);
  expect(again).toEqual([true, true, true, 100, 100, true]);
});
test('nothing comes to a page that is only looked at', async () => {
  expect(
    await view().evaluate(`(async () => {
      const { editor, commands } = window.stage;
      const later = commands.addHtml('<p>a</p>');
      editor.set({ fixed: true });
      const done = [await later, await commands.addHtml('<p>a</p>'), window.shapes().length];
      editor.set({ fixed: false });
      return done;
    })()`),
  ).toEqual([false, false, 0]);
});
test('a file of HTML that is let go on the drawing is a picture', async () => {
  await view().evaluate(
    `window.stage.addPictures([new File([${JSON.stringify(CARD)}], 'a.html', { type: 'text/html' })]), 1`,
  );
  const { seen } = handsOn(view);
  expect(await seen<number>('window.shapes().length > 0', 'window.shapes()[0].box.width')).toBe(80);
});

test('only what is HTML from its beginning to its end is taken for it', () => {
  const yes = [
    '<p>a</p>',
    ' <!-- a -->\n<div class="a">b</div>\n',
    '<!DOCTYPE html><html></html>',
    '<br><hr>'.slice(4),
    '<DIV>a</DIV>',
    '<h1>a</h1><p>b</p>',
  ];
  const no = [
    'a < b',
    '<p>a</p> and more',
    '<Button>a</Button>',
    '<mxGraphModel></mxGraphModel>',
    '<note>a</note>',
    '<T>',
    'a <b>b</b>',
    '<<abstract>>',
    '<svg></svg>',
    '',
  ];
  expect(yes.map(isHtml)).toEqual(yes.map(() => true));
  expect(no.map(isHtml)).toEqual(no.map(() => false));
});
