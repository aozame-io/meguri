import type { ThingId } from '../brands';
/** The same part of other frames: the title of each card, or the icon of every variant of a button. */
import type { Shape, Thing } from '../model';
import { around, familyOf, isLocked, isShown, type Family } from '../shapes/place';
import type { Editor } from './editor';

const formOf = (thing: Thing): string => (thing.kind === 'shape' ? thing.shape : thing.kind);
/** What stays the same from one frame to the next: the name, or which one of its form it is. */
function keyIn(family: Family, thing: Thing): string {
  if (thing.name !== undefined && thing.name !== '') return `named ${thing.name}`;
  const form = formOf(thing);
  const alike = (family.within.get(thing.parent) ?? []).filter(
    (one) => formOf(one) === form && (one.name ?? '') === '',
  );
  return `${form} ${String(alike.indexOf(thing))}`;
}

type Way = { readonly root: Shape; readonly keys: readonly string[] };
/** The way down to it, from the component or the outermost frame that it lies in. A section only holds frames. */
function wayTo(family: Family, thing: Thing): Way | undefined {
  const outer = around(family, thing).filter(
    (one): one is Shape => one.kind === 'shape' && one.section !== true,
  );
  const root = outer.find((one) => one.component?.set !== undefined) ?? outer.at(-1);
  if (root === undefined) return undefined;
  const between = outer.slice(0, outer.indexOf(root)).toReversed();
  return { root, keys: [...between, thing].map((one) => keyIn(family, one)) };
}
function at(family: Family, root: Thing, keys: readonly string[]): Thing | undefined {
  return keys.reduce<Thing | undefined>(
    (home, key) =>
      home && (family.within.get(home.id) ?? []).find((one) => keyIn(family, one) === key),
    root,
  );
}

export function matchingCommands(editor: Editor) {
  const matching = (): ThingId[] => {
    const family = familyOf(editor.page().things);
    const found = editor.chosen().flatMap((thing) => {
      const way = wayTo(family, thing);
      if (way === undefined) return [];
      const { root, keys } = way;
      const others = root.component?.set;
      const roots = editor
        .page()
        .things.filter(
          (one) =>
            one.kind === 'shape' &&
            (others === undefined
              ? one.parent === root.parent && formOf(one) === root.shape
              : one.component?.set === others),
        );
      return roots.flatMap((one) => at(family, one, keys) ?? []);
    });
    return [
      ...new Set(
        found.flatMap((one) => (isShown(family, one) && !isLocked(family, one) ? [one.id] : [])),
      ),
    ];
  };
  return {
    /** Whether other frames or variants have the same parts as those that are chosen. */
    hasMatching: (): boolean => matching().length > editor.selection().length,
    /** Chooses them too, so that all are changed at once. */
    selectMatching(): void {
      const ids = matching();
      if (ids.length > 0) editor.select([...new Set([...editor.selection(), ...ids])]);
    },
  };
}
