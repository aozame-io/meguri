/** A drawing in a real Chrome that HTML is put on as a picture. */
import { afterAll, beforeAll, beforeEach } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';

/** Call it once, at the head of a file of tests. */
export function htmlStage() {
  warmChrome();

  let dir: string;
  let server: ReturnType<typeof Bun.serve>;
  let view: Bun.WebView;
  /** What was asked of the server beside the page itself. */
  let asked: string[] = [];

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'meguri-html-'));
    const from = (name: string): string => JSON.stringify(join(import.meta.dir, '../src', name));
    await Bun.write(
      join(dir, 'page.ts'),
      `import { createStage, drawPng, newDiagram, readDiagram, writeDiagram, writeDrawio } from ${from('index.ts')};
    import { htmlIn } from ${from('draw/htmlKept.ts')};
    import { htmlPicture } from ${from('draw/htmlPicture.ts')};
    import ${from('stage.css')};
    localStorage.setItem('secret', 'mine');
    window.left = [];
    const stage = createStage(document.querySelector('#plan'), {
      diagram: newDiagram(),
      onHtml: (left) => window.left.push(...left),
    });
    stage.appear();
    const shapes = () => stage.editor.page().things.filter(({ kind }) => kind === 'shape');
    const colors = async (address, spots) => {
      const image = new Image();
      image.src = address;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return spots.map(([x, y]) => [...context.getImageData(x * canvas.width, y * canvas.height, 1, 1).data]
        .map((value) => value.toString(16).padStart(2, '0')).join(''));
    };
    Object.assign(window, {
      stage, shapes, htmlPicture,
      begin: () => { stage.editor.open(newDiagram()); window.left = []; },
      source: () => htmlIn(shapes()[0].image),
      // Its size and its colors at those parts of its width and height
      look: async (html, spots, width) => {
        const made = await htmlPicture(html, { width });
        return made && { ...made.size, left: made.left, colors: await colors(made.image, spots) };
      },
      exported: async (spots) => colors(URL.createObjectURL(await drawPng(stage.editor.diagram(), { margin: 0 })), spots),
      again: async (kind) => {
        const next = await readDiagram((kind === 'drawio' ? writeDrawio : writeDiagram)(stage.editor.diagram()));
        const [before] = shapes();
        stage.editor.open(next);
        return shapes()[0].image === before.image;
      },
      ready: true,
    });`,
    );
    const built = await Bun.build({ entrypoints: [join(dir, 'page.ts')], target: 'browser' });
    const files = new Map(built.outputs.map((file) => [file.path.split('.').at(-1), file]));
    server = Bun.serve({
      port: 0,
      fetch({ url }) {
        const { pathname } = new URL(url);
        if (pathname === '/page.js')
          return new Response(files.get('js'), { headers: { 'content-type': 'text/javascript' } });
        if (pathname === '/page.css')
          return new Response(files.get('css'), { headers: { 'content-type': 'text/css' } });
        if (pathname !== '/') {
          if (pathname !== '/favicon.ico') asked.push(pathname);
          return new Response('window.top.ran = true', {
            headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' },
          });
        }
        return new Response(
          '<!doctype html><title>Mine</title><link rel="stylesheet" href="/page.css"><div id="plan" style="width:600px;height:400px"></div><script type="module" src="/page.js"></script>',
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
    await handsOn(() => view).seen('window.ready', '1');
  }, 60_000);
  afterAll(async () => {
    view.close();
    await server.stop(true);
    await rm(dir, { recursive: true, force: true });
  });
  beforeEach(async () => {
    asked = [];
    await view.evaluate('window.begin(), 1');
  });

  return {
    view: () => view,
    base: () => server.url.origin,
    /** The paths that were asked of the server beside the page itself. */
    asked: () => asked,
  };
}
