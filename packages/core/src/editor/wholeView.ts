/** Shows all of the page, and keeps it so while its screen changes. */
import { boxAround, grow } from '../canvas/geometry';
import { fitted, fittedLong, type Size, type View } from '../canvas/view';
import { formIn } from '../form/paper';
import { cornersOn } from '../shapes/place';
import type { Editor } from './editor';
import { meets, sightOf } from './sight';

export function wholeView(editor: Editor, screen: () => Size) {
  /** The view that shows everything, as `fit` last set it. */
  let whole: View | undefined;
  /** Shows everything, or all of these, not larger than it is. */
  const fit = (ids?: readonly string[]): void => {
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
  /** Whether nothing of the page is in sight, so that somebody has to be led back to it. */
  const isLost = (): boolean => {
    const { order, placed, lines } = editor.scene();
    const size = screen();
    if (size.width === 0 || size.height === 0) return false;
    const sight = sightOf(editor.state().view, size);
    const boxes = order.flatMap(({ id }) => {
      const shape = placed.get(id);
      return boxAround(shape ? cornersOn(shape) : (lines.get(id)?.points ?? [])) ?? [];
    });
    return boxes.length > 0 && !boxes.some((box) => meets(box, sight));
  };
  return { fit, refit, isLost };
}
