/** What the links of a drawing do over time: standing out, fading, moving the sheet, waiting, and the order of all that. */
import { afterEach, describe, expect, test } from 'bun:test';

import { PageId, sure } from '../src/brands';
import { glowMarks } from '../src/editor/glowMarks';
import { actionsOf } from '../src/file/actions';
import { endAll, follow, linkOf, open, until } from './actingLink';
import { thingIds } from './ids';

afterEach(endAll);

describe('what stands out', () => {
  test('is marked for a while, more than one at a time', async () => {
    const { editor } = await follow(
      { highlight: { cells: ['a'], color: '#f00', opacity: 60, duration: 40 } },
      { highlight: { cells: ['l'], duration: 1500 } },
    );
    const { glows, view } = editor.state();
    expect(glows).toEqual([
      { ids: thingIds('a'), color: '#f00', opacity: 0.6 },
      { ids: thingIds('l'), color: '#00ff00', opacity: 1 },
    ]);
    const marks = glowMarks(editor.scene(), view, glows);
    expect(marks.map(({ tag }) => tag)).toEqual(['polygon', 'polyline']);
    expect(marks[0]?.attrs['stroke']).toBe('#f00');
    expect(
      glowMarks(editor.scene(), view, [{ ids: thingIds('gone'), color: 'red', opacity: 1 }]),
    ).toEqual([]);
    await until(() => editor.state().glows.length === 1);
    expect(editor.state().glows[0]?.ids).toEqual(thingIds('l'));
  });
  test('a color that is none cannot bring anything else in', () => {
    const [action] = actionsOf(linkOf({ highlight: { cells: ['a'], color: 'url(//x)' } })) ?? [];
    expect(action).toMatchObject({ color: '#00ff00' });
  });
});

describe('the look', () => {
  test('gets an opacity, as a share or in percent', async () => {
    const share = await follow({ opacity: { cells: ['b'], value: 0.25 } });
    expect(share.opacity('b')).toBe(0.25);
    const percent = await follow({ opacity: { cells: ['b'], value: 25 } });
    expect(percent.opacity('b')).toBe(0.25);
  });
  test('changes by a key of the file, and goes on with the next press', async () => {
    const { commands, fill, editor } = await follow({
      toggleStyle: { cells: ['a'], key: 'fillColor', defaultValue: '#00ff00' },
    });
    const before = editor.diagram();
    expect(fill('a')).toBe('#00ff00');
    commands.follow('press');
    expect(fill('a')).toBe('#ff0000');
    commands.follow('press');
    expect(fill('a')).toBe('#00ff00');
    expect(editor.diagram()).toBe(before);
  });
  test('several keys add up', async () => {
    const { thing, opacity } = await follow(
      { style: { cells: ['b'], key: 'fillColor', value: '#0000ff' } },
      { style: { cells: ['b'], key: 'strokeWidth', value: 4 } },
      { opacity: { cells: ['b'], value: 0.5 } },
      { style: { cells: ['b'] } },
    );
    expect(thing('b')).toMatchObject({ look: { fill: '#0000ff', strokeWidth: 4 } });
    expect(opacity('b')).toBe(0.5);
  });
  test('a switch of two values, and one that is on or off', async () => {
    const two = await follow({
      toggleStyle: { cells: ['b'], key: 'strokeWidth', defaultValue: '1', value: '5' },
    });
    expect(two.thing('b')).toMatchObject({ look: { strokeWidth: 5 } });
    two.commands.follow('press');
    expect(two.thing('b')).toMatchObject({ look: { strokeWidth: 1 } });
    const shadow = await follow({ toggleStyle: { cells: ['b'], key: 'dashed' } });
    const [on] = [JSON.stringify(shadow.thing('b'))];
    shadow.commands.follow('press');
    expect(JSON.stringify(shadow.thing('b'))).not.toBe(on);
  });
});

