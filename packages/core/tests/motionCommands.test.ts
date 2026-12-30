/** Motions while a drawing is edited: the time that is shown, the keys, and what is recorded. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { PageId, sure } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { moved } from '../src/editor/edits';
import { newDiagram, type Shape, type Thing } from '../src/model';
import { motionLike, type Motion } from '../src/motion';
import { framesByHand, type Frames } from './frames';
import { thingId, thingIds } from './ids';
import { pageOf, part } from './playSamples';

setupDom();
let frames: Frames;
beforeEach(() => {
  frames = framesByHand();
});
afterEach(() => {
  frames.restore();
});
const slide: Motion = {
  length: 1000,
  keys: {
    x: [
      { at: 0, to: 0 },
      { at: 1000, to: 100, ease: 'even' },
    ],
  },
};
const opened = (...things: Thing[]) => {
  const editor = createEditor(
    {
      ...newDiagram(),
      pages: [pageOf(...things), { ...pageOf(part('z', 0, 0)), id: sure(PageId, 'q') }],
    },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const drawn = (id = 'a'): Shape => {
    const found = editor.drawn().things.find((thing) => thing.id === id);
    if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
    return found;
  };
  const seenAt = (id = 'a'): number | undefined => editor.scene().placed.get(thingId(id))?.box.x;
  return { editor, commands, drawn, seenAt, keys: (id = 'a') => drawn(id).motion?.keys };
};
const a = { ...part('a', 10, 0), motion: slide };

describe('the time that is shown', () => {
  test('moves what is seen, and not the drawing', () => {
    const { editor, commands, drawn, seenAt } = opened(a, part('b', 300, 0));
    commands.showTime(500);
    expect([seenAt(), seenAt('b'), drawn().box.x]).toEqual([60, 300, 10]);
    expect(editor.canUndo()).toBe(false);
    commands.showTime(undefined);
    expect(seenAt()).toBe(10);
    expect(editor.page()).toBe(editor.drawn());
  });
  test('is within a minute, and a whole number', () => {
    const { editor, commands } = opened(a);
    commands.showTime(-20);
    expect(editor.state().time).toBe(0);
    commands.showTime(1e9);
    expect(editor.state().time).toBe(60_000);
    commands.showTime(12.4);
    expect(editor.state().time).toBe(12);
  });
  test('goes on until all of them stand still, and then from the beginning', () => {
    const { editor, commands, seenAt } = opened(a);
    commands.showTime(500);
    commands.playMotions();
    expect(editor.state().runs).toBe(true);
    frames.go(200);
    expect(seenAt()).toBe(80);
    commands.pauseMotions();
    frames.go(200);
    expect([seenAt(), editor.state().runs, frames.waiting()]).toEqual([80, false, 0]);
    commands.playMotions();
    frames.go(1000);
    expect([editor.state().time, editor.state().runs, frames.waiting()]).toEqual([1000, false, 0]);
    commands.playMotions();
    expect(editor.state().time).toBe(0);
  });
  test('one that goes on never stops by itself', () => {
    const { editor, commands, seenAt } = opened({ ...a, motion: { ...slide, again: 'back' } });
    commands.playMotions();
    frames.go(1200);
    expect([seenAt(), editor.state().runs]).toEqual([90, true]);
  });
  test('with nothing that moves there is nothing to play', () => {
    const { editor, commands } = opened(part('b', 0, 0));
    commands.playMotions();
    expect([editor.state().runs, frames.waiting()]).toEqual([false, 0]);
    expect(commands.motionLength()).toBe(2000);
  });
  test('another page begins at its start, and stands still', () => {
    const { editor, commands } = opened(a);
    commands.showTime(300);
    commands.playMotions();
    editor.showPage('q');
    expect(editor.state()).toMatchObject({ time: 0, runs: false });
    frames.go(50);
    expect(editor.place()).toBe(1);
  });
});

describe('an edit in the middle of it', () => {
  test('a move counts for all of the time, and is one step', () => {
    const { editor, commands, drawn, keys, seenAt } = opened(a);
    commands.showTime(500);
    editor.draft(moved(editor.page(), thingIds('a'), { x: 5, y: 0 }));
    expect(seenAt()).toBe(65);
    editor.edit((page) => moved(page, thingIds('a'), { x: 5, y: 0 }));
    expect([drawn().box.x, seenAt()]).toEqual([15, 65]);
    expect(keys()).toEqual(slide.keys);
    editor.undo();
    expect([drawn().box.x, seenAt()]).toEqual([10, 60]);
  });
  test('while it is recorded, a move is a key at that time', () => {
    const { editor, commands, drawn, keys, seenAt } = opened(a, part('b', 300, 0));
    commands.showTime(500);
    commands.recordMotions(true);
    editor.draft(moved(editor.page(), thingIds('a', 'b'), { x: 5, y: 2 }));
    expect([seenAt(), seenAt('b')]).toEqual([65, 305]);
    editor.edit((page) => moved(page, thingIds('a', 'b'), { x: 5, y: 2 }));
    expect([drawn().box.x, drawn('b').box.x]).toEqual([10, 300]);
    expect(keys()?.x).toEqual([
      { at: 0, to: 0 },
      { at: 500, to: 55 },
      { at: 1000, to: 100, ease: 'even' },
    ]);
    expect(keys('b')).toEqual({
      x: [
        { at: 0, to: 0 },
        { at: 500, to: 5 },
      ],
      y: [
        { at: 0, to: 0 },
        { at: 500, to: 2 },
      ],
    });
    commands.showTime(undefined);
    expect(editor.state().records).toBe(false);
  });
  test('a drawing that is only looked at has the page as it is drawn, and shows the time', () => {
    const { editor, commands, seenAt } = opened(a);
    editor.set({ fixed: true });
    commands.showTime(500);
    expect(editor.page()).toBe(editor.drawn());
    expect(seenAt()).toBe(60);
  });
  test('a page that is copied or moved in the list is so as it is drawn', () => {
    const { editor, commands } = opened(a);
    commands.showTime(500);
    commands.duplicatePage('Two');
    expect(editor.drawn().things[1]).toMatchObject({ box: { x: 10 }, motion: slide });
    commands.movePage(1);
    expect(editor.place()).toBe(2);
    expect(editor.drawn().things[1]).toMatchObject({ box: { x: 10 } });
  });
});

describe('the keys', () => {
  test('a value is set at the time that is shown, for all that is chosen', () => {
    const { editor, commands, keys } = opened(a, part('b', 300, 0));
    editor.select(thingIds('a', 'b'));
    commands.showTime(250);
    commands.setMotion('scale', 2);
    commands.setMotion('scale', 3);
    const scale = [
      { at: 0, to: 1 },
      { at: 250, to: 3 },
    ];
    expect(keys()).toEqual({ ...slide.keys, scale });
    expect(keys('b')).toEqual({ scale });
    expect(commands.motionValue(editor.drawn().things[1] as Shape, 'scale')).toBe(3);
    // What was typed one after the other is one step
    editor.undo();
    expect(keys('b')).toBeUndefined();
  });
  test('a key goes to another time or value, and away', () => {
    const { commands, drawn, keys } = opened(a);
    commands.changeKey('a', 'x', 1000, { at: 600, ease: 'spring' });
    expect(keys()?.x?.[1]).toEqual({ at: 600, to: 100, ease: 'spring' });
    // There is none at that time
    commands.changeKey('a', 'x', 5, { to: 7 });
    commands.changeKey('a', 'y', 0, { to: 7 });
    expect(keys()?.x).toHaveLength(2);
    commands.removeKey('a', 'x', 600);
    expect(keys()).toEqual({ x: [{ at: 0, to: 0 }] });
    commands.removeKey('a', 'x', 0);
    expect(drawn().motion).toBeUndefined();
  });
  test('one of those that are offered, for as long as the others take, and none', () => {
    const { editor, commands, drawn } = opened(
      { ...a, motion: { ...slide, length: 700 } },
      part('b', 0, 0),
    );
    editor.select(thingIds('b'));
    commands.moveLike('rise');
    expect(drawn('b').motion).toEqual(motionLike('rise', 700));
    commands.moveLike(undefined);
    expect(drawn('b').motion).toBeUndefined();
  });
  test('all of them go with the length, and it is told whether it begins again', () => {
    const { editor, commands, drawn } = opened(a);
    editor.select(thingIds('a'));
    commands.lengthenMotion(3000);
    commands.repeatMotion('loop');
    expect(drawn().motion).toMatchObject({ length: 3000, again: 'loop' });
    expect(drawn().motion?.keys.x?.map(({ at }) => at)).toEqual([0, 3000]);
    commands.repeatMotion(undefined);
    expect(drawn().motion).not.toHaveProperty('again');
  });
  test('the CSS says how it moves, whatever time is shown', () => {
    const { editor, commands } = opened(a);
    editor.select(thingIds('a'));
    const css = commands.read()?.css;
    expect(css).toContain('@keyframes motion-translate');
    commands.showTime(500);
    expect(commands.read()?.css?.split('animation:')[1]).toBe(css?.split('animation:')[1]);
  });
});
