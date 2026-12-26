/** The commands that let a shape cut what stands in front of it, and that end that. */
import { isMask } from '../draw/masks';
import type { Shape, Thing } from '../model';
import { isBare } from '../shapes/forms';
import type { Editor } from './editor';
import { patched } from './edits';
import { grouped } from './groups';

/** They have a box, but no form of their own. */
const NO_FORM: ReadonlySet<string> = new Set(['text', 'image', 'group']);

const masking = (thing: Thing, masks: true | undefined): Thing =>
  thing.kind === 'shape' ? { ...thing, masks } : thing;

export function maskCommands(editor: Editor) {
  /** The one furthest back of several, when it has a form that can cut. */
  const lowest = (): Shape | undefined => {
    if (editor.state().fixed) return undefined;
    const chosen = editor.chosen();
    if (chosen.length < 2) return undefined;
    const ids = new Set(chosen.map(({ id }) => id));
    const first = editor.page().things.find(({ id }) => ids.has(id));
    const isForm =
      first?.kind === 'shape' &&
      !first.container &&
      first.placed === undefined &&
      !NO_FORM.has(first.shape) &&
      !isBare(first.shape);
    return isForm ? first : undefined;
  };
  /** The masks that are chosen, or that lie in a chosen group. */
  const masks = (): string[] => {
    if (editor.state().fixed) return [];
    const { within } = editor.scene().family;
    const chosen = editor.chosen();
    const inside = chosen.flatMap(({ id }) => within.get(id) ?? []);
    return [...chosen, ...inside].flatMap((thing) => (isMask(thing) ? [thing.id] : []));
  };
  return {
    canMask: (): boolean => lowest() !== undefined,
    /** Puts the chosen things in a group, where the one furthest back cuts the others. */
    mask(): void {
      const shape = lowest();
      const made = shape && grouped(editor.page(), editor.selection(), editor.layer());
      if (shape === undefined || made === undefined) return;
      editor.edit(() => patched(made.page, [shape.id], (thing) => masking(thing, true)), {
        select: made.ids,
      });
    },
    hasMask: (): boolean => masks().length > 0,
    /** All of what was cut is seen again, and so is the shape that did it. */
    unmask(): void {
      const ids = masks();
      if (ids.length === 0) return;
      editor.edit((page) => patched(page, ids, (thing) => masking(thing, undefined)));
    },
  };
}
