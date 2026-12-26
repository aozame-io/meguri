/** The pages as a whole: a second one of a page, and their order. */
import { newId } from '../id';
import type { Page, Thing } from '../model';
import type { Editor } from './editor';
import { renamed } from './edits';

/** A page with the same things under ids of their own. What people said stays with the first one. */
function secondOf(page: Page, name: string): Page {
  const fresh = renamed(page.things, '', () => true);
  const things = page.things.map((thing, i): Thing => {
    const made = fresh[i] ?? thing;
    // The cell that all layers of a file lie in is in nothing itself
    return thing.parent === undefined ? { ...made, parent: undefined } : made;
  });
  const ids = new Map(page.things.map(({ id }, i) => [id, things[i]?.id ?? id]));
  const measures = page.measures?.map(({ from, to }) => ({
    from: ids.get(from) ?? from,
    to: ids.get(to) ?? to,
  }));
  return { ...page, id: newId(), name, things, comments: undefined, measures };
}

export function pageCommands(editor: Editor) {
  const place = (): number => editor.diagram().pages.indexOf(editor.page());
  return {
    /** Puts a second one of the page that is shown behind it, and shows that. */
    duplicatePage(name: string): void {
      const next = secondOf(editor.page(), name);
      const at = place() + 1;
      editor.editAll((diagram) => ({ ...diagram, pages: diagram.pages.toSpliced(at, 0, next) }));
      editor.showPage(next.id);
    },
    canMovePage(by: 1 | -1): boolean {
      const to = place() + by;
      return to >= 0 && to < editor.diagram().pages.length;
    },
    /** Moves the page that is shown before the one in front of it, or behind the next one. */
    movePage(by: 1 | -1): void {
      const [page, at] = [editor.page(), place()];
      const { length } = editor.diagram().pages;
      if (at + by < 0 || at + by >= length) return;
      editor.editAll((diagram) => ({
        ...diagram,
        pages: diagram.pages.toSpliced(at, 1).toSpliced(at + by, 0, page),
      }));
    },
  };
}
