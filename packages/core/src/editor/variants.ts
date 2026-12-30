/**
 * Variants: components that belong together, like a button and the same one that cannot be pressed. Each is a component of
 * its own, and a copy goes from one to another without losing what was changed in it.
 */
import type { ThingId } from '../brands';
import { holdsBox } from '../canvas/geometry';
import type { Component } from '../component';
import { newId } from '../id';
import type { Diagram, Page, Shape } from '../model';
import { around, familyOf, type Family } from '../shapes/place';
import { nameOf } from './componentNames';
import { rehomed } from './containers';
import { loose } from './copies';
import type { Editor } from './editor';
import { inserted, moved, patched, renamed } from './edits';
import { mainsOf, type Main } from './linking';
import {
  isSameKind,
  kindOf,
  nearestTo,
  traitStates,
  withoutTrait,
  withTrait,
  type TraitState,
} from './traits';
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
  /** In what the variants differ; none for a component that has no variants. */
  readonly traits: readonly TraitState[];
  /** Whether another variant is called the same, which no copy can become. */
  readonly hasTwin: boolean;
  readonly all: readonly { readonly id: string; readonly kind: string }[];
  /** Which one it becomes, and by what, while the screens are tried. */
  readonly turns: Readonly<Record<Turn, string | undefined>>;
};

const setOf = (main: Main | undefined): ThingId | undefined => main?.shape.component?.set;
/** The components of a set, from the first page on; one without a set is alone. */
const siblings = (diagram: Diagram, main: Main): Main[] => {
  const set = setOf(main);
  return set === undefined ? [main] : mainsOf(diagram).filter((one) => setOf(one) === set);
};

const componentsIn = (mains: readonly Main[]): { id: string; component: Component }[] =>
  mains.flatMap(({ shape: { id, component } }) =>
    component === undefined ? [] : [{ id, component }],
  );

/** Between one variant and the next, on the sheet. */
const APART = 40;

