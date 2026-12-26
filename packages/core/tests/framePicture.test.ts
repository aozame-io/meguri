/** A picture of the page in a frame, taken in a real Chrome. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';

const RED =
  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="%23f00"/></svg>';
/** Bars of 20 pixels, each of a color that comes in another way. */
const PAGE = `<!doctype html><style>
    *{margin:0;border:0;padding:0;display:block;box-sizing:border-box}
    :root{--own:#0000ff}
    .own{background:var(--own);height:20px}
    .later{background:#ff00ff;height:20px;animation:come 60s}
    @keyframes come{from{opacity:0}}
    input,canvas,img{appearance:none;width:100px;height:20px}
    input:checked{background:#00ffff}
  </style>
  <div class="own"></div><canvas width="100" height="20"></canvas><img src='${RED}'>
  <input type="checkbox"><div class="later"></div><a @odd="1" href="#"></a>
  <script>
    const context = document.querySelector('canvas').getContext('2d');
    context.fillStyle = '#00ff00';
    context.fillRect(0, 0, 100, 20);
    document.querySelector('input').checked = true;
  </script>`;

let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;
warmChrome();
beforeAll(async () => {
  const built = await Bun.build({
    entrypoints: [join(import.meta.dir, '../src/draw/framePicture.ts')],
    target: 'browser',
  });
  const [script] = built.outputs;
  if (script === undefined) throw new Error('nothing was built');
  const code = await script.text();
  const pages: Readonly<Record<string, string>> = {
    '/': '<!doctype html><title>Pictures</title>',
    '/plain': PAGE.replace('@odd="1"', ''),
    '/odd': PAGE,
    '/empty': '<!doctype html><div id="root"></div>',
  };
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === '/code.js')
        return new Response(code, { headers: { 'content-type': 'text/javascript' } });
      return new Response(pages[pathname], { headers: { 'content-type': 'text/html' } });
    },
  });
  const path = process.env['BUN_CHROME_PATH'];
  const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  view = new Bun.WebView({
    backend:
      path === undefined || path === ''
        ? { type: 'chrome', url: false, argv }
        : { type: 'chrome', url: false, path, argv },
    width: 400,
    height: 300,
  });
  await view.navigate(server.url.href);
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
});

/** The colors in the middle of the first bars of the picture; `null` when there is none. */
const barsOf = (address: string, sandbox?: string): Promise<string[] | null> =>
  view.evaluate(`(async () => {
    const { framePicture } = await import('/code.js');
    const frame = document.createElement('iframe');
    frame.style = 'border:0;width:100px;height:120px;background:#ffff00';
    ${sandbox === undefined ? '' : `frame.sandbox = ${JSON.stringify(sandbox)};`}
    frame.src = ${JSON.stringify(address)};
    const isLoaded = new Promise((done) => { frame.onload = done; });
    document.body.replaceChildren(frame);
    await isLoaded;
    const picture = await framePicture(frame);
    if (picture === undefined) return null;
    const image = new Image();
    image.src = picture;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return [10, 30, 50, 70, 90, 110].map((y) =>
      [...context.getImageData(canvas.width / 2, y * 2, 1, 1).data.slice(0, 3)]
        .map((value) => value.toString(16).padStart(2, '0')).join(''));
  })()`);

test('has the styles, what was drawn and chosen, and what comes in by moving', async () => {
  expect(await barsOf('/plain')).toEqual([
    '0000ff',
    '00ff00',
    'ff0000',
    '00ffff',
    'ff00ff',
    // The color of the frame, behind a page that has none
    'ffff00',
  ]);
});
test('there is none of a page that is empty, or out of reach', async () => {
  expect(await barsOf('/empty')).toBeNull();
  expect(await barsOf('/plain', 'allow-scripts')).toBeNull();
  const { port } = server;
  expect(await barsOf(`http://127.0.0.1:${String(port)}/plain`)).toBeNull();
});
test('a page that cannot be written as XML gives none, and no error', async () => {
  expect(await barsOf('/odd')).toBeNull();
});
