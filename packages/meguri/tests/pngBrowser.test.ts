/** The PNG file and the sheets for printing, made in a real Chrome: only a browser draws them. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { readDiagram } from '../../core/src/file/open';
import { BOX, cells, fileOf, vertex } from '../../core/tests/samples';
import { textsOf } from './editorStage';

warmChrome();

let dir: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;
const box = (color: string): string =>
  cells(
    vertex(
      'a',
      'One',
      `fillColor=${color};strokeColor=none;`,
      'x="50" y="50" width="100" height="60"',
    ),
  );

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-png-'));
  const from = (name: string): string => JSON.stringify(join(import.meta.dir, '../..', name));
  await Bun.write(
    join(dir, 'page.ts'),
    `import { drawPng } from ${from('core/src/draw/png.ts')};
    import { drawPicture } from ${from('core/src/draw/picture.ts')};
    import { drawGif } from ${from('core/src/draw/moving.ts')};
    import { drawVideo, videoKinds } from ${from('core/src/draw/video.ts')};
    import { mathjax } from ${from('core/src/math/mathjax.ts')};
    import { readDiagram } from ${from('core/src/file/open.ts')};
    import { printDiagram } from ${from('meguri/src/printing.ts')};
    const pixel = async (blob, x, y) => {
      const image = await createImageBitmap(blob);
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
      context.drawImage(image, 0, 0);
      return [image.width, image.height, ...context.getImageData(x, y, 1, 1).data];
    };
    window.png = async (file, options, x, y) => pixel(await drawPng(await readDiagram(file), options), x, y);
    window.picture = async (file, kind, options, x, y) => {
      const blob = await drawPicture(await readDiagram(file), kind, options);
      const [width, height, ...color] = await pixel(blob, x, y);
      return { type: blob.type, size: blob.size, sides: [width, height], color };
    };
    window.gif = async (file, options, x, y) => {
      const blob = await drawGif(await readDiagram(file), options);
      const decoder = new ImageDecoder({ data: await blob.arrayBuffer(), type: blob.type });
      await decoder.tracks.ready;
      await decoder.completed;
      const { frameCount, repetitionCount } = decoder.tracks.selectedTrack;
      const seen = [];
      for (let i = 0; i < frameCount; i += 1) {
        const { image } = await decoder.decode({ frameIndex: i });
        const context = new OffscreenCanvas(image.displayWidth, image.displayHeight).getContext('2d');
        context.drawImage(image, 0, 0);
        seen.push({ time: image.duration, color: [...context.getImageData(x, y, 1, 1).data] });
      }
      return { endless: repetitionCount === Infinity, seen };
    };
    window.video = async (file, kind, options, x, y, times) => {
      if (!(await videoKinds()).includes(kind)) return undefined;
      const steps = [];
      const blob = await drawVideo(await readDiagram(file), kind, { ...options, onStep: (done) => steps.push(done) });
      const video = document.createElement('video');
      video.muted = true;
      video.src = URL.createObjectURL(blob);
      await new Promise((done, failed) => {
        video.onloadeddata = done;
        video.onerror = () => failed(new Error(video.error.message));
      });
      const { videoWidth: width, videoHeight: height, duration } = video;
      const context = new OffscreenCanvas(width, height).getContext('2d');
      const seen = [];
      for (const time of times) {
        await new Promise((done) => {
          video.onseeked = done;
          video.currentTime = time;
        });
        context.drawImage(video, 0, 0);
        seen.push([...context.getImageData(x, y, 1, 1).data]);
      }
      return { type: blob.type, sides: [width, height], duration, steps, seen };
    };
    window.formula = async (file, x, y) => pixel(await drawPng(await readDiagram(file), { formulas: await mathjax() }), x, y);
    window.bytes = async (file) => [...new Uint8Array(await (await drawPng(await readDiagram(file), { embed: true })).arrayBuffer())];
    // Chrome's own window for printing does not end here, so it is stood in for before the frame asks for it
    window.printing = async (file) => {
      const asked = new Promise((done) => {
        document.addEventListener('load', ({ target }) => {
          const { contentWindow } = target;
          contentWindow.print = () => {
            done(contentWindow.document.querySelectorAll('svg').length);
            contentWindow.dispatchEvent(new Event('afterprint'));
          };
        }, { capture: true, once: true });
      });
      printDiagram(await readDiagram(file), 'plan');
      const before = document.querySelectorAll('iframe').length;
      const sheets = await asked;
      return [before, sheets, document.querySelectorAll('iframe').length];
    };`,
  );
  const built = await Bun.build({ entrypoints: [join(dir, 'page.ts')], target: 'browser' });
  const [script] = built.outputs;
  if (script === undefined) throw new Error('not built');
  const code = await script.text();
  server = Bun.serve({
    port: 0,
    fetch: ({ url }) =>
      url.endsWith('.js')
        ? new Response(code, { headers: { 'content-type': 'text/javascript' } })
        : new Response('<!doctype html><script type="module" src="/page.js"></script>', {
            headers: { 'content-type': 'text/html' },
          }),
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
const png = (file: string, options: object, x: number, y: number): Promise<number[]> =>
  view.evaluate<number[]>(
    `window.png(${JSON.stringify(file)}, ${JSON.stringify(options)}, ${String(x)}, ${String(y)})`,
  );

test('the picture has two pixels for one, and is white behind', async () => {
  const file = fileOf(box('#ff0000'));
  // 100 × 60 with 10 on each side
  expect(await png(file, {}, 30, 30)).toEqual([240, 160, 255, 0, 0, 255]);
  expect(await png(file, { scale: 1 }, 2, 2)).toEqual([120, 80, 255, 255, 255, 255]);
  expect(await png(file, { background: 'transparent' }, 2, 2)).toEqual([240, 160, 0, 0, 0, 0]);
});
test('a page that is too large for the browser gets fewer pixels, and not an empty picture', async () => {
  const wide = fileOf(
    cells(
      vertex('a', '', 'fillColor=#ff0000;', 'x="0" y="0" width="60" height="60"') +
        vertex('b', '', '', 'x="50000" y="0" width="60" height="60"'),
    ),
  );
  const [width = 0, , ...color] = await png(wide, {}, 12, 12);
  expect(width).toBeGreaterThan(20_000);
  expect(width).toBeLessThan(100_000);
  expect(color).toEqual([255, 0, 0, 255]);
}, 30_000);
test('an SVG file in the drawing is in the picture too, beside one that cannot be read', async () => {
  // Firefox needs it to be read before: see picturesIn in raster.ts
  const inside = (svg: string): string => `data:image/svg+xml,${btoa(svg)}`;
  const green =
    '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><path fill="#00ff00" d="M0 0h9v9h-9Z"/></svg>';
  const image = (id: string, svg: string, x: number): string =>
    vertex(
      id,
      '',
      `shape=image;imageAspect=0;image=${inside(svg)};`,
      `x="${String(x)}" y="0" width="60" height="60"`,
    );
  const file = fileOf(cells(image('a', green, 0) + image('b', '<svg', 100)));
  const read = await png(file, {}, 60, 60);
  expect(read.slice(2)).toEqual([0, 255, 0, 255]);
  const broken = await png(file, {}, 270, 70);
  expect(broken.slice(2)).toEqual([255, 255, 255, 255]);
});
type Told = { type: string; size: number; sides: number[]; color: number[] };
const picture = (kind: string, options: object, x: number, y: number): Promise<Told> =>
  view.evaluate<Told>(
    `window.picture(${JSON.stringify(fileOf(box('#ff0000')))}, '${kind}', ${JSON.stringify(options)}, ${String(x)}, ${String(y)})`,
  );
const isNear = (color: readonly number[], wanted: readonly number[]): boolean =>
  color.every((value, i) => Math.abs(value - (wanted[i] ?? 0)) < 6);

test('a JPEG and a WebP have the colors, about, and lower quality makes a smaller file', async () => {
  const { type, size, sides, color } = await picture('jpeg', {}, 60, 60);
  expect([type, ...sides]).toEqual(['image/jpeg', 240, 160]);
  expect(isNear(color, [255, 0, 0, 255])).toBe(true);
  const low = await picture('jpeg', { quality: 0.2 }, 60, 60);
  expect(low.size).toBeLessThan(size);
  // A JPEG is never seen through, and not black there either
  const corner = await picture('jpeg', { background: 'none' }, 2, 2);
  expect(isNear(corner.color, [255, 255, 255, 255])).toBe(true);
  const clear = await picture('webp', { background: 'none' }, 2, 2);
  expect([clear.type, clear.color[3]]).toEqual(['image/webp', 0]);
});
test('a GIF moves in Chrome as the lines in the editor do', async () => {
  const line = `<mxCell id="l" style="flowAnimation=1;strokeColor=#ff0000;strokeWidth=10;endArrow=none;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="0" y="0" as="sourcePoint"/><mxPoint x="160" y="0" as="targetPoint"/></mxGeometry></mxCell>`;
  type Moved = { endless: boolean; seen: { time: number; color: number[] }[] };
  const of = (inside: string): Promise<Moved> =>
    view.evaluate<Moved>(`window.gif(${JSON.stringify(fileOf(inside))}, { margin: 20 }, 60, 20)`);
  const { endless, seen } = await of(cells(line));
  expect(endless).toBe(true);
  // Half a second in steps of 50 milliseconds
  expect(seen).toHaveLength(10);
  expect(seen.map(({ time }) => time)).toEqual(seen.map(() => 50_000));
  // At one place a dash comes by and a gap, each for half of the time
  const isRed = seen.map(({ color }) => (color[1] ?? 0) < 128);
  expect(isRed.filter(Boolean).length).toBeWithin(4, 7);
  const still = await of(box('#ff0000'));
  expect(still.seen).toHaveLength(1);
}, 30_000);
test.each(['webm', 'mp4'])(
  'a %s shows the lines as they flow, in Chrome',
  async (kind) => {
    const line = `<mxCell id="l" style="flowAnimation=1;strokeColor=#ff0000;strokeWidth=10;endArrow=none;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="0" y="0" as="sourcePoint"/><mxPoint x="161" y="0" as="targetPoint"/></mxGeometry></mxCell>`;
    const times = Array.from({ length: 10 }, (_, i) => 1 + i * 0.05 + 0.01);
    type Shown = {
      type: string;
      sides: number[];
      duration: number;
      steps: number[];
      seen: number[][];
    };
    const shown = await view.evaluate<Shown | undefined>(
      `window.video(${JSON.stringify(fileOf(cells(line)))}, '${kind}', { margin: 20 }, 60, 20, ${JSON.stringify(times)})`,
    );
    // Chromium itself has no rights to H.264, and Chrome has
    if (shown === undefined) {
      expect(kind).toBe('mp4');
      return;
    }
    expect(shown.type).toBe(`video/${kind}`);
    // Both sides are even
    expect(shown.sides).toEqual([200, 40]);
    // Half a second, again and again
    expect(shown.duration).toBeCloseTo(4, 1);
    expect(shown.steps).toHaveLength(120);
    expect(shown.steps.at(-1)).toBe(1);
    const isRed = shown.seen.map(([, green = 0]) => green < 128);
    expect(isRed.filter(Boolean).length).toBeWithin(3, 8);
  },
  60_000,
);
test('a formula is in the picture', async () => {
  const square = String.raw`$$\blacksquare$$`;
  const file = JSON.stringify(
    fileOf(cells(vertex('a', square, 'fontSize=80;fontColor=#ff0000;strokeColor=none;', BOX))),
  );
  const [width, height, ...color] = await view.evaluate<number[]>(
    `window.formula(${file}, 140, 80)`,
  );
  expect([width, height]).toEqual([280, 258]);
  expect(color).toEqual([255, 0, 0, 255]);
});
test('the picture carries the drawing', async () => {
  const bytes = await view.evaluate<number[]>(
    `window.bytes(${JSON.stringify(fileOf(box('#ff0000')))})`,
  );
  expect(textsOf(await readDiagram(new Blob([Uint8Array.from(bytes)])))).toEqual(['One']);
});
test('every page is in the frame that is printed', async () => {
  const file = JSON.stringify(fileOf(box('#ff0000'), box('#00ff00')));
  // The frame that is printed is gone after that
  expect(await view.evaluate<number[]>(`window.printing(${file})`)).toEqual([1, 2, 0]);
});
