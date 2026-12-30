/** The box of a part follows the size that the part says, and nothing else does. */
import { describe, expect, test } from 'bun:test';

import type { Size } from '../src/canvas/view';
import { partShape, withProps } from '../src/catalog/placed';
import { storySize } from '../src/catalog/storySize';
import { guessed } from '../src/draw/text';
import { createEditor, type Editor } from '../src/editor/editor';
import { patched } from '../src/editor/edits';
import { createFitting } from '../src/editor/fitting';
import { newDiagram, newPage, type Diagram, type Shape } from '../src/model';

const ADDRESS = 'https://parts.example/';
const part = (group = 'Parts'): Shape => {
  const story = { id: 'button--primary', name: 'Primary' };
  const shape = partShape({ catalog: ADDRESS, name: 'Button', group, story });
  return { ...shape, box: { ...shape.box, x: 100, y: 100 } };
};
const holding = (shape: Shape): Diagram => {
  const { pages, ...rest } = newDiagram();
  const [page = newPage('Page-1')] = pages;
  return { ...rest, pages: [{ ...page, things: [shape] }] };
};
type Tried = {
  editor: Editor;
  /** The part says that it is so large. */
  says: (size: Size) => void;
  follow: () => void;
  box: () => Shape['box'] | undefined;
  told: () => number;
  change: (next: (shape: Shape) => Shape, group?: string) => void;
};
function tried(diagram = newDiagram()): Tried {
  let told = 0;
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange() {
      told += 1;
    },
    onDraw: () => undefined,
  });
  const fitting = createFitting(editor, () => undefined);
  const only = (): Shape | undefined =>
    editor.page().things.find((thing): thing is Shape => thing.kind === 'shape');
  return {
    editor,
    says(size) {
      const id = only()?.id;
      if (id !== undefined) fitting.heard(id, size);
      fitting.follow();
    },
    follow: fitting.follow,
    box: () => only()?.box,
    told: () => told,
    change(next, group) {
      const id = only()?.id ?? '';
      editor.edit(
        (page) => patched(page, [id], (one) => (one.kind === 'shape' ? next(one) : one)),
        group === undefined ? {} : { group },
      );
    },
  };
}
const placed = (shape = part()): Tried => {
  const all = tried();
  all.editor.edit((page) => ({ ...page, things: [...page.things, shape] }));
  return all;
};

