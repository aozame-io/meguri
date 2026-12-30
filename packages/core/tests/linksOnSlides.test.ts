/** What a link has changed on a slide stays while things come up there. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { veil } from '../src/editor/acting';
import { createEditor, type Editor } from '../src/editor/editor';
import type { Thing } from '../src/model';
import { createTurns, type Turns } from '../src/play/entering';
import { thingId } from './ids';
import { box, deck } from './pptxDeck';

function open(): { editor: Editor; turns: Turns; opacity: (id: string) => number } {
  const slide = deck((layer) => [box(thingId('a'), layer, { enters: { as: 'fade', turn: 1 } })]);
  const editor = createEditor(slide, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  editor.set({ fixed: true });
  const seen = (id: string): Thing | undefined => editor.seen().things.find((one) => one.id === id);
  return {
    editor,
    turns: createTurns(editor, null),
    opacity(id) {
      const thing = seen(id);
      return thing === undefined || thing.kind === 'layer' || thing.hidden ? 0 : thing.look.opacity;
    },
  };
}

test('a thing that comes up keeps the look that a link gave it, also when it goes and comes again', () => {
  const { editor, turns, opacity } = open();
  turns.begin(false);
  expect(opacity('a')).toBe(0);
  veil(editor, new Map([['a', { opacity: 0.5 }]]), 'x');
  expect(opacity('a')).toBe(0);
  turns.step(1);
  expect(opacity('a')).toBe(0.5);
  turns.step(-1);
  expect(opacity('a')).toBe(0);
  turns.step(1);
  expect(opacity('a')).toBe(0.5);
});
test('on its way up it is paler by its share of what the link gave it', () => {
  const { editor, opacity } = open();
  veil(editor, new Map([['a', { opacity: 0.5 }]]), 'x');
  editor.set({ arriving: { things: new Map([['a', 'fade']]), share: 0.5 } });
  expect(opacity('a')).toBe(0.25);
});
