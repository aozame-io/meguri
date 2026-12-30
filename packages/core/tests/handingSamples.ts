/** An editor with a few shapes, and what is on the drawing for whoever builds it. */
import type { ThingId } from '../src/brands';
import type { Mark } from '../src/canvas/marks';
import { guessed } from '../src/draw/text';
import { createEditor } from '../src/editor/editor';
import { patched } from '../src/editor/edits';
import { handCommands } from '../src/editor/handing';
import type { Diagram, Shape, Thing } from '../src/model';
import { thingId } from './ids';
import { drawing, made } from './stackSamples';

export const at = (id: string, x: number, y = 0, change: Partial<Shape> = {}): Shape =>
  made(thingId(id), [100, 40], {
    parent: thingId('layer'),
    box: { x, y, width: 100, height: 40 },
    ...change,
  });
export function opened(things: readonly Thing[], ...chosen: ThingId[]) {
  const editor = createEditor(drawing(things), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  editor.select(chosen);
  const shape = (id: string): Shape => {
    const found = editor.page().things.find((thing) => thing.id === id);
    if (found?.kind !== 'shape') throw new Error(`no ${id}`);
    return found;
  };
  const change = (id: string, by: Partial<Shape>): void =>
    editor.edit((page) =>
      patched(page, [id], (thing) => (thing.kind === 'shape' ? { ...thing, ...by } : thing)),
    );
  return { editor, shape, change, hand: handCommands(editor) };
}
export const pageOf = ({ pages }: Diagram) => {
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  return page;
};
const flat = (marks: readonly Mark[]): Mark[] =>
  marks.flatMap((mark) => [
    mark,
    ...flat(mark.children.filter((child): child is Mark => typeof child !== 'string')),
  ]);
export const parts = (marks: readonly Mark[], part: string): Mark[] =>
  flat(marks).filter(({ attrs }) => attrs['data-part'] === part);
export const wordsIn = (marks: readonly Mark[]): string[] =>
  flat(marks).flatMap(({ tag, children }) =>
    tag === 'text' ? children.filter((child) => typeof child === 'string') : [],
  );
export const all = (): boolean => true;
