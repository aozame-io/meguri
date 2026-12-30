/** The pages as a whole: a second one of a page, and where they stand. */
import { NO_THING, PageId, ThingId, sure } from '../brands';
import { forCopies } from '../file/actions';
import { newId } from '../id';
import type { Page, Thing } from '../model';
import type { Editor } from './editor';
import { renamed } from './edits';
import { pageFolderCommands } from './pageFolders';

/** A page with the same things under ids of their own. What people said stays with the first one. */
function secondOf(page: Page, name: string): Page {
  const fresh = renamed(page.things, NO_THING, () => true);
  const ids = new Map(page.things.map(({ id }, i) => [id, fresh[i]?.id ?? id]));
  const linkOf = (link: string): string =>
    forCopies(link, (id) => ids.get(sure(ThingId, id)) ?? id);
  const things = page.things.map((thing, i): Thing => {
    const one = fresh[i] ?? thing;
    const made = one.link === undefined ? one : { ...one, link: linkOf(one.link) };
    // The cell that all layers of a file lie in is in nothing itself
    return thing.parent === undefined ? { ...made, parent: undefined } : made;
  });
  const opening = page.opening && { ...page.opening, link: linkOf(page.opening.link) };
  const measures = page.measures?.map(({ from, to }) => ({
    from: ids.get(from) ?? from,
    to: ids.get(to) ?? to,
  }));
  const own = { id: sure(PageId, newId()), name, comments: undefined };
  return { ...page, ...own, things, measures, opening };
}

export function pageCommands(editor: Editor) {
  return {
    ...pageFolderCommands(editor),
    /** Puts a second one of the page that is shown behind it, and shows that. */
    duplicatePage(name: string): void {
      const next = secondOf(editor.drawn(), name);
      const at = editor.place() + 1;
      editor.editAll((diagram) => ({ ...diagram, pages: diagram.pages.toSpliced(at, 0, next) }));
      editor.showPage(next.id);
    },
  };
}
