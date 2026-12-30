/**
 * The page with its grid and the things on it: as SVG, and where there is one for it, painted by the graphics card
 * (`drawnLayer.ts`). Then the things in the SVG are unseen, and only there for the pointer.
 */
import type { ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import { mark, paint, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { paperStyle } from '../draw/dark';
import { fontReader } from '../draw/fontFaces';
import type { Scene } from '../draw/scene';
import { SLIDE_PAPER, slideBox } from '../slide';
import { createDots } from './dots';
import { createDrawnLayer } from './drawnLayer';
import type { Editor } from './editor';
import { gridMarks } from './gridMarks';
import { createOutlines } from './outlines';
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
  const stop = new AbortController();
  const readFonts = fontReader(host.ownerDocument, how.editor, stop.signal);
  const sight = createSight();
  const canvas = createDrawnLayer(host, over, how.again);
  const dots = createDots(host, over, how.again);
  /** The graphics card has painted the things, or they are seen as dots. */
  let isDrawn = false;
  /** The things around the pointer, where it was last. */
  let near: readonly ThingId[] = [];
  let outlines: ReturnType<typeof createOutlines> | undefined;
  /** The things as they are drawn now. */
  const sceneNow = (): Scene => {
    const editor = how.editor();
    const scene = editor.scene();
    if (editor.state().seenAs !== 'outlines') return scene;
    outlines ??= createOutlines(editor.measure);
    return outlines(scene);
  };
  const drawSvg = (seen: Seen): void => {
    const editor = how.editor();
    const scene = sceneNow();
    // In a small drawing all of them are there, as without the canvas
    const things: readonly Mark[] =
      isDrawn && isLarge(scene) ? near.flatMap((id) => scene.markOf(id) ?? []) : seen.marks;
    const { view, seenAs } = editor.state();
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
          {
            transform,
            'data-unseen': isDrawn ? '' : undefined,
            'data-outlines': seenAs === 'outlines' ? '' : undefined,
            style: 'isolation:isolate',
          },
          things,
          'things',
        ),
      ]),
    );
  };
  return {
    draw() {
      readFonts();
      const editor = how.editor();
      const { view, seenAs } = editor.state();
      const size = how.screen();
      const seen = sight(sceneNow(), view, size);
      const moves = editor.signs().flow === 'on';
      if (seenAs !== 'dots') dots.hide();
      if (seenAs === undefined) isDrawn = canvas.draw(seen.marks, view, size, moves);
      else {
        canvas.hide();
        isDrawn = seenAs === 'dots' && dots.draw({ marks: seen.marks, view, size });
      }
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
      stop.abort();
      canvas.destroy();
      dots.destroy();
    },
  };
}
