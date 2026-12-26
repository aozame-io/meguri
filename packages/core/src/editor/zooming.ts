/** How large the sheet is seen. */
import { nextStep, zoomedAt, type Size } from '../canvas/view';
import type { Editor } from './editor';

export function zoomCommands(editor: Editor, screen: () => Size) {
  const zoomTo = (scale: number): void => {
    const { width, height } = screen();
    editor.set({ view: zoomedAt(editor.state().view, { x: width / 2, y: height / 2 }, scale) });
  };
  return {
    zoomTo,
    zoomBy(by: 1 | -1): void {
      zoomTo(nextStep(editor.state().view.scale, by));
    },
    /** After its height has changed: what was in the middle when it was `times` as high is there again. */
    keepMiddle(times: number): void {
      const { x, y, scale } = editor.state().view;
      editor.set({ view: { scale, x, y: y + ((times - 1) * screen().height) / 2 / scale } });
    },
  };
}
