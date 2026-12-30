/** Changes to the drawing of a sequence diagram, by what is written on the things of it. */
import { inserted, patched, removed, withText } from '../src/editor/edits';
import { newLine } from '../src/file/fresh';
import { arrowOf } from '../src/looks';
import { endAt, NO_ARROW, plain, richOf, type Shape, type Thing } from '../src/model';
import { thingIds } from './ids';
import { told, type Told } from './toldEditor';

export const START = 'sequenceDiagram\n';
/** The text after a change of its drawing. */
export function after(text: string, change: (all: Told) => void): string {
  const all = told(START + text);
  change(all);
  return all.text().slice(START.length);
}
export const lineOf = ({ lines }: Told, text: string) => {
  const found = lines().find((one) => plain(one.text) === text);
  if (found === undefined) throw new Error(`no message ${text}`);
  return found;
};
export const formsOf = ({ things }: Told, form: string): Shape[] =>
  things().filter((one): one is Shape => one.kind === 'shape' && one.shape === form);
export const write = ({ editor }: Told, id: string, text: string): void => {
  editor.edit((page) => withText(page, id, richOf(text)));
};
export const remove = ({ editor }: Told, id: string | undefined): void => {
  editor.edit((page) => removed(page, thingIds(id ?? '')));
};
export const change = (
  { editor }: Told,
  id: string | undefined,
  how: (shape: Shape) => Shape,
): void => {
  editor.edit((page) =>
    patched(page, [id ?? ''], (thing: Thing) => (thing.kind === 'shape' ? how(thing) : thing)),
  );
};
/** The height of a message, as a part of the lifeline that it begins at. */
export const heightOf = (all: Told, text: string): number => lineOf(all, text).from.at?.y ?? 0;
/** A new message between two, at a height of their lifelines. */
export const send = (
  all: Told,
  [from, to]: readonly [string, string],
  y: number,
  text: string,
): void => {
  const [a, b] = [from, to].map((name) => endAt(all.shape(name).id, { x: 0.5, y }));
  if (a === undefined || b === undefined) return;
  const line = { ...newLine(all.editor.layer(), a, b, 'straight'), text: richOf(text) };
  all.editor.edit((page) => inserted(page, [{ ...line, end: arrowOf('block', NO_ARROW) }]));
};
