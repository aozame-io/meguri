/**
 * Variants: components that belong together, like a button and the same one that cannot be pressed. Each is a component of
 * its own, and a copy goes from one to another without losing what was changed in it.
 */
import type { Component } from '../component';
import { newId } from '../id';
import type { Diagram, Shape } from '../model';
import { around, familyOf, type Family } from '../shapes/place';
import { nameOf } from './componentNames';
import { loose } from './copies';
import type { Editor } from './editor';
import { inserted, moved, patched, renamed } from './edits';
import { mainsOf, type Main } from './linking';
import { originIn, switched } from './varying';

/** What makes a copy another variant while the screens are tried. */
export type Turn = 'press' | 'hover';
export type VariantState = {
  /** Of the component that the variants belong to. */
  readonly name: string | undefined;
  /** Whether a component itself is chosen, and not a copy. */
  readonly isMain: boolean;
  /** The one that is chosen, or that the copy is one of. */
  readonly now: string;
  readonly all: readonly { readonly id: string; readonly kind: string }[];
  /** Which one it becomes, and by what, while the screens are tried. */
  readonly turns: Readonly<Record<Turn, string | undefined>>;
};

const setOf = (main: Main | undefined): string | undefined => main?.shape.component?.set;
/** The components of a set, from the first page on; one without a set is alone. */
const siblings = (diagram: Diagram, main: Main): Main[] => {
  const set = setOf(main);
  return set === undefined ? [main] : mainsOf(diagram).filter((one) => setOf(one) === set);
};

/** Between one variant and the next, on the sheet. */
const APART = 40;

export function variantCommands(editor: Editor, show: () => void) {
  type Found = { main: Main; copy: Shape | undefined };
  /** The nearest component or copy with variants that the only chosen thing is or lies in. */
  const found = (): Found | undefined => {
    const [only, second] = editor.chosen();
    if (only === undefined || second !== undefined) return undefined;
    const diagram = editor.diagram();
    const own = mainsOf(diagram).find(({ shape }) => shape.id === only.id);
    if (own !== undefined) return { main: own, copy: undefined };
    const family: Family = familyOf(editor.page().things);
    const originOf = originIn(diagram);
    for (const one of [only, ...around(family, only)]) {
      const main = originOf(one);
      if (one.kind === 'shape' && setOf(main) !== undefined && main !== undefined)
        return { main, copy: one };
    }
    return undefined;
  };
  /** Changes what makes some shapes components, on all pages. */
  const renameAll = (ids: ReadonlySet<string>, change: Partial<Component>, group: string): void => {
    editor.editAll(
      (diagram) => ({
        ...diagram,
        pages: diagram.pages.map((page) =>
          patched(page, ids, (thing) =>
            thing.kind === 'shape' && thing.component !== undefined
              ? { ...thing, component: { ...thing.component, ...change } }
              : thing,
          ),
        ),
      }),
      group,
    );
  };
  return {
    /** The variants that the chosen component or copy can be; nothing for what has to do with none. */
    variants(): VariantState | undefined {
      const at = found();
      if (at === undefined) return undefined;
      const { main, copy } = at;
      const all = setOf(main) === undefined ? [] : siblings(editor.diagram(), main);
      const { component } = main.shape;
      const known = (id: string | undefined): string | undefined =>
        all.some(({ shape }) => shape.id === id) ? id : undefined;
      return {
        name: nameOf(main),
        isMain: copy === undefined,
        now: main.shape.id,
        all: all.map(({ shape }) => ({ id: shape.id, kind: shape.component?.kind ?? '' })),
        turns: { press: known(component?.press), hover: known(component?.hover) },
      };
    },
    /** Adds a second one of the chosen component below it. `first` is what the component is called beside others. */
    addVariant(kind: string, first: string): void {
      const at = found();
      if (at === undefined || at.copy !== undefined) return;
      const { main } = at;
      const set = setOf(main) ?? newId();
      const { id } = main.shape;
      const name = nameOf(main) ?? '';
      const page = patched(editor.page(), [id], (thing) =>
        thing.kind !== 'shape' || thing.component === undefined
          ? thing
          : {
              ...thing,
              component: { ...thing.component, name, set, kind: thing.component.kind ?? first },
            },
      );
      // A component inside it is not made twice: the variant has a copy of that
      const fresh = renamed(loose(page, [id]), editor.layer(), (one) => one !== id);
      const made = fresh.find((thing) => thing.kind === 'shape' && thing.component !== undefined);
      if (made === undefined) return;
      const next = patched(inserted(page, fresh), [made.id], (thing) =>
        thing.kind === 'shape' ? { ...thing, component: { name, set, kind } } : thing,
      );
      const here = siblings(editor.diagram(), main).filter((one) => one.page === page.id);
      const all = editor.boundsIn(
        page,
        here.map(({ shape }) => shape.id),
      );
      const box = editor.boundsIn(next, [made.id]);
      const by = all === undefined || box === undefined ? 0 : all.y + all.height + APART - box.y;
      editor.edit(() => moved(next, [made.id], { x: 0, y: by }), { select: [made.id] });
      show();
    },
    /** Makes the chosen copy one of another variant. */
    switchVariant(id: string): void {
      const at = found();
      const to = mainsOf(editor.diagram()).find(({ shape }) => shape.id === id);
      if (at?.copy === undefined || to === undefined || to.shape.id === at.main.shape.id) return;
      const { main, copy } = at;
      const diagram = editor.diagram();
      editor.edit((page) => switched(page, copy.id, { diagram, from: main, to }));
    },
    nameVariant(kind: string): void {
      const at = found();
      if (at === undefined || at.copy !== undefined || setOf(at.main) === undefined) return;
      const { id } = at.main.shape;
      renameAll(new Set([id]), { kind }, `${id} kind`);
    },
    /** What the copies of the chosen component become while the screens are tried; none is no other. */
    turnTo(by: Turn, id: string | undefined): void {
      const at = found();
      if (at === undefined || at.copy !== undefined || setOf(at.main) === undefined) return;
      const own = at.main.shape.id;
      renameAll(new Set([own]), { [by]: id }, `${own} ${by}`);
    },
    /** Names the chosen component, and its variants with it. */
    nameComponent(name: string): void {
      const at = found();
      if (at === undefined || at.copy !== undefined) return;
      const ids = siblings(editor.diagram(), at.main).map(({ shape }) => shape.id);
      renameAll(new Set(ids), { name }, `${at.main.shape.id} name`);
    },
  };
}
