/** Mind maps that are drawn by hand: they grow by the keys, and keep themselves in order. */
import { describe, expect, test } from 'bun:test';

import { NO_THING } from '../src/brands';
import { middle, type Point } from '../src/canvas/geometry';
import type { Pressed } from '../src/canvas/gestures';
import { toScreen } from '../src/canvas/view';
import { hungOn } from '../src/editor/minding';
import { moving } from '../src/editor/moving';
import { plain } from '../src/model';
import { begun, choose, chosen, isApart, isLeft, press, topOf, write } from './grownMind';
import { open, type Told } from './toldEditor';

describe('growing', () => {
  test('goes on with Tab and Enter, on both sides, and nothing lies on anything', () => {
    const all = begun();
    expect(all.joins()).toEqual(['A>a', 'A>b', 'A>c', 'A>d', 'a>a1', 'a>a2']);
    expect(['a', 'b', 'c', 'd'].map((text) => isLeft(all, text))).toEqual([
      false,
      true,
      false,
      true,
    ]);
    expect(topOf(all, 'a')).toBeLessThan(topOf(all, 'c'));
    expect(topOf(all, 'a1')).toBeLessThan(topOf(all, 'a2'));
    expect(isApart(all)).toBe(true);
  });
  test('the middle stays where it is', () => {
    const all = open();
    all.commands.beginMind('A');
    write(all, 'A');
    const before = all.shape('A').box;
    press(all, 'Tab');
    expect(all.shape('A').box).toEqual(before);
  });
  test('Enter puts the next one right below, before those that follow', () => {
    const all = begun();
    choose(all, 'a1');
    press(all, 'Enter');
    write(all, 'between');
    expect(topOf(all, 'between')).toBeGreaterThan(topOf(all, 'a1'));
    expect(topOf(all, 'between')).toBeLessThan(topOf(all, 'a2'));
  });
  test('each branch has a color of its own, and what comes from it too', () => {
    const all = begun();
    const strokes = ['a', 'b', 'c', 'd'].map((text) => all.shape(text).look.stroke);
    expect(new Set(strokes).size).toBe(4);
    expect(all.shape('a2').look.stroke).toBe(all.shape('a').look.stroke);
    expect(all.line('a', 'a2').look.stroke).toBe(all.shape('a').look.stroke);
  });
  test('a shape gets as large as its text, and small again', () => {
    const all = begun();
    choose(all, 'a1');
    const { width } = all.shape('a1').box;
    write(all, 'a longer text for this one');
    expect(chosen(all).box.width).toBeGreaterThan(width);
    expect(isApart(all)).toBe(true);
    write(all, 'a1');
    expect(chosen(all).box.width).toBe(width);
  });
  test('one is taken back in one step with its text, and an empty one goes', () => {
    const all = open();
    all.commands.beginMind('A');
    write(all, 'A');
    press(all, 'Tab');
    const { id } = chosen(all);
    expect(all.commands.dropEmpty(id)).toBe(true);
    expect(all.texts()).toEqual(['A']);
    expect(plain(chosen(all).text)).toBe('A');
    expect(all.commands.dropEmpty(all.shape('A').id)).toBe(false);
  });
});

