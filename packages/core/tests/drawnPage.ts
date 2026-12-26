/** The program of the page on which the graphics card paints in the tests. */
import { join } from 'node:path';

import { DRAWINGS } from './drawnSamples';
import { cells, fileOf } from './samples';

export function drawnPage(): string {
  const from = (name: string): string => JSON.stringify(join(import.meta.dir, '../src', name));
  const files = Object.fromEntries(
    Object.entries(DRAWINGS).map(([name, inside]) => [name, fileOf(cells(inside))]),
  );
  return `import { createStage, readDiagram } from ${from('index.ts')};
    import ${from('stage.css')};
    const files = ${JSON.stringify(files)};
    let stage;
    // The program that does what a card would is taken for one, so that it paints a small drawing too
    if (location.search === '?card') {
      const { prototype } = WebGL2RenderingContext;
      const { getParameter } = prototype;
      prototype.getParameter = function (name) {
        return name === 0x9246 ? 'A card' : getParameter.call(this, name);
      };
    }
    window.show = async (name) => {
      stage?.destroy();
      const diagram = await readDiagram(files[name]);
      stage = createStage(document.querySelector('#plan'), { diagram });
      stage.editor.set({ view: { x: -20, y: -20, scale: 1 } });
      stage.appear();
      window.stage = stage;
    };
    // How many dots there are on all canvases that were made for letters and pictures
    const made = [];
    const { createElement } = Document.prototype;
    Document.prototype.createElement = function (...asked) {
      const element = createElement.apply(this, asked);
      if (asked[0] === 'canvas') made.push(element);
      return element;
    };
    window.dots = () => made.filter((one) => one.className === '')
      .reduce((sum, { width, height }) => sum + width * height, 0);
    window.canvas = () => document.querySelector('.meguri-drawn');
    window.isPainted = () => window.canvas()?.hidden === false;
    window.isUnseen = () => document.querySelector('.meguri-paper [data-unseen]') !== null;
    // Right after a frame of it, the picture is still there to be read
    window.colorAt = (x, y) => new Promise((resolve) => {
      const { view } = stage.editor.state();
      stage.editor.set({ view: { ...view, x: view.x + 1 } });
      requestAnimationFrame(() => {
        const pen = new OffscreenCanvas(1, 1).getContext('2d');
        pen.drawImage(window.canvas(), -(x - 1) * devicePixelRatio, -y * devicePixelRatio);
        const seen = [...pen.getImageData(0, 0, 1, 1).data].join(' ');
        // So that the next one is looked for from the same place
        stage.editor.set({ view });
        requestAnimationFrame(() => resolve(seen));
      });
    });
    window.ready = true;`;
}
