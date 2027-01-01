/** Takes away what is chosen. */
import type { Editor } from './editor';
import { trunkOf, withBranches } from './minds';
import { cellsAmong, cleared } from './tableEdits';

/** Of a mind map whole branches go, and the keyboard goes on from what they came from. Cells only lose what is in them. */
export function removeChosen(editor: Editor): void {
  const [page, chosen] = [editor.page(), editor.selection()];
  const ids = withBranches(page, chosen);
  editor.edit((now) => cleared(now, ids), {
    select: [...cellsAmong(editor.scene().family, chosen), ...trunkOf(page, chosen)],
  });
}
