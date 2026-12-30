/** Another form for a shape that is there: it keeps its place, its text, its lines, and what was changed by hand. */
import { NO_THING } from '../brands';
import { newShape } from '../file/fresh';
import type { Shape } from '../model';
import { familyOf } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { changedSoftly } from '../soft';
import { withRoom } from './diamonds';
import type { Editor } from './editor';
import { patched } from './edits';
import { formNameOf, freshShape, isRounded } from './newShapes';
import { stampOf } from './templates';

const SOMEWHERE = { x: 0, y: 0, width: 1, height: 1 };
/** What has no form of its own to change: a text, a rule, a group, a picture. */
export const FORMLESS: ReadonlySet<string> = new Set(['text', 'line', 'group', 'image']);

/** Whether a new shape of that name could take the place of another: it is one thing, and holds no others. */
export const isForm = (name: string): boolean =>
  !FORMLESS.has(name) &&
  typeof stampOf(name, '') === 'string' &&
  !freshShape(name, NO_THING, SOMEWHERE).container;

const same = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);
/** What still is as `was` has it becomes as `is` has it, and what is otherwise was changed by hand and stays. */
export function followed<T extends object>(now: T, was: T, is: T): T {
  const before = new Map<string, unknown>(Object.entries(was));
  const changed = Object.entries(now).filter(([key, value]) => !same(value, before.get(key)));
  return { ...is, ...Object.fromEntries(changed) };
}

const inForm = (shape: Shape, name: string): Shape => {
  const was = newShape(shape.shape, NO_THING, shape.box);
  const is = freshShape(name, NO_THING, shape.box);
  const look = followed(shape.look, was.look, is.look);
  // Two of the names are for one form, with round corners and without
  const isCornered = formNameOf(name) === 'rectangle';
  return {
    ...shape,
    shape: is.shape,
    params: is.params,
    way: undefined,
    look: isCornered ? { ...look, rounded: isRounded(name) } : look,
    textLook: followed(shape.textLook, was.textLook, is.textLook),
  };
};
export const reformed = (shape: Shape, name: string): Shape =>
  changedSoftly(shape, (plain) => inForm(plain, name));

export function kindCommands(editor: Editor) {
  const changeable = (): Shape[] => {
    if (editor.state().fixed) return [];
    const family = familyOf(editor.page().things);
    return editor
      .chosen()
      .filter((thing) => thing.kind === 'shape')
      .filter(
        (shape) =>
          !shape.container &&
          !FORMLESS.has(shape.shape) &&
          shape.image === undefined &&
          spotOf(family, shape) === undefined,
      );
  };
  return {
    /** Whether a chosen shape could have another form. */
    canReform: (): boolean => changeable().length > 0,
    /** Gives the chosen shapes the form of a new shape of that name. */
    reform(name: string): void {
      if (!isForm(name)) return;
      const ids = changeable().map(({ id }) => id);
      editor.edit((page) => {
        const next = patched(page, ids, (thing) =>
          thing.kind === 'shape' ? reformed(thing, name) : thing,
        );
        return withRoom(next, ids, editor.measure);
      });
    },
  };
}
