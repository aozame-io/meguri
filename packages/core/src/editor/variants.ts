/**
 * Variants: components that belong together, like a button and the same one that cannot be pressed. Each is a component of
 * its own, and a copy goes from one to another without losing what was changed in it.
 */
import { newId } from '../id';
import type { Diagram, Page, Shape, Thing } from '../model';
import { around, familyOf, withInner, type Family } from '../shapes/place';
import { nameOf } from './componentNames';
import { loose } from './copies';
import type { Editor } from './editor';
import { inserted, moved, patched, renamed } from './edits';
import { alike } from './likeness';
import { mainsOf, type Main } from './linking';

export type VariantState = {
  /** Of the component that the variants belong to. */
  readonly name: string | undefined;
  /** Whether a component itself is chosen, and not a copy. */
  readonly isMain: boolean;
  /** The one that is chosen, or that the copy is one of. */
  readonly now: string;
  readonly all: readonly { readonly id: string; readonly kind: string }[];
};

const setOf = (main: Main | undefined): string | undefined => main?.shape.component?.set;
/** The components of a set, from the first page on; one without a set is alone. */
const siblings = (diagram: Diagram, main: Main): Main[] => {
  const set = setOf(main);
  return set === undefined ? [main] : mainsOf(diagram).filter((one) => setOf(one) === set);
};

/** The component that a thing is a copy of in the end, also where it lies in a copy of another one. */
function originOf(diagram: Diagram, thing: Thing): Main | undefined {
  const mains = new Map(mainsOf(diagram).map((main) => [main.shape.id, main]));
  const parts = new Map(
    [...mains.values()].flatMap((main) => main.things.map((one) => [one.id, one])),
  );
  const seen = new Set<string>();
  let id = thing.copyOf;
  while (id !== undefined && !seen.has(id)) {
    const main = mains.get(id);
    if (main !== undefined) return main;
    seen.add(id);
    id = parts.get(id)?.copyOf;
  }
  return undefined;
}

/** The copy as a direct one of its component, with what lies in it. */
function direct(page: Page, copy: string, main: Main, diagram: Diagram): Page {
  const parts = new Map(
    mainsOf(diagram).flatMap((one) => one.things.map((part) => [part.id, part])),
  );
  const inside = withInner(familyOf(page.things), [copy]);
  let next = page;
  const linkNow = (): string | undefined => next.things.find(({ id }) => id === copy)?.copyOf;
  for (let link = linkNow(); link !== undefined && link !== main.shape.id; link = linkNow())
    next = patched(next, inside, (thing) =>
      thing.copyOf === undefined ? thing : { ...thing, copyOf: parts.get(thing.copyOf)?.copyOf },
    );
  return next;
}

const roleOf = ({ id, role }: Thing): string => role ?? id;
/** One variant as if its things were those of the other that stand for the same. */
function seenAs(from: Main, to: Main): { main: Main; idOf: (id: string) => string } {
  const known = new Map(
    to.things
      .slice(1)
      .toReversed()
      .map((thing) => [roleOf(thing), thing.id]),
  );
  const ids = new Map([[from.shape.id, to.shape.id]]);
  for (const thing of from.things.slice(1)) {
    const id = known.get(roleOf(thing));
    if (id === undefined) continue;
    ids.set(thing.id, id);
    // Each stands for one, though something in a variant may have been copied there
    known.delete(roleOf(thing));
  }
  const idOf = (id: string): string => ids.get(id) ?? id;
  const maybe = (id: string | undefined): string | undefined =>
    id === undefined ? undefined : idOf(id);
  const seen = (thing: Thing): Thing => {
    const common = { id: idOf(thing.id), parent: maybe(thing.parent) };
    if (thing.kind !== 'line') return { ...thing, ...common };
    return {
      ...thing,
      ...common,
      from: { ...thing.from, thing: maybe(thing.from.thing) },
      to: { ...thing.to, thing: maybe(thing.to.thing) },
    };
  };
  const things = from.things.map(seen);
  const shape = { ...from.shape, id: to.shape.id };
  const main = { ...from, shape, things, ids: new Set(things.map(({ id }) => id)) };
  return { main: { ...main, family: familyOf(things) }, idOf };
}

/** The page with a copy of one variant made one of another. What was changed in the copy stays as it is. */
function switched(page: Page, copy: string, from: Main, to: Main): Page {
  const { main: old, idOf } = seenAs(from, to);
  const inside = withInner(familyOf(page.things), [copy]);
  const linked = patched(page, inside, (thing) =>
    thing.copyOf !== undefined && from.ids.has(thing.copyOf)
      ? { ...thing, copyOf: idOf(thing.copyOf) }
      : thing,
  );
  return alike(linked, copy, { old, main: to });
}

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
    for (const one of [only, ...around(family, only)]) {
      const main = originOf(diagram, one);
      if (one.kind === 'shape' && setOf(main) !== undefined && main !== undefined)
        return { main, copy: one };
    }
    return undefined;
  };
  /** Changes what makes some shapes components, on all pages. */
  const renameAll = (
    ids: ReadonlySet<string>,
    change: { name: string } | { kind: string },
    group: string,
  ): void => {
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
      return {
        name: nameOf(main),
        isMain: copy === undefined,
        now: main.shape.id,
        all:
          setOf(main) === undefined
            ? []
            : siblings(editor.diagram(), main).map(({ shape }) => ({
                id: shape.id,
                kind: shape.component?.kind ?? '',
              })),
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
          : { ...thing, component: { name, set, kind: thing.component.kind ?? first } },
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
      editor.edit((page) => switched(direct(page, copy.id, main, diagram), copy.id, main, to));
    },
    nameVariant(kind: string): void {
      const at = found();
      if (at === undefined || at.copy !== undefined || setOf(at.main) === undefined) return;
      const { id } = at.main.shape;
      renameAll(new Set([id]), { kind }, `${id} kind`);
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
