/** What is not the same in an earlier file of a drawing. */
import { describe, expect, test } from 'bun:test';

import { PageId, sure } from '../src/brands';
import { removed, withLine } from '../src/editor/edits';
import { newLine } from '../src/file/fresh';
import { readOwn } from '../src/file/ownRead';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { endAt, richOf, type Diagram } from '../src/model';
import { all, at, opened, parts } from './handingSamples';
import { thingId, thingIds } from './ids';
import { drawing } from './stackSamples';

describe('what has changed', () => {
  const line = {
    ...newLine(thingId('layer'), endAt(thingId('a')), endAt(thingId('b')), 'orthogonal'),
    id: thingId('line'),
  };
  const things = [at('a', 0), at('b', 130), at('c', 300), line];
  test('a drawing that was saved and opened again has no changes', async () => {
    const was = drawing(things);
    const { editor, hand } = opened(things);
    expect(hand.changes()).toBeUndefined();
    hand.compareWith(was);
    expect(hand.changes()).toEqual([]);
    editor.open(await readDrawio(writeDrawio(was)));
    hand.compareWith(await readDrawio(writeDrawio(readOwn(JSON.parse(writeOwn(was))))));
    expect(hand.changes()).toEqual([]);
  });
  test('each thing is told of with what is different', () => {
    const { editor, hand, change, shape } = opened(things);
    hand.compareWith(editor.diagram());
    change('a', { box: { x: 10, y: 0, width: 120, height: 40 }, text: richOf('Hello') });
    change('b', { look: { ...shape('b').look, fill: '#ff0000' }, ready: true });
    editor.edit((page) => removed(page, thingIds('c')));
    editor.edit((page) => ({ ...page, things: [...page.things, at('d', 500)] }));
    editor.edit((page) => withLine(page, ['line'], { to: endAt(thingId('d')) }));
    const said = (hand.changes() ?? []).map(({ id, kind, what }) => [id, kind, what.join(' ')]);
    expect(said).toEqual([
      ['a', 'changed', 'place size text'],
      ['b', 'changed', 'look more'],
      ['line', 'changed', 'ends'],
      ['d', 'new', ''],
      ['c', 'gone', ''],
    ]);
    // Asked again, it is not worked out again
    expect(hand.changes()).toBe(hand.changes());
    hand.compareWith(undefined);
    expect(hand.changes()).toBeUndefined();
  });
  test('the CSS of a thing is told by its lines, in the colors chosen', () => {
    const { editor, hand, change, shape } = opened(things);
    hand.compareWith(editor.diagram());
    expect(hand.cssChanges(thingId('a'))).toEqual({ gone: [], come: [] });
    change('a', { look: { ...shape('a').look, fill: '#ff0000' } });
    expect(hand.cssChanges(thingId('a'))).toEqual({
      gone: ['background: #ffffff;'],
      come: ['background: #ff0000;'],
    });
    hand.writeColors('hsl');
    expect(hand.cssChanges(thingId('a'))?.come).toEqual(['background: hsl(0 100% 50%);']);
    expect(hand.cssChanges(thingId('nothing'))).toBeUndefined();
  });
  test('pages are found by their id, or else by their name', () => {
    const { editor, hand } = opened(things);
    const [page] = editor.diagram().pages;
    if (page === undefined) throw new Error('no page');
    const was: Diagram = {
      ...editor.diagram(),
      pages: [
        { ...page, id: sure(PageId, 'other') },
        { ...page, id: sure(PageId, 'gone'), name: 'Old', things: [at('old', 0)] },
      ],
    };
    hand.compareWith(was);
    expect((hand.changes() ?? []).map(({ id, kind, page: on }) => [on, id, kind])).toEqual([
      ['gone', 'old', 'gone'],
    ]);
  });
  test('what is new and what has changed stands out on the drawing while the panel is open', () => {
    const { editor, hand, change } = opened(things);
    hand.compareWith(editor.diagram());
    change('a', { text: richOf('Hello') });
    editor.edit((page) => ({ ...page, things: [...page.things, at('d', 500)] }));
    expect(parts(hand.notedMarks(all), 'glow')).toEqual([]);
    hand.showNotes(true);
    expect(parts(hand.notedMarks(all), 'glow')).toHaveLength(2);
  });
});

test('the marks leave the name below a picture free, and a frame that only grew is not marked', () => {
  const below = { beside: { x: 0, y: 1 }, wraps: false, valign: 'top' as const };
  const frame = { ...at('frame', 0), container: true };
  const logo = at('a', 200);
  const { editor, hand, change } = opened([frame, logo]);
  hand.compareWith(editor.diagram());
  hand.showNotes(true);
  change('frame', { box: { ...frame.box, height: 400 } });
  change('a', { text: richOf('Queue'), textLook: { ...logo.textLook, ...below } });
  const glows = hand.notedMarks(() => true).filter(({ attrs }) => attrs['data-part'] === 'glow');
  expect(glows).toHaveLength(1);
  const ys = String(glows[0]?.attrs['points'])
    .split(' ')
    .map((point) => Number(point.split(',')[1]));
  expect(Math.max(...ys)).toBeGreaterThan(logo.box.y + logo.box.height + 10);
});
