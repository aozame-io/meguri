/** Folders of pages: pages with the same name for theirs, which stand beside each other. And the order of all. */
import type { Page } from '../model';
import type { Editor } from './editor';

/** A folder with its pages, or a page that is in none. */
export type PageRun = { readonly folder: string | undefined; readonly pages: readonly Page[] };

function pageRuns(pages: readonly Page[]): readonly PageRun[] {
  const starts = pages.flatMap(({ folder }, i) =>
    i > 0 && folder !== undefined && folder === pages[i - 1]?.folder ? [] : [i],
  );
  return starts.map((start, i) => ({
    folder: pages[start]?.folder,
    pages: pages.slice(start, starts[i + 1]),
  }));
}

/** Beside a page, or beside the name of a folder: before that, all of the folder, and after it, its first page. */
export type PageSpot = {
  readonly beside: { readonly page: string } | { readonly folder: string };
  readonly where: 'before' | 'after';
};

const ORDER = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const named = (a: { name: string }, b: { name: string }): number => ORDER.compare(a.name, b.name);
const inFolder = (page: Page, folder: string | undefined): Page =>
  page.folder === folder ? page : { ...page, folder };

export function pageFolderCommands(editor: Editor) {
  const change = (to: (pages: readonly Page[]) => readonly Page[]): void =>
    editor.editAll((diagram) => {
      const pages = to(diagram.pages);
      const isSame =
        pages.length === diagram.pages.length &&
        pages.every((page, i) => page === diagram.pages[i]);
      return isSame ? diagram : { ...diagram, pages };
    });
  const runs = (): readonly PageRun[] => pageRuns(editor.diagram().pages);
  const folders = (): readonly string[] => [
    ...new Set(editor.diagram().pages.flatMap(({ folder }) => folder ?? [])),
  ];
  /** By how much the page that is shown goes on: past one page in its folder, and past a whole one outside. */
  const stride = (by: 1 | -1): number => {
    const page = editor.drawn();
    const all = runs();
    const at = all.findIndex(({ pages }) => pages.includes(page));
    if (page.folder === undefined) return all[at + by]?.pages.length ?? 0;
    const own = all[at]?.pages ?? [];
    return own[own.indexOf(page) + by] === undefined ? 0 : 1;
  };
  return {
    pageRuns: runs,
    pageFolders: folders,
    canMovePage: (by: 1 | -1): boolean => stride(by) > 0,
    /** Moves the page that is shown before the one in front of it, or behind the next one. */
    movePage(by: 1 | -1): void {
      const [page, at, far] = [editor.drawn(), editor.place(), stride(by)];
      if (far > 0) change((pages) => pages.toSpliced(at, 1).toSpliced(at + by * far, 0, page));
    },
    /** Puts the page that is shown at the end of a folder, which can be a new one. Without a name, it is in none. */
    putInFolder(name: string | undefined): void {
      const page = editor.drawn();
      if (page.folder === name) return;
      change((pages) => {
        const others = pages.filter((one) => one !== page);
        const next = inFolder(page, name);
        // Out of its folder it stands behind that, and in a new one where it was
        const last = others.findLastIndex(({ folder }) => folder === (name ?? page.folder));
        const isNew = name !== undefined && last === -1;
        const behind = isNew ? others.findLastIndex(({ folder }) => folder === page.folder) : last;
        const isLoose = page.folder === undefined && isNew;
        const at = isLoose || behind === -1 ? pages.indexOf(page) : behind + 1;
        return others.toSpliced(at, 0, next);
      });
    },
    /** Another name for a folder. With that of another one, both are one. Without a name, its pages are in none. */
    renameFolder(name: string, next: string | undefined): void {
      if (name === next) return;
      change((pages) => {
        const own = pages.filter(({ folder }) => folder === name);
        const isThere = next !== undefined && pages.some(({ folder }) => folder === next);
        if (!isThere)
          return pages.map((page) => (page.folder === name ? inFolder(page, next) : page));
        const others = pages.filter(({ folder }) => folder !== name);
        const at = others.findLastIndex(({ folder }) => folder === next) + 1;
        return others.toSpliced(at, 0, ...own.map((page) => inFolder(page, next)));
      });
    },
    /** By their names, with `Page 2` before `Page 10`. The pages of a folder stay together, and stand by its name. */
    sortPages(): void {
      change((pages) => {
        const loose = pages.filter(({ folder }) => folder === undefined);
        const all = [
          ...loose.map((page) => ({ name: page.name, pages: [page] })),
          ...folders().map((name) => ({
            name,
            pages: pages.filter(({ folder }) => folder === name).toSorted(named),
          })),
        ];
        return all.toSorted(named).flatMap((run) => run.pages);
      });
    },
    /** Moves a page, or a whole folder, to another place. A page is in the folder of the one that it is put beside. */
    placePages(what: PageSpot['beside'], { beside, where }: PageSpot): void {
      change((pages) => {
        const isMoved = (page: Page): boolean =>
          'page' in what ? page.id === what.page : page.folder === what.folder;
        const [own, others] = [pages.filter(isMoved), pages.filter((page) => !isMoved(page))];
        const target =
          'page' in beside
            ? others.find(({ id }) => id === beside.page)
            : others.find(({ folder }) => folder === beside.folder);
        if (own.length === 0 || target === undefined) return pages;
        const { folder } = target;
        const isIn = (page: Page): boolean =>
          folder === undefined ? page === target : page.folder === folder;
        const [first, last] = [others.findIndex(isIn), others.findLastIndex(isIn)];
        if ('folder' in what)
          return others.toSpliced(where === 'before' ? first : last + 1, 0, ...own);
        if ('folder' in beside) {
          const to = where === 'before' ? undefined : folder;
          return others.toSpliced(first, 0, ...own.map((page) => inFolder(page, to)));
        }
        const at = others.indexOf(target) + (where === 'before' ? 0 : 1);
        return others.toSpliced(at, 0, ...own.map((page) => inFolder(page, folder)));
      });
    },
  };
}
