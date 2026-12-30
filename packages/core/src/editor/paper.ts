/**
 * The page with its grid and the things on it: as SVG, and where there is one for it, painted by the graphics card
 * (`drawnLayer.ts`). Then the things in the SVG are unseen, and only there for the pointer.
 */
import type { ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import { mark, paint, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { paperStyle } from '../draw/dark';
import { SLIDE_PAPER, slideBox } from '../slide';
import { createDrawnLayer } from './drawnLayer';
import type { Editor } from './editor';
import { gridMarks } from './gridMarks';
import { sheetMarks } from './sheetMarks';
import { createSight, isLarge, type Seen } from './sight';
import { around, holdTouch } from './touching';

let count = 0;

export type Paper = {
  /** Draws it, and tells what of the page can be seen. */
  draw: () => Seen;
  /** From now on it goes by the pointer, too. */
  hold: (pointOf: (at: MouseEvent) => Point, signal: AbortSignal) => void;
  destroy: () => void;
};

/** One of the pictures that lie on each other in the drawing. */
export function layerIn(host: HTMLElement, name: string): SVGElement {
  const svg = host.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', name);
  host.append(svg);
  return svg;
}

export function createPaper(
  host: HTMLElement,
  [paper, over]: readonly [paper: SVGElement, over: SVGElement],
  how: {
    readonly editor: () => Editor;
    readonly screen: () => Size;
    readonly again: () => void;
  },
): Paper {
  count += 1;
  const gridId = `meguri-grid-${String(count)}`;
  const sight = createSight();
  const canvas = createDrawnLayer(host, over, how.again);
  /** The graphics card has painted the things. */
  let isDrawn = false;
  /** The things around the pointer, where it was last. */
  let near: readonly ThingId[] = [];
  const drawSvg = (seen: Seen): void => {
    const editor = how.editor();
    const scene = editor.scene();
    // In a small drawing all of them are there, as without the canvas
    const things: readonly Mark[] =
      isDrawn && isLarge(scene) ? near.flatMap((id) => scene.markOf(id) ?? []) : seen.marks;
    const { view } = editor.state();
    const shown = editor.page();
    const slide = slideBox(shown);
    const back = editor.behind();
    const sheets = shown.paper === undefined ? [] : sheetMarks(shown.paper, scene, view);
    const transform = `scale(${String(view.scale)}) translate(${String(-view.x)} ${String(-view.y)})`;
    paint(
      paper,
      mark('svg', { style: paperStyle(shown) }, [
        ...(slide === undefined
          ? []
          : [
              mark('g', { transform }, [
                mark('rect', { ...slide, fill: shown.background ?? SLIDE_PAPER }),
              ]),
            ]),
        ...(back.length === 0 ? [] : [mark('g', { transform }, back, 'behind')]),
        ...(shown.grid ? gridMarks(view, shown.gridSize, gridId) : []),
        ...sheets,
        // Colors mix with those of other things, and not with the paper
        mark(
          'g',
          { transform, 'data-unseen': isDrawn ? '' : undefined, style: 'isolation:isolate' },
          things,
          'things',
        ),
      ]),
    );
  };
  return {
    draw() {
      const editor = how.editor();
      const { view } = editor.state();
      const seen = sight(editor.scene(), view, how.screen());
      const moves = editor.signs().flow === 'on';
      isDrawn = canvas.draw(seen.marks, view, how.screen(), moves);
      drawSvg(seen);
      return seen;
    },
    hold(pointOf, signal) {
      const place = (event: MouseEvent): boolean => {
        const editor = how.editor();
        const { view } = editor.state();
        const scene = editor.scene();
        if (!isDrawn || !isLarge(scene)) return false;
        const seen = sight(scene, view, how.screen());
        near = around(scene, seen, pointOf(event), view.scale);
        drawSvg(seen);
        return true;
      };
      holdTouch(host, paper, place, signal);
    },
    destroy() {
      canvas.destroy();
    },
  };
}