describe('a part that was put on the page', () => {
  test('takes the size that it says, around the middle where it was put', () => {
    const { says, box, told } = placed();
    says({ width: 120, height: 60 });
    expect(box()).toEqual({ x: 200, y: 150, width: 120, height: 60 });
    // The app hears of it, as it saves the drawing
    expect(told()).toBe(2);
  });
  test('a whole page does, too', () => {
    const { says, box } = placed(part('Pages'));
    says({ width: 1024, height: 1500 });
    expect(box()).toMatchObject({ width: 1024, height: 1500 });
  });
  test('is one step to go back, with its size', () => {
    const { editor, says, box } = placed();
    says({ width: 120, height: 60 });
    editor.undo();
    expect(box()).toBeUndefined();
    editor.redo();
    expect(box()).toMatchObject({ width: 120, height: 60 });
  });
  test('follows its props, from where it lies, and goes back with them', () => {
    const { editor, says, box, change } = placed();
    says({ width: 120, height: 60 });
    change((shape) => withProps(shape, { label: 'L' }), 'prop label');
    says({ width: 130, height: 60 });
    // The next letter belongs to the same step, though the size came between them
    change((shape) => withProps(shape, { label: 'Longer' }), 'prop label');
    says({ width: 180, height: 60 });
    expect(box()).toEqual({ x: 200, y: 150, width: 180, height: 60 });
    editor.undo();
    expect(box()).toEqual({ x: 200, y: 150, width: 120, height: 60 });
    says({ width: 120, height: 60 });
    change((shape) => withProps(shape, { label: 'M' }));
    says({ width: 150, height: 60 });
    expect(box()).toMatchObject({ width: 150 });
  });
  test('keeps the size that somebody gave it', () => {
    const { says, box, change } = placed();
    says({ width: 120, height: 60 });
    change((shape) => ({ ...shape, box: { ...shape.box, width: 300 } }));
    says({ width: 125, height: 60 });
    change((shape) => withProps(shape, { label: 'M' }));
    says({ width: 140, height: 60 });
    expect(box()).toMatchObject({ width: 300, height: 60 });
  });
  test('one that is resized before it says anything keeps that size', () => {
    const { says, box, change } = placed();
    change((shape) => ({ ...shape, box: { ...shape.box, width: 500 } }));
    says({ width: 120, height: 60 });
    expect(box()).toMatchObject({ width: 500, height: 160 });
  });
  test('one that goes by the width of its window does not shrink, and does not grow for ever', () => {
    const half = placed();
    half.says({ width: 160, height: 60 });
    half.says({ width: 80, height: 90 });
    expect(half.box()).toMatchObject({ width: 160, height: 90 });
    const more = placed();
    Array.from({ length: 50 }).forEach(() => {
      more.says({ width: (more.box()?.width ?? 0) + 10, height: 60 });
    });
    expect(more.box()?.width).toBe(360);
  });
  test('a bar to scroll with, which is there at first, does not make it narrower', () => {
    const { says, box } = placed();
    says({ width: 305, height: 303 });
    expect(box()).toMatchObject({ width: 320, height: 303 });
  });
  test('waits while something is dragged', () => {
    const { editor, says, follow, box } = placed();
    editor.draft({ ...editor.page() });
    says({ width: 120, height: 60 });
    expect(box()).toMatchObject({ width: 320 });
    editor.draft(undefined);
    follow();
    expect(box()).toMatchObject({ width: 120 });
  });
});

test('a drawing that is opened stays as it is', () => {
  const { says, box, told } = tried(holding(part()));
  says({ width: 120, height: 60 });
  expect(box()).toMatchObject({ width: 320, height: 160 });
  expect(told()).toBe(0);
});
test('nobody changes a drawing that is only looked at', () => {
  const { editor, says, box } = placed();
  editor.set({ fixed: true });
  says({ width: 120, height: 60 });
  expect(box()).toMatchObject({ width: 320 });
});
test('a size for something that has gone is passed over', () => {
  const { editor, told } = placed();
  const fitting = createFitting(editor, () => undefined);
  fitting.heard('gone', { width: 1, height: 1 });
  fitting.follow();
  expect(told()).toBe(1);
});

test.each([
  [undefined],
  [null],
  ['soroe/story-size'],
  [[]],
  [{ type: 'other', width: 1, height: 1 }],
  [{ type: 'soroe/story-size' }],
  [{ type: 'soroe/story-size', width: '100', height: 100 }],
  [{ type: 'soroe/story-size', width: 100, height: Number.NaN }],
  [{ type: 'soroe/story-size', width: Number.POSITIVE_INFINITY, height: 100 }],
  ['{"context":"iframe.resize","width":10'],
  ['{"context":"other","about":"iframe.resize","width":10,"height":10}'],
  ['{"context":"iframe.resize","width":"10","height":10}'],
])('%j is no size', (message) => {
  expect(storySize(message)).toBeUndefined();
});
test('a size is held within what a box can sensibly be', () => {
  const type = 'soroe/story-size';
  expect(storySize({ type, id: 'a', width: 99.2, height: 40 })).toEqual({ width: 100, height: 40 });
  expect(storySize({ type, width: -5, height: 1e9 })).toEqual({ width: 16, height: 4000 });
});
test('Storybook says its size in a text', () => {
  const message = { src: 'https://a.example/iframe.html', context: 'iframe.resize' };
  expect(storySize(JSON.stringify({ ...message, width: 131.5, height: 78 }))).toEqual({
    width: 132,
    height: 78,
  });
});
