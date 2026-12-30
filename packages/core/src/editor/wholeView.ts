/** Shows all of the page, and keeps it so while its screen changes. */
import type { ThingId } from '../brands';
import { boxAround, grow } from '../canvas/geometry';
import { fitted, fittedLong, holding, type Size, type View } from '../canvas/view';
import { formIn } from '../form/paper';
import { cornersOn } from '../shapes/place';
import type { Editor } from './editor';
import { meets, sightOf } from './sight';

export function wholeView(editor: Editor, screen: () => Size) {
  /** The view that shows everything, as `fit` last set it. */
  let whole: View | undefined;
  /** Shows everything, or all of these, not larger than it is. */
  const fit = (ids?: readonly ThingId[]): void => {
    const box = editor.bounds(ids);
    const size = screen();
    // A long form is read from its top, as a page is
    const isForm = ids === undefined && formIn(editor.page()) !== undefined;
    if (box !== undefined && size.width > 0)
      editor.set({ view: (isForm ? fittedLong : fitted)(grow(box, 1), size) });
    whole = ids === undefined ? editor.state().view : undefined;
  };
  /** Shows everything again after the screen has another size, unless somebody has moved or zoomed the page since. */
  const refit = (): void => {
    if (editor.state().view === whole) fit();
  };
  /** Whether nothing of the page is in sight. */
  const isOut = (): boolean => {
    const { order, placed, lines } = editor.scene();
    const size = screen();
    if (size.width === 0 || size.height === 0) return false;
    const sight = sightOf(editor.state().view, size);
    const boxOf = ({ id }: { id: ThingId }) => {
      const shape = placed.get(id);
      return boxAround(shape ? cornersOn(shape) : (lines.get(id)?.points ?? []));
    };
    // Mostly one of the first is there, and the others are not looked at
    const isSeen = order.some((thing) => {
      const box = boxOf(thing);
      return box !== undefined && meets(box, sight);
    });
    return !isSeen && order.some((thing) => boxOf(thing) !== undefined);
  };
  let isLost = false;
  return {
    fit,
    refit,
    /** The view, moved back to where the drawing cannot get lost. A form is held as a page is. */
    hold(view: View): View {
      const box = editor.bounds();
      const size = screen();
      return box === undefined || size.width === 0
        ? view
        : holding(view, box, size, formIn(editor.page()) !== undefined);
    },
    /** Looks whether the drawing is lost, whenever it was drawn anew. */
    look(): void {
      isLost = isOut();
    },
    /**
     * Whether nothing of the page was in sight when it was last drawn, so that somebody has to be led back to it. What the app draws in
     * between has the same answer, or it would not see that it changes.
     */
    isLost: (): boolean => isLost,
  };
}