describe('slowly', () => {
  test('something goes, and comes back as it was drawn', async () => {
    const { opacity, hidden, thing } = await follow(
      { fadeOut: { cells: ['a'], delay: 60 } },
      { fadeIn: { cells: ['a'], delay: 60 } },
    );
    const seen: number[] = [];
    await until(() => {
      seen.push(opacity('a'));
      return hidden().includes('a') || (seen.length > 1 && (seen.at(-1) ?? 0) > (seen.at(-2) ?? 1));
    });
    expect(Math.max(...seen)).toBeLessThanOrEqual(0.5);
    await until(() => opacity('a') === 0.5 && !hidden().includes('a'));
    expect(thing('a').hidden).toBe(false);
  });
  test('who wants no motion sees the end at once', async () => {
    const { commands, hidden, editor } = await open(
      linkOf(
        { fadeOut: { cells: ['a'], delay: 5000 } },
        { viewbox: { x: 0, y: 0, width: 100, height: 75, smooth: true } },
      ),
      { isCalm: true },
    );
    commands.follow('press');
    expect(hidden()).toEqual(['a']);
    expect(editor.state().view).toMatchObject({ x: 0, y: 0, scale: 8 });
  });
  test('another press ends what still goes on, and what was to come does not', async () => {
    const { commands, hidden } = await follow(
      { fadeOut: { cells: ['a'], delay: 5000 } },
      { hide: { cells: ['b'] } },
    );
    expect(hidden()).toEqual([]);
    commands.endActions();
    expect(hidden()).toEqual(['a']);
    await Bun.sleep(30);
    expect(hidden()).toEqual(['a']);
  });
});

describe('the order', () => {
  test('a step waits for the one before it, one that begins at once does not', async () => {
    const { hidden } = await follow(
      { wait: 40 },
      { hide: { cells: ['a'] }, immediate: true },
      { hide: { cells: ['b'] } },
    );
    expect(hidden()).toEqual(['a']);
    await until(() => hidden().length === 2);
    expect(hidden()).toEqual(['a', 'b']);
  });
  test('another page ends it', async () => {
    const { editor, hidden } = await follow({ wait: 20 }, { hide: { cells: ['*'] } });
    editor.showPage('p1');
    await Bun.sleep(60);
    expect(hidden()).toEqual([]);
  });
  test('it goes on after a page that it has turned itself', async () => {
    const { editor, hidden } = await follow(
      { page: 'next' },
      { wait: 10 },
      { hide: { cells: ['z'] } },
    );
    expect(editor.page().id).toBe(sure(PageId, 'p1'));
    await until(() => hidden().includes('z'));
  });
  test('the pages go round', async () => {
    const back = await follow({ page: 'previous' });
    expect(back.editor.page().id).toBe(sure(PageId, 'p2'));
    const on = await follow({ page: 'next' }, { page: 'next' }, { page: 'next' });
    expect(on.editor.page().id).toBe(sure(PageId, 'p0'));
  });
  test('in the editor all of it is one step back', async () => {
    const { editor, commands, hidden, opacity } = await open(
      linkOf(
        { fadeOut: { cells: ['a'], delay: 5000 } },
        { opacity: { cells: ['b'], value: 0.1 } },
        { hide: { cells: ['c'] } },
      ),
      { fixed: false },
    );
    commands.follow('press');
    expect(hidden()).toEqual(['a', 'c']);
    expect(opacity('b')).toBeCloseTo(0.1);
    editor.undo();
    expect(hidden()).toEqual([]);
    expect(opacity('b')).toBe(1);
    expect(editor.canUndo()).toBe(false);
  });
});

describe('the sheet', () => {
  test('goes to a thing at once, or smoothly', async () => {
    const jump = await follow({ scroll: { cells: ['c'] } });
    expect(jump.editor.state().view).toMatchObject({ x: 5040 - 400, scale: 1 });
    const slide = await follow({ scroll: { cells: ['c'], smooth: true } });
    expect(slide.editor.state().view.x).toBeLessThan(4640);
    await until(() => slide.editor.state().view.x === 4640);
  });
  test('shows a part of it, and nothing else moves it then', async () => {
    const { editor } = await follow(
      { toggle: { cells: ['c'] } },
      { toggle: { cells: ['c'] } },
      { viewbox: { x: 100, y: 0, width: 400, height: 300 } },
    );
    expect(editor.state().view).toMatchObject({ x: 100, y: 0, scale: 2 });
  });
});
