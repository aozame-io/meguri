/** A mind map that is made by the keys, for the tests of it. */

import { middle, overlaps } from '../src/canvas/geometry';
import { withText } from '../src/editor/edits';
import { pressKey } from '../src/editor/keys';
import { richOf, type Shape } from '../src/model';
import { open, type Told } from './toldEditor';

export const chosen = ({ editor }: Told): Shape => {
  const [thing] = editor.chosen();
  if (thing?.kind !== 'shape') throw new Error('no shape is chosen');
  return thing;
};
/** Writes in the chosen shape, as the field for it does. */
export const write = (all: Told, text: string): void => {
  const { id } = chosen(all);
  all.editor.edit((page) => withText(page, id, richOf(text)));
  all.editor.set({ typing: undefined });
};
export const press = ({ editor, commands }: Told, key: string, more: Partial<KeyboardEvent> = {}) =>
  pressKey(
    {
      editor,
      commands,
      pen: { key: () => false } as never,
      cancel: () => false,
      save: undefined,
      search: undefined,
      isOfTables: () => false,
    },
    {
      key,
      code: '',
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      ...more,
    } as KeyboardEvent,
  );
export const choose = (all: Told, text: string): void => all.editor.select([all.shape(text).id]);
/** `A` with a to d around it, and two that come from a. */
export const begun = (): Told => {
  const all = open();
  all.commands.beginMind('A');
  write(all, 'A');
  ['a', 'b', 'c', 'd'].forEach((text) => {
    choose(all, 'A');
    press(all, 'Tab');
    write(all, text);
  });
  choose(all, 'a');
  press(all, 'Tab');
  write(all, 'a1');
  press(all, 'Enter');
  write(all, 'a2');
  return all;
};
export const isLeft = (all: Told, text: string): boolean =>
  middle(all.shape(text).box).x < middle(all.shape('A').box).x;
export const topOf = (all: Told, text: string): number => all.shape(text).box.y;
export const isApart = (all: Told): boolean => {
  const boxes = all.things().flatMap((one) => (one.kind === 'shape' ? [one.box] : []));
  return boxes.every((box, i) => boxes.slice(i + 1).every((other) => !overlaps(box, other)));
};
