/** A new box gets wider when a letter or two would be alone in a line, and only then. */
import { expect, test } from 'bun:test';

import { NO_THING } from '../src/brands';
import type { Box } from '../src/canvas/geometry';
import { guessed } from '../src/draw/text';
import { patched } from '../src/editor/edits';
import { freshShape } from '../src/editor/newShapes';
import { roomFor } from '../src/editor/strayLetters';
import { newDiagram, richOf } from '../src/model';
import { thingId } from './ids';

const A = thingId('a');
const START = { x: 100, y: 100, width: 120, height: 60 };
function boxAfter(text: string, box: Box = START, kind = 'rectangle'): Box {
  const [page] = newDiagram().pages;
  if (page === undefined) throw new Error('no page');
  const shape = { ...freshShape(kind, NO_THING, box), id: A };
  const written = patched({ ...page, things: [shape] }, [A], (thing) => ({
    ...thing,
    text: richOf(text),
  }));
  const [after] = roomFor(written, A, guessed).things;
  if (after?.kind !== 'shape') throw new Error('no shape');
  return after.box;
}

test('it gets wider on both sides', () => {
  expect(boxAfter('読めない理由を伝える')).toEqual({ x: 90, y: 100, width: 140, height: 60 });
});
test('a short text, a long one and one with an own size stay as they are', () => {
  expect(boxAfter('読む')).toEqual(START);
  expect(boxAfter('読めない理由を伝えてから一覧に戻る')).toEqual(START);
  const own = { ...START, width: 110 };
  expect(boxAfter('読めない理由を伝える', own)).toEqual(own);
});
