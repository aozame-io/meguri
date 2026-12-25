/**
 * A small page with a drawing that the window paints, and a menu that lies over it. It asks the drawing what is under the pointer, and
 * writes what it is told into the file that it was opened with (../window.ts reads it).
 */
import { canDraw, drawOver } from '../../src/index';

type Handle = {
  createWritable: () => Promise<{
    write: (text: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
};
declare const launchQueue: {
  setConsumer: (consumer: (launch: { files: readonly Handle[] }) => void) => void;
};

/** What the window gives to the page. */
declare const drawingLayer: { say: (words: string) => void };

function draw(host: HTMLElement): void {
  const place = drawOver(host, {
    rules: [{ on: '.sheet [data-part="square"]', set: { fill: '#c00' } }],
    over: () => document.querySelectorAll('.menu'),
    veil: () => 0,
  });
  const page = place.ownerDocument;
  const svg = page.createElement('svg');
  const square = page.createElement('rect');
  Object.entries({ x: 40, y: 30, width: 50, height: 50 }).forEach(([name, value]) => {
    square.setAttribute(name, String(value));
  });
  square.dataset['part'] = 'square';
  svg.append(square);
  place.append(svg);
}

/** Presses there, as if the page had the pointer, and gives the part that the drawing says is under it. */
function partAt(host: HTMLElement, x: number, y: number): Promise<string> {
  const { promise, resolve } = Promise.withResolvers<string>();
  const hear = ({ type, target }: PointerEvent): void => {
    const isPart = target instanceof Element && target.closest('[data-part]') !== null;
    resolve(`${type} ${isPart ? 'square' : 'nothing'}`);
  };
  host.addEventListener('pointerdown', hear, { once: true });
  const held = { shift: false, ctrl: false, meta: false, alt: false };
  const press = (kind: string) => ['pointer', kind, 0, [x, y, 0, 0], held];
  drawingLayer.say(JSON.stringify([press('down'), press('up')]));
  return promise;
}

launchQueue.setConsumer(({ files }) => {
  void (async () => {
    const host = document.createElement('div');
    host.className = 'sheet';
    host.style.cssText = 'position: absolute; inset: 20px 0 0 100px;';
    document.body.append(host);
    if (canDraw()) draw(host);
    // The drawing is said with the next frame
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
    const said = canDraw()
      ? { onSquare: await partAt(host, 60, 50), beside: await partAt(host, 10, 10) }
      : 'the window cannot draw';
    const writable = await files[0]?.createWritable();
    await writable?.write(JSON.stringify(said));
    await writable?.close();
  })();
});
