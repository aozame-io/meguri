/** Tags: names that things of a page share, to choose, hide and show them together. */
import type { ThingId } from '../brands';
import type { Page } from '../model';
import { familyOf, isLocked, isShown } from '../shapes/place';
import type { Editor } from './editor';
import { patched } from './edits';

export type Tag = {
  readonly name: string;
  /** How many things have it. */
  readonly count: number;
  /** Whether all of them are hidden. */
  readonly hidden: boolean;
};

function tagsOf(page: Page): readonly Tag[] {
  const found = new Map<string, Tag>();
  page.things.forEach(({ tags = [], hidden }) => {
    tags.forEach((name) => {
      const before = found.get(name) ?? { name, count: 0, hidden: true };
      found.set(name, { name, count: before.count + 1, hidden: before.hidden && hidden });
    });
  });
  return [...found.values()].toSorted((a, b) => a.name.localeCompare(b.name));
}

const having = (page: Page, tag: string): ThingId[] =>
  page.things.flatMap(({ id, tags = [] }) => (tags.includes(tag) ? [id] : []));
/** Those that can be chosen: they are seen, and not locked. */
export function openOf(page: Page, ids: readonly ThingId[]): ThingId[] {
  const family = familyOf(page.things);
  return ids.filter((id) => {
    const thing = family.byId.get(id);
    return thing !== undefined && isShown(family, thing) && !isLocked(family, thing);
  });
}

export function tagCommands(editor: Editor) {
  return {
    tags: (): readonly Tag[] => tagsOf(editor.page()),
    /** Gives the chosen things a tag, or takes it from them. */
    putTag(tag: string, on: boolean): void {
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) => {
          const others = (thing.tags ?? []).filter((one) => one !== tag);
          const tags = on ? [...others, tag] : others;
          return { ...thing, tags: tags.length === 0 ? undefined : tags };
        }),
      );
    },
    chooseTag(tag: string): void {
      const page = editor.page();
      editor.select(openOf(page, having(page, tag)));
    },
    /** Hides all that have the tag, or shows them. What is hidden is not chosen any more. */
    hideTag(tag: string, hidden: boolean): void {
      const before = editor.page();
      const page = patched(before, having(before, tag), (thing) => ({ ...thing, hidden }));
      editor.edit(() => page, { select: openOf(page, editor.selection()) });
    },
  };
}
