/** Components: what goes along to their copies, and what a copy keeps. */
import { describe, expect, test } from 'bun:test';

import { componentsOf } from '../src/editor/components';
import { inserted, ordered, patched, removed, withText } from '../src/editor/edits';
import { newLine } from '../src/file/fresh';
import { endAt, richOf, type Shape } from '../src/model';
import { inCard, twoCards, partOf, shapeOf, said, fill } from './componentSamples';
import { thingId, thingIds } from './ids';
import { frame, get, HUG, made } from './stackSamples';

describe('copies', () => {
  test('a second one of a component is a copy, and a copy of that is one of the component', () => {
    const { editor, commands, copy } = twoCards();
    expect(get(editor.page(), copy)).toMatchObject({ copyOf: 'card', component: undefined });
    expect(get(editor.page(), 'card').component).toEqual({ name: '' });
    commands.duplicate();
    const [third = ''] = editor.selection();
    expect(get(editor.page(), third).copyOf).toBe(thingId('card'));
    expect(partOf(editor.page(), third, 'a')).toBeDefined();
  });
  test('a change goes along, except where the copy was changed itself', () => {
    const { editor, copy } = twoCards();
    editor.edit((page) => withText(page, 'a', richOf('Buy')));
    expect(said(partOf(editor.page(), copy, 'a'))).toBe('Buy');
    editor.edit((page) => withText(page, shapeOf(page, copy, 'a').id, richOf('Sell')));
    editor.edit((page) => fill(withText(page, 'a', richOf('Buy now')), 'a', '#ff0000'));
    expect(said(partOf(editor.page(), copy, 'a'))).toBe('Sell');
    expect(shapeOf(editor.page(), copy, 'a').look.fill).toBe('#ff0000');
    editor.undo();
    expect(shapeOf(editor.page(), copy, 'a').look.fill).toBe('#ffffff');
  });
  test('each copy stands and turns by itself', () => {
    const { editor, copy } = twoCards();
    const { x, y } = get(editor.page(), copy).box;
    editor.edit((page) =>
      patched(page, ['card'], (thing) =>
        thing.kind === 'shape'
          ? { ...thing, rotation: 30, box: { x: 500, y: 500, width: 240, height: 100 } }
          : thing,
      ),
    );
    expect(get(editor.page(), copy)).toMatchObject({
      rotation: 0,
      box: { x, y, width: 240, height: 100 },
    });
  });
  test('what is put into the component, taken out or put in another order is so in the copies', () => {
    const { editor, copy } = twoCards();
    const parts = (): string[] =>
      editor.page().things.flatMap(({ parent, copyOf }) => (parent === copy ? [copyOf ?? ''] : []));
    editor.edit((page) => {
      const line = {
        ...newLine(thingId('card'), endAt(thingId('a')), endAt(thingId('c')), 'straight'),
        id: thingId('l'),
      };
      return inserted(page, [inCard('c', 140), line]);
    });
    expect(parts()).toEqual(['a', 'b', 'c', 'l']);
    const line = partOf(editor.page(), copy, 'l');
    expect(line?.kind === 'line' && line.from.thing).toBe(shapeOf(editor.page(), copy, 'a').id);
    editor.edit((page) => ordered(page, ['c'], 'back'));
    expect(parts()).toEqual(['c', 'a', 'b', 'l']);
    editor.edit((page) => removed(page, thingIds('c')));
    expect(parts()).toEqual(['a', 'b']);
  });
  test('what was taken out of a copy stays out, and comes back when it is reset', () => {
    const { editor, commands, copy } = twoCards();
    editor.edit((page) => removed(page, [shapeOf(page, copy, 'a').id]));
    editor.edit((page) => fill(page, 'a', '#00ff00'));
    expect(partOf(editor.page(), copy, 'a')).toBeUndefined();
    editor.edit((page) => fill(page, copy, '#0000ff'));
    editor.select(thingIds(copy));
    commands.resetCopy();
    expect(shapeOf(editor.page(), copy, 'a').look.fill).toBe('#00ff00');
    expect(get(editor.page(), copy).look.fill).toBe('#ffffff');
  });
  test('copies on other pages follow, also in a drag', () => {
    const { editor, commands } = twoCards();
    const things = componentsOf(editor.diagram())[0]?.things ?? [];
    editor.addPage('Two');
    commands.stamp(things);
    const [copy = ''] = editor.selection();
    expect(get(editor.page(), copy).copyOf).toBe(thingId('card'));
    const [one, two] = editor.diagram().pages;
    editor.showPage(one?.id ?? '');
    editor.draft(fill(editor.page(), 'card', '#ff0000'));
    const shown = [...editor.scene().placed.values()].map(({ shape }) => shape);
    expect(shown.filter(({ look }) => look.fill === '#ff0000')).toHaveLength(2);
    editor.edit((page) => fill(page, 'card', '#ff0000'));
    editor.showPage(two?.id ?? '');
    expect(get(editor.page(), copy).look.fill).toBe('#ff0000');
    editor.select(thingIds(copy));
    commands.showComponent();
    expect(editor.selection()).toEqual(thingIds('card'));
    expect(editor.page().id === one?.id).toBe(true);
    editor.removePage(one?.id ?? '');
    expect(get(editor.page(), copy).copyOf).toBeUndefined();
  });
});

describe('auto layout', () => {
  test('a copy with a longer text of its own has its own size', () => {
    const text = (id: string): Shape =>
      made(thingId(id), [40, 20], {
        sizing: HUG,
        text: richOf('Buy'),
        parent: thingId('frame'),
      });
    const { editor, copy } = twoCards([frame({ sizing: HUG }), text('t'), text('u')]);
    const width = (id: string): number => get(editor.page(), id).box.width;
    editor.edit((page) => withText(page, 'frame', []));
    editor.edit((page) => withText(page, 't', richOf('Put it into the cart')));
    expect(width(copy)).toBe(width('frame'));
    const own = shapeOf(editor.page(), copy, 't').id;
    editor.edit((page) => withText(page, own, richOf('No')));
    const short = width(copy);
    expect(short).toBeLessThan(width('frame'));
    editor.edit((page) => withText(page, 't', richOf('Put it into the cart now')));
    expect(width(copy)).toBe(short);
    expect(get(editor.page(), own).sizing).toEqual(HUG);
    expect(get(editor.page(), copy).sizing).toEqual(HUG);
  });
});
