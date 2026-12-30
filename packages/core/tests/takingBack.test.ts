/** One change of a drawing that goes back, and the others that stay. */
import { describe, expect, test } from 'bun:test';

import { changesFrom } from '../src/comparing';
import { patched, removed, withLine } from '../src/editor/edits';
import { newLine } from '../src/file/fresh';
import { endAt, richOf, type Diagram, type Page, type Thing } from '../src/model';
import { takenBack } from '../src/takingBack';
import { at, opened, pageOf } from './handingSamples';
import { drawing, frame, made } from './stackSamples';

const line = { ...newLine('layer', endAt('a'), endAt('b'), 'orthogonal'), id: 'line' };
const inside = (id: string, parent: string): Thing => ({ ...at(id, 5), parent });
const was = drawing([at('a', 0), at('b', 130), inside('in', 'b'), at('c', 300), line]);
const later = (change: (page: Page) => Page): Diagram => ({ ...was, pages: [change(pageOf(was))] });
const back = (now: Diagram, id: string): Diagram => ({
  ...now,
  pages: [takenBack(was, pageOf(now), { id })],
});
const told = (now: Diagram): string[] =>
  changesFrom(was, now).map(({ id, kind }) => `${id} ${kind}`);
const added = (page: Page, ...things: Thing[]): Page => ({
  ...page,
  things: [...page.things, ...things],
});

describe('taking one change back', () => {
  test('leaves the others as they are now', () => {
    const { editor, hand, change, shape } = opened(pageOf(was).things);
    hand.compareWith(editor.diagram());
    change('a', { text: richOf('New') });
    change('c', { text: richOf('Other') });
    const [first] = hand.changes() ?? [];
    if (first === undefined) throw new Error('no change');
    expect(hand.canTakeBack(first)).toBeTrue();
    hand.takeBack(first);
    expect(shape('a').text).toEqual(at('a', 0).text);
    expect(shape('c').text).toEqual(richOf('Other'));
    // It is a step like any other
    editor.undo();
    expect(shape('a').text).toEqual(richOf('New'));
  });
  test('what is gone comes back in its place, with what lay in it and its lines', () => {
    const now = later((page) => removed(page, ['b']));
    expect(told(now)).toEqual(['b gone', 'in gone', 'line gone']);
    expect(pageOf(back(now, 'b')).things).toEqual(pageOf(was).things);
    // A line needs both of its ends, and what lies in something needs that
    expect(told(back(now, 'line'))).toEqual([]);
    expect(told(back(now, 'in'))).toEqual([]);
  });
  test('what is new goes, and what was there before does not go with it', () => {
    const now = later((page) => {
      const wider = added(page, at('box', 500));
      const tied = withLine(wider, ['line'], { to: endAt('box') });
      const things = tied.things.map((one) => (one.id === 'c' ? inside('c', 'box') : one));
      return { ...tied, things };
    });
    expect(told(now)).toEqual(['c changed', 'line changed', 'box new']);
    expect(told(back(now, 'box'))).toEqual([]);
    expect(told(back(now, 'line'))).toEqual(['c changed', 'box new']);
  });
  test('two that lie in each other the other way round do not end in a circle', () => {
    const now = later((page) => ({
      ...page,
      things: page.things.map((one) =>
        one.id === 'b' ? inside('b', 'in') : one.id === 'in' ? { ...one, parent: 'layer' } : one,
      ),
    }));
    expect(told(back(now, 'in'))).toEqual([]);
  });
  test('what a shape in a stack got goes again', () => {
    const { editor, hand, change, shape } = opened([frame(), made('one', [50, 20])]);
    editor.edit((page) => patched(page, ['frame'], (thing) => ({ ...thing, tooltip: 'x' })));
    hand.compareWith(editor.diagram());
    change('one', { name: 'Mine' });
    const [first] = hand.changes() ?? [];
    if (first === undefined) throw new Error('no change');
    hand.takeBack(first);
    expect(shape('one').name).toBeUndefined();
    expect(hand.changes()).toEqual([]);
  });
});
