/** A frame with shapes in it, for the tests of stacks. */
import { guessed } from '../src/draw/text';
import { createEditor, type Editor } from '../src/editor/editor';
import { patched } from '../src/editor/edits';
import { STACK } from '../src/editor/newShapes';
import { newShape } from '../src/file/fresh';
import { newDiagram, type Diagram, type Page, type Shape, type Thing } from '../src/model';
import type { Sizing } from '../src/stack';

export const HUG: Sizing = { width: 'content', height: 'content' };
export const made = (id: string, size: [number, number], change: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', 'frame', { x: 0, y: 0, width: size[0], height: size[1] }),
  id,
  ...change,
});
export const frame = (change: Partial<Shape> = {}): Shape =>
  made('frame', [300, 200], {
    parent: 'layer',
    box: { x: 100, y: 50, width: 300, height: 200 },
    container: true,
    stack: STACK,
    ...change,
  });
export function drawing(things: readonly Thing[]): Diagram {
  const diagram = newDiagram();
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('a new drawing has a page');
  const layers = page.things.map((layer) => ({ ...layer, id: 'layer' }));
  return { ...diagram, pages: [{ ...page, things: [...layers, ...things] }] };
}
export const editing = (
  things: readonly Shape[],
  onChange: (diagram: Diagram) => void = () => undefined,
): Editor => createEditor(drawing(things), { measure: guessed, onChange, onDraw: () => undefined });
export function get(page: Page, id: string): Shape {
  const found = page.things.find((thing) => thing.id === id);
  if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
  return found;
}
export const at = (page: Page, ...ids: string[]): number[][] =>
  ids.map((id) => {
    const { x, y, width, height } = get(page, id).box;
    return [x, y, width, height];
  });
/** The page after an edit that has to do with the frame. */
export function laid(things: readonly Shape[]): Page {
  const editor = editing(things);
  editor.edit((page) => patched(page, ['frame'], (thing) => ({ ...thing, tooltip: 'x' })));
  return editor.page();
}
export const [A, B] = [made('a', [80, 40]), made('b', [120, 60])];
