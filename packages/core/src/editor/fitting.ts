/**
 * A part of a catalog begins in a box of a standard size, and says a moment later how large it is. Then its box follows
 * it, until somebody gives the box another size. What was there when the drawing was opened stays as it is.
 */
import type { Box } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { fromCatalog, hasStandardSize } from '../catalog/placed';
import type { Shape } from '../model';
import type { Editor } from './editor';
import { patched } from './edits';

/** What is as wide as a part of its window would else get smaller each time. */
const MOST_TIMES = 4;

/** After so long without another size, in milliseconds, the last one is that of the story. */
const QUIET = 200;

/** A bar to scroll with takes less than this. */
const BAR = 20;
/** What fills its window says less than that while a bar is there, which goes as soon as the box is high enough. */
const wideAs = (box: Size, { width }: Size): number =>
  width < box.width && box.width - width < BAR ? box.width : width;

type Fitted = {
  /** The sizes that it had from here, also before a step back. */
  readonly sizes: Set<string>;
  /** What it showed the last time, and how often its box followed that. */
  shows: string;
  times: number;
};
const textOf = ({ width, height }: Size): string => `${String(width)} ${String(height)}`;

export function createFitting(editor: Editor, onDraw: () => void) {
  const waiting = new Map<string, Size>();
  const settling = new Map<string, ReturnType<typeof setTimeout>>();
  const fitted = new Map<string, Fitted>();

  /** Whether it came to the page since the drawing was opened. */
  const isNew = (id: string): boolean =>
    editor
      .state()
      .history.past.some(({ value }) =>
        value.diagram.pages.every(({ things }) => things.every((thing) => thing.id !== id)),
      );
  const boxFor = (shape: Shape, size: Size, before: Fitted | undefined): Box | undefined => {
    const { box } = shape;
    const isFirst = before === undefined;
    if (isFirst ? !hasStandardSize(box) || !isNew(shape.id) : !before.sizes.has(textOf(box)))
      return undefined;
    const isSame = before?.shows === JSON.stringify(fromCatalog(shape));
    if (isSame && before.times >= MOST_TIMES) return undefined;
    const { height } = size;
    // The same thing gets no narrower: its width may go by the one of the box
    const width = isSame ? Math.max(box.width, size.width) : wideAs(box, size);
    if (!isFirst) return { ...box, width, height };
    // Its middle is where it was put
    const [x, y] = [box.x + (box.width - width) / 2, box.y + (box.height - height) / 2];
    return { x: Math.round(x), y: Math.round(y), width, height };
  };
  const fit = (id: string, size: Size): void => {
    const shape = editor.page().things.find((thing) => thing.id === id);
    if (shape?.kind !== 'shape') return;
    const before = fitted.get(id);
    const box = boxFor(shape, size, before);
    if (box === undefined) return;
    const shows = JSON.stringify(fromCatalog(shape));
    fitted.set(id, {
      sizes: new Set([...(before?.sizes ?? []), textOf(shape.box), textOf(box)]),
      shows,
      times: before?.shows === shows ? before.times + 1 : 1,
    });
    editor.amend((page) =>
      patched(page, [id], (one) => (one.kind === 'shape' ? { ...one, box } : one)),
    );
  };

  return {
    /** `isRestless`: others may follow at once. Storybook also tells what its page has before the story is there. */
    heard: (id: string, size: Size, isRestless = false): void => {
      clearTimeout(settling.get(id));
      const take = (): void => {
        waiting.set(id, size);
        onDraw();
      };
      if (isRestless) settling.set(id, setTimeout(take, QUIET));
      else take();
    },
    stop: (): void => {
      settling.forEach((timer) => {
        clearTimeout(timer);
      });
    },
    /** Asked for each time that the drawing is drawn: what is dragged now, or not on the page yet, waits. */
    follow: (): void => {
      if (waiting.size === 0 || editor.state().draft !== undefined) return;
      const now = [...waiting];
      waiting.clear();
      now.forEach(([id, size]) => {
        fit(id, size);
      });
    },
  };
}
