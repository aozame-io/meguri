/** Pulling a line wider and thinner on the drawing. */
import { expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Border } from '../src/border';
import type { Pressed } from '../src/canvas/gestures';
import { guessed } from '../src/draw/text';
import { blendedIn, blendingAt, blendMarks } from '../src/editor/blending';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { thingId, thingIds } from './ids';
import { pageOf, shape } from './playSamples';

setupDom();

const VIEW = { x: 0, y: 0, scale: 1 };
/** A square whose line of 20 begins at the upper left corner. */
const open = (border: Border) => {
  const base = shape(thingId('a'), 0, { box: { x: 0, y: 0, width: 100, height: 100 } });
  const thing = { ...base, look: { ...base.look, strokeWidth: 20, border } };
  const editor = createEditor(
    { pages: [pageOf(thing)], kept: undefined },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.set({ view: VIEW });
  editor.select(thingIds('a'));
  commands.blend({ of: 'widths' });
  const pull = (name: string, x: number, y: number): void => {
    const target = document.createElement('i');
    target.dataset['blend'] = name;
    const at = (to: { x: number; y: number }): Pressed => ({
      at: to,
      target,
      shift: false,
      alt: false,
      mod: false,
      touch: false,
    });
    const drag = blendingAt({ editor, guide: () => undefined }, at({ x: 0, y: 0 }));
    drag?.move(at({ x, y }));
    drag?.end(at({ x, y }), true);
  };
  const widths = () => {
    const [now] = editor.chosen();
    return now?.kind === 'shape' ? now.look.border?.widths : undefined;
  };
  return { editor, commands, pull, widths };
};
const WIDTHS = [
  [0, 1],
  [0.125, 0.5],
  [1, 1],
] as const;

test('there are two handles at each place, the one for the width away from the shape', () => {
  const { editor } = open({ widths: WIDTHS });
  const now = blendedIn(editor);
  const spots = (now === undefined ? [] : blendMarks(now, VIEW, false)).flatMap((one) =>
    one.children.flatMap((child) =>
      typeof child !== 'string' && child.tag === 'circle'
        ? [[one.attrs['data-blend'], child.attrs['cx'], child.attrs['cy']]]
        : [],
    ),
  );
  expect(spots).toHaveLength(6);
  // Half of the way along the upper side; 5 is half of the line there
  expect(spots.slice(2, 4)).toEqual([
    ['place 1', 50, 0],
    ['width 1', 50, -19],
  ]);
});

test('where the line comes back to its beginning, the two widths stand on both sides of it', () => {
  const { pull, widths } = open({ widths: WIDTHS });
  // The way begins to the right, and ends upwards
  pull('width 0', 0, 5);
  pull('width 2', -5, 0);
  expect([widths()?.[0], widths()?.[2]]).toEqual([
    [0, 0.75],
    [1, 0.75],
  ]);
});

test('away from the line it gets wider, and never less than nothing or too wide', () => {
  const { pull, widths, editor } = open({ widths: WIDTHS });
  pull('width 1', 3, -8);
  expect(widths()?.[1]).toEqual([0.125, 0.9]);
  editor.undo();
  pull('width 1', 0, 90);
  expect(widths()?.[1]).toEqual([0.125, 0]);
  pull('width 1', 0, -900);
  expect(widths()?.[1]).toEqual([0.125, 2]);
});

test('a place goes along the line around the corner, as far as the next one', () => {
  const { pull, widths } = open({ widths: WIDTHS });
  pull('place 1', 50, 40);
  expect(widths()?.[1]).toEqual([0.35, 0.5]);
  pull('place 0', 100, 100);
  expect(widths()?.[0]).toEqual([0.35, 1]);
});

test('a line that is as wide everywhere has nothing to pull', () => {
  const { editor } = open({ place: 'inside' });
  expect(blendedIn(editor)).toBeUndefined();
});
