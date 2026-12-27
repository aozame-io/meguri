/** Shows all of the page, and keeps it so while its screen changes. */
import { grow } from '../canvas/geometry';
import { fitted, type Size, type View } from '../canvas/view';
import type { Editor } from './editor';

export function wholeView(editor: Editor, screen: () => Size) {
  /** The view that shows everything, as `fit` last set it. */
  let whole: View | undefined;
  /** Shows everything, or all of these, not larger than it is. */
  const fit = (ids?: readonly string[]): void => {
    const box = editor.bounds(ids);
    const size = screen();
    if (box !== undefined && size.width > 0) editor.set({ view: fitted(grow(box, 1), size) });
    whole = ids === undefined ? editor.state().view : undefined;
  };
  /** Shows everything again after the screen has another size, unless somebody has moved or zoomed the page since. */
  const refit = (): void => {
    if (editor.state().view === whole) fit();
  };
  return { fit, refit };
}
