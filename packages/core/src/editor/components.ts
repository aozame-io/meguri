/** What is done with components: made out of what is chosen, put on the page as copies, and copies let go again. */
import { NO_THING, type ThingId } from '../brands';
import type { Diagram, Page, Shape, Thing } from '../model';
import { around, familyOf, withInner } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { nameOf } from './componentNames';
import { loose, topmost } from './copies';
import type { Editor } from './editor';
import { patched, renewed } from './edits';
import { grouped } from './groups';
import { alike } from './likeness';
import { copyAround, mainsOf, type Main } from './linking';

/** A component of the drawing, as a list shows it. */
export type Listed = {
  readonly id: string;
  /** Its own name, or the first line that is written in it. */
  readonly name: string | undefined;
  /** What it is for. */
  readonly note: string | undefined;
  /** What `Commands.stamp` puts on the page as a copy. */
  readonly things: readonly Thing[];
  /** The page that it stands on. */
  readonly page: string;
};
export type ComponentState =
  | { readonly kind: 'main'; readonly shape: Shape; readonly name: string | undefined }
  | {
      readonly kind: 'copy';
      readonly shape: Shape;
      readonly name: string | undefined;
      /** What the kit is called that its component comes from. */
      readonly kit: string | undefined;
      /** What its component says of itself. */
      readonly note: string | undefined;
      readonly site: string | undefined;
    };

const listed = new WeakMap<Main, Listed>();
/** The components of a drawing itself, from the first page on, and not of its kits. Of those that are variants, the first one stands for all. */
export const componentsOf = (diagram: Diagram): Listed[] => {
  const sets = new Set<string>();
  return mainsOf(diagram).flatMap((main) => {
    const set = main.shape.component?.set;
    if (set !== undefined && sets.has(set)) return [];
    if (set !== undefined) sets.add(set);
    const page = diagram.pages.find(({ id }) => id === main.page);
    if (page === undefined) return [];
    const before = listed.get(main);
    if (before !== undefined) return [before];
    const { id } = main.shape;
    const { note } = main.shape.component ?? {};
    const next = { id, name: nameOf(main), note, things: loose(page, [id]), page: page.id };
    listed.set(main, next);
    return [next];
  });
};

/** The copy as a thing of its own. What lies in it and is a copy of another component stays one of that. */
function released(page: Page, copy: Shape, main: Main): Page {
  const inside = withInner(familyOf(page.things), [copy.id]);
  const originals = new Map(main.things.map((thing) => [thing.id, thing]));
  return patched(page, inside, (thing) => {
    const original = originals.get(thing.copyOf ?? NO_THING);
    return original === undefined ? thing : { ...thing, copyOf: original.copyOf };
  });
}

export function componentCommands(editor: Editor, show: () => void) {
  /** The chosen things that can be a component together, outside of others and their copies. */
  const loners = (): readonly ThingId[] => {
    const { family } = editor.scene();
    const ids = topmost(editor.page(), editor.selection());
    const areFree = ids.every((id) => {
      const thing = family.byId.get(id);
      if (thing === undefined || spotOf(family, thing) !== undefined) return false;
      if (thing.kind === 'shape' && thing.placed !== undefined) return false;
      return [thing, ...around(family, thing)].every(
        (one) => one.copyOf === undefined && (one.kind !== 'shape' || one.component === undefined),
      );
    });
    const [only] = ids;
    if (!areFree || only === undefined) return [];
    return ids.length > 1 || family.byId.get(only)?.kind === 'shape' ? ids : [];
  };
  const copyChosen = () => {
    const [only, second] = editor.chosen();
    if (only === undefined || second !== undefined) return undefined;
    return copyAround(editor.diagram(), familyOf(editor.page().things), only);
  };
  return {
    canMakeComponent: (): boolean => !editor.state().fixed && loners().length > 0,
    /** Makes one component of what is chosen; of several things, their group. */
    makeComponent(): void {
      const ids = loners();
      if (ids.length === 0) return;
      const page = editor.page();
      const { page: whole, ids: made } =
        ids.length > 1 ? (grouped(page, ids, editor.layer()) ?? { page, ids: [] }) : { page, ids };
      const [id] = made;
      if (id === undefined) return;
      const marked = patched(whole, [id], (thing) =>
        thing.kind === 'shape'
          ? { ...thing, name: undefined, component: { name: thing.name ?? '' } }
          : thing,
      );
      // Copies are found by the id alone, and pages of a file may hold the same ones
      const others = new Set(
        editor
          .diagram()
          .pages.flatMap((one) => (one.id === page.id ? [] : one.things.map((thing) => thing.id))),
      );
      const taken = [...withInner(familyOf(marked.things), [id])].filter((one) => others.has(one));
      const { page: next, idOf } = renewed(marked, taken);
      editor.edit(() => next, { select: [idOf(id)] });
    },
    /** What the only chosen thing has to do with components: it is one, or it is or lies in a copy of one. */
    component(): ComponentState | undefined {
      const [only, second] = editor.chosen();
      if (only === undefined || second !== undefined) return undefined;
      const own = mainsOf(editor.diagram()).find(({ shape }) => shape.id === only.id);
      if (own !== undefined) return { kind: 'main', shape: own.shape, name: nameOf(own) };
      const found = copyChosen();
      if (found === undefined) return undefined;
      const { copy, main } = found;
      const kit = editor.diagram().kits?.find(({ page }) => page.id === main.page)?.name;
      const { note, site } = main.shape.component ?? {};
      return { kind: 'copy', shape: copy, name: nameOf(main), kit, note, site };
    },
    /** Makes the copy like its component in everything. */
    resetCopy(): void {
      const found = copyChosen();
      if (found === undefined) return;
      const { copy, main } = found;
      editor.edit((page) => alike(page, copy.id, { old: main, main, whole: true }));
    },
    /** Lets the copy be a thing of its own, or the component one that has no copies. */
    detach(): void {
      const found = copyChosen();
      if (found !== undefined) {
        editor.edit((page) => released(page, found.copy, found.main), { select: [found.copy.id] });
        return;
      }
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) =>
          thing.kind === 'shape' && thing.component !== undefined
            ? { ...thing, component: undefined }
            : thing,
        ),
      );
    },
    /** Shows the component that the chosen copy is one of. One of a kit is on no page. */
    showComponent(): void {
      const found = copyChosen();
      if (found === undefined) return;
      const { page, shape } = found.main;
      if (editor.diagram().pages.every(({ id }) => id !== page)) return;
      if (page !== editor.page().id) editor.showPage(page);
      editor.select([shape.id]);
      show();
    },
  };
}