describe('what is done with a branch', () => {
  test('it goes with all that comes from it, and the keyboard is at what it came from', () => {
    const all = begun();
    choose(all, 'a');
    press(all, 'Delete');
    expect(all.texts()).toEqual(['A', 'b', 'c', 'd']);
    expect(all.lines()).toHaveLength(3);
    expect(plain(chosen(all).text)).toBe('A');
  });
  test('it hangs on another one as the last there, but on nothing that comes from it', () => {
    const all = begun();
    const [a, b, inner] = ['a', 'b', 'a1'].map((text) => all.shape(text).id);
    expect(hungOn(all.editor.page(), a ?? NO_THING, inner ?? NO_THING)).toBeUndefined();
    all.editor.edit((page) => hungOn(page, a ?? NO_THING, b ?? NO_THING) ?? page);
    expect(all.joins()).toContain('b>a');
    expect(isLeft(all, 'a1')).toBe(true);
    expect(isApart(all)).toBe(true);
  });
  test('it is folded away and shown again, as it was', () => {
    const all = begun();
    const before = all.editor.page();
    choose(all, 'a');
    press(all, '.', { ctrlKey: true });
    expect(['a', 'a1', 'a2'].map((text) => all.shape(text).hidden)).toEqual([false, true, true]);
    expect(all.line('a', 'a1').hidden).toBe(true);
    expect(all.commands.mind()).toMatchObject({ canFold: true, isFolded: true });
    press(all, '.', { ctrlKey: true });
    expect(all.editor.page()).toEqual(before);
  });
  test('what was folded in it stays so, and a new one opens it', () => {
    const all = begun();
    choose(all, 'a1');
    press(all, 'Tab');
    write(all, 'deep');
    choose(all, 'a1');
    all.commands.foldBranch();
    choose(all, 'a');
    all.commands.foldBranch();
    all.commands.foldBranch();
    expect(['a1', 'deep'].map((text) => all.shape(text).hidden)).toEqual([false, true]);
    choose(all, 'a1');
    press(all, 'Tab');
    expect(all.shape('deep').hidden).toBe(false);
  });
});

describe('dragging a branch', () => {
  /** Drags the shape of that text by its middle. What is seen just before it is let go is looked at by `seen`. */
  const drag = (all: Told, text: string, to: Point, seen?: () => void): void => {
    const at = (point: Point): Pressed => ({
      at: toScreen(all.editor.state().view, point),
      target: null,
      shift: false,
      mod: false,
      alt: false,
      touch: false,
    });
    const { id, box } = all.shape(text);
    all.editor.select([id]);
    const held = moving({ editor: all.editor, guide: () => undefined }, at(middle(box)), id);
    held.move(at(to));
    seen?.();
    held.end(at(to), true);
  };
  test('on another shape it hangs there, with all that comes from it, while the others stand still', () => {
    const all = begun();
    const before = all.shape('d').box;
    drag(all, 'a', middle(before), () => {
      expect(all.shape('d').box).toEqual(before);
      expect(all.joins()).toContain('A>a');
    });
    expect(all.joins()).toContain('d>a');
    expect(all.joins()).not.toContain('A>a');
    expect(all.joins()).toContain('a>a1');
    expect(isApart(all)).toBe(true);
    all.editor.undo();
    expect(all.joins()).toContain('A>a');
  });
  test('over the middle it goes to the other side, and what comes from it is on its outer side', () => {
    const all = begun();
    const { x, y } = middle(all.shape('A').box);
    drag(all, 'a', { x: x - 200, y: y - 300 });
    expect(isLeft(all, 'a')).toBe(true);
    expect(all.shape('a1').box.x).toBeLessThan(all.shape('a').box.x);
    expect(topOf(all, 'a')).toBeLessThan(topOf(all, 'b'));
    expect(isApart(all)).toBe(true);
  });
  test('above another it comes before that one', () => {
    const all = begun();
    const { x } = middle(all.shape('a2').box);
    drag(all, 'a2', { x, y: topOf(all, 'a1') - 30 });
    expect(topOf(all, 'a2')).toBeLessThan(topOf(all, 'a1'));
    expect(all.joins()).toContain('a>a2');
  });
});

test('the arrows go through it', () => {
  const all = begun();
  choose(all, 'A');
  const gone = (key: string): string => {
    press(all, key);
    return plain(chosen(all).text);
  };
  expect(gone('ArrowRight')).toBe('a');
  expect(gone('ArrowDown')).toBe('c');
  expect(gone('ArrowUp')).toBe('a');
  expect(gone('ArrowRight')).toBe('a1');
  expect(gone('ArrowDown')).toBe('a2');
  expect(gone('ArrowLeft')).toBe('a');
  expect(gone('ArrowLeft')).toBe('A');
  expect(gone('ArrowLeft')).toBe('b');
  press(all, 'Tab', { shiftKey: true });
  expect(plain(chosen(all).text)).toBe('A');
});