/** A variant of what stands in a frame stands in that too, where there is room, and else on the right of it: over the frame it would look as if it were in it. */
function withinScreen(
  editor: Editor,
  page: Page,
  { from, id }: { from: ThingId; id: ThingId },
): Page {
  const scene = editor.scene();
  const { family } = scene;
  const thing = family.byId.get(from);
  const outer = thing === undefined ? [] : around(family, thing);
  const home = outer[0];
  const screen = outer.findLast((one) => one.kind === 'shape' && one.section !== true);
  const [box, room, whole] = [
    editor.boundsIn(page, [id]),
    home?.kind === 'shape' ? scene.placed.get(home.id)?.box : undefined,
    screen === undefined ? undefined : scene.placed.get(screen.id)?.box,
  ];
  if (box === undefined || home?.kind !== 'shape' || room === undefined || whole === undefined)
    return page;
  if (home.stack === undefined && holdsBox(room, box)) return rehomed(page, [id], home.id);
  return moved(page, [id], { x: whole.x + whole.width + APART - box.x, y: 0 });
}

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
    return [only, ...around(family, only)].flatMap((one) => {
      const main = originOf(one);
      return one.kind === 'shape' && setOf(main) !== undefined && main !== undefined
        ? [{ main, copy: one }]
        : [];
    })[0];
  };
  /** Changes what makes some shapes components, on all pages. */
  const renameAll = (
    ids: ReadonlySet<string>,
    change: (component: Component) => Component,
    group?: string,
  ): void => {
    editor.editAll(
      (diagram) => ({
        ...diagram,
        pages: diagram.pages.map((page) =>
          patched(page, ids, (thing) =>
            thing.kind === 'shape' && thing.component !== undefined
              ? { ...thing, component: change(thing.component) }
              : thing,
          ),
        ),
      }),
      group,
    );
  };
  /** The chosen component with variants, and those. */
  const ownSet = (): { id: string; ids: ReadonlySet<string>; count: number } | undefined => {
    const at = found();
    const now = at?.main.shape.component;
    if (at === undefined || at.copy !== undefined || now?.set === undefined) return undefined;
    const all = componentsIn(siblings(editor.diagram(), at.main));
    const { length } = traitStates(
      all.map((one) => one.component),
      now,
    );
    return { id: at.main.shape.id, ids: new Set(all.map(({ id }) => id)), count: length };
  };
  const become = (id: string): void => {
    const at = found();
    const to = mainsOf(editor.diagram()).find(({ shape }) => shape.id === id);
    if (at?.copy === undefined || to === undefined || to.shape.id === at.main.shape.id) return;
    const { main, copy } = at;
    const diagram = editor.diagram();
    editor.edit((page) => switched(page, copy.id, { diagram, from: main, to }));
  };
  return {
    /** The variants that the chosen component or copy can be; nothing for what has to do with none. */
    variants(): VariantState | undefined {
      const at = found();
      if (at === undefined) return undefined;
      const { main, copy } = at;
      const all = setOf(main) === undefined ? [] : componentsIn(siblings(editor.diagram(), main));
      const { component } = main.shape;
      const known = (id: string | undefined): string | undefined =>
        all.some((one) => one.id === id) ? id : undefined;
      return {
        name: nameOf(main),
        isMain: copy === undefined,
        now: main.shape.id,
        traits:
          component === undefined || all.length === 0
            ? []
            : traitStates(
                all.map((one) => one.component),
                component,
              ),
        hasTwin:
          component !== undefined &&
          all.some((one) => one.id !== main.shape.id && isSameKind(one.component, component)),
        all: all.map((one) => ({ id: one.id, kind: kindOf(one.component) })),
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
        thing.kind === 'shape' && thing.component !== undefined
          ? {
              ...thing,
              component: {
                ...withTrait(thing.component, 0, { value: kind }),
                press: undefined,
                hover: undefined,
              },
            }
          : thing,
      );
      const here = siblings(editor.diagram(), main).filter((one) => one.page === page.id);
      const all = editor.boundsIn(
        page,
        here.map(({ shape }) => shape.id),
      );
      const box = editor.boundsIn(next, [made.id]);
      const by = all === undefined || box === undefined ? 0 : all.y + all.height + APART - box.y;
      const below = moved(next, [made.id], { x: 0, y: by });
      editor.edit(() => withinScreen(editor, below, { from: id, id: made.id }), {
        select: [made.id],
      });
      show();
    },
    /** Makes the chosen copy one of another variant. */
    switchVariant: become,
    /** Makes the chosen copy the variant with that value which is otherwise most like it. `at` counts the ways to differ from 0. */
    switchTrait(at: number, value: string): void {
      const here = found();
      const now = here?.main.shape.component;
      if (here?.copy === undefined || now === undefined) return;
      const all = componentsIn(siblings(editor.diagram(), here.main));
      const to = nearestTo(all, now, { at, value });
      if (to !== undefined) become(to.id);
    },
    nameVariant(kind: string, at = 0): void {
      const own = ownSet();
      if (own === undefined) return;
      const change = (one: Component): Component => withTrait(one, at, { value: kind });
      renameAll(new Set([own.id]), change, `${own.id} kind ${String(at)}`);
    },
    /** One more way for the variants of the chosen component to differ. All of them begin with the same value. */
    addTrait(name: string, value: string): void {
      const own = ownSet();
      if (own === undefined) return;
      renameAll(own.ids, (one) => withTrait(one, own.count, { name, value }));
    },
    nameTrait(at: number, name: string): void {
      const own = ownSet();
      if (own === undefined) return;
      renameAll(own.ids, (one) => withTrait(one, at, { name }), `${own.id} trait ${String(at)}`);
    },
    /** Takes away one way to differ. The variants stay, even where two are now called the same. */
    removeTrait(at: number): void {
      const own = ownSet();
      if (own === undefined || own.count < 2) return;
      renameAll(own.ids, (one) => withoutTrait(one, at));
    },
    /** What the copies of the chosen component become while the screens are tried; none is no other. */
    turnTo(by: Turn, id: string | undefined): void {
      const own = ownSet();
      if (own === undefined) return;
      renameAll(new Set([own.id]), (one) => ({ ...one, [by]: id }), `${own.id} ${by}`);
    },
    /** Names or explains the chosen component, and its variants with it. */
    describeComponent(change: Partial<Pick<Component, 'name' | 'note' | 'site'>>): void {
      const at = found();
      if (at === undefined || at.copy !== undefined) return;
      const ids = siblings(editor.diagram(), at.main).map(({ shape }) => shape.id);
      renameAll(
        new Set(ids),
        (one) => ({ ...one, ...change }),
        `${at.main.shape.id} ${Object.keys(change).join(' ')}`,
      );
    },
  };
}
