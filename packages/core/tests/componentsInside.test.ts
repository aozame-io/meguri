/** Components that lie in others, how one ends, and how one is made. */
import { describe, expect, test } from 'bun:test';

import { PageId, sure } from '../src/brands';
import { componentsOf } from '../src/editor/components';
import { inserted, patched, removed } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { endAt, type Page } from '../src/model';
import { open, CARD, inCard, twoCards, shapeOf, fill } from './componentSamples';
import { thingId, thingIds } from './ids';
import { drawing, get, made } from './stackSamples';

describe('components in components', () => {
  /** A list with a copy of the card in it, that is a component too, and a copy of the list. */
  function lists() {
    const list = made(thingId('list'), [400, 300], {
      parent: thingId('layer'),
      container: true,
    });
    const { editor, commands, copy } = twoCards([
      CARD,
      inCard('a', 10),
      { ...list, box: { x: 400, y: 0, width: 400, height: 300 } },
    ]);
    editor.edit((page) =>
      patched(page, [copy], (thing) => ({ ...thing, parent: thingId('list') })),
    );
    editor.select(thingIds('list'));
    commands.makeComponent();
    commands.duplicate();
    const [second = ''] = editor.selection();
    return { editor, commands, copy, second };
  }
  test('a change goes through all of them', () => {
    const { editor, copy, second } = lists();
    const inner = shapeOf(editor.page(), second, copy);
    expect(inner.copyOf).toBe(thingId(copy));
    editor.edit((page) => inserted(fill(page, 'a', '#ff0000'), [inCard('n', 100)]));
    const a = shapeOf(editor.page(), copy, 'a');
    expect(shapeOf(editor.page(), second, a.id).look.fill).toBe('#ff0000');
    const n = shapeOf(editor.page(), copy, 'n');
    expect(editor.page().things.filter(({ copyOf }) => copyOf === n.id)).toHaveLength(1);
    expect(shapeOf(editor.page(), second, n.id).parent).toBe(inner.id);
  });
  test('a list that is let go keeps the card in it as a copy of the card', () => {
    const { editor, commands, copy, second } = lists();
    const inner = shapeOf(editor.page(), second, copy).id;
    editor.select(thingIds(second));
    commands.detach();
    expect(get(editor.page(), second).copyOf).toBeUndefined();
    expect(get(editor.page(), inner).copyOf).toBe(thingId('card'));
    editor.edit((page) => fill(page, 'a', '#ff0000'));
    expect(shapeOf(editor.page(), inner, 'a').look.fill).toBe('#ff0000');
  });
  test('a component that gets a copy of itself does not go on forever', () => {
    const { editor, copy, second } = lists();
    editor.edit((page) =>
      patched(page, [second], (thing) => ({ ...thing, parent: thingId('card') })),
    );
    const count = editor.page().things.length;
    expect(get(editor.page(), second).copyOf).toBeUndefined();
    editor.edit((page) => fill(page, 'a', '#ff0000'));
    expect(editor.page().things).toHaveLength(count);
    expect(shapeOf(editor.page(), copy, 'a').look.fill).toBe('#ff0000');
  });
});

describe('the end of a component', () => {
  test('its copies stay as they are, as things of their own', () => {
    const { editor, commands, copy } = twoCards();
    editor.edit((page) => removed(page, thingIds('card')));
    expect(get(editor.page(), copy)).toMatchObject({ copyOf: undefined, text: CARD.text });
    expect(editor.page().things.every((thing) => thing.copyOf === undefined)).toBe(true);
    editor.undo();
    editor.select(thingIds('card'));
    commands.detach();
    expect(get(editor.page(), copy).copyOf).toBeUndefined();
    expect(componentsOf(editor.diagram())).toEqual([]);
  });
  test('one that is cut and pasted is a component again', async () => {
    const { editor, commands } = twoCards();
    editor.select(thingIds('card'));
    const text = commands.copied() ?? '';
    await commands.paste(text);
    expect(get(editor.page(), editor.selection()[0] ?? '').copyOf).toBe(thingId('card'));
    editor.edit((page) => removed(page, thingIds('card')));
    await commands.paste(text);
    expect(get(editor.page(), editor.selection()[0] ?? '')).toMatchObject({
      component: { name: '' },
      copyOf: undefined,
    });
  });
});

describe('making one', () => {
  test('several things become a group; a line, or what lies in a copy, cannot be one', () => {
    const line = {
      ...newLine(thingId('layer'), endAt(thingId('a')), endAt(thingId('b')), 'straight'),
      id: thingId('l'),
    };
    const [a, b] = ['a', 'b'].map((id) =>
      made(thingId(id), [10, 10], { parent: thingId('layer') }),
    );
    if (a === undefined || b === undefined) throw new Error('two shapes');
    const before = drawing([a, b]);
    const { editor, commands } = open({
      ...before,
      pages: before.pages.map((page) => inserted(page, [line])),
    });
    editor.select(thingIds('l'));
    expect(commands.canMakeComponent()).toBe(false);
    editor.select(thingIds('a', 'b'));
    commands.makeComponent();
    const [group = ''] = editor.selection();
    expect(get(editor.page(), group)).toMatchObject({ shape: 'group', component: { name: '' } });
    editor.select(thingIds('a'));
    expect(commands.canMakeComponent()).toBe(false);
  });
  test('an id that another page has too is given up', () => {
    const before = drawing([CARD, inCard('a', 10)]);
    const [page] = before.pages;
    if (page === undefined) throw new Error('no page');
    const second = { ...page, id: sure(PageId, 'second') };
    const { editor, commands } = open({ ...before, pages: [page, second] });
    editor.select(thingIds('card'));
    commands.makeComponent();
    const [id = ''] = editor.selection();
    expect(id).not.toBe('card');
    expect(editor.page().things.filter(({ parent }) => parent === id)).toHaveLength(1);
    expect(editor.diagram().pages[1]?.things).toEqual(page.things);
  });
});

test('files of both kinds keep components and copies', async () => {
  const { editor } = twoCards();
  editor.edit((page) =>
    patched(page, ['card'], (thing) =>
      thing.kind === 'shape' ? { ...thing, component: { name: 'Card; 100% = ü' } } : thing,
    ),
  );
  const check = async (format: 'json' | 'drawio'): Promise<void> => {
    const text = writeDiagram({ ...editor.diagram(), format });
    const { pages } = await readDiagram(text);
    const links = (page: Page | undefined): unknown =>
      page?.things.map((thing) => [
        thing.id,
        thing.copyOf,
        thing.kind === 'shape' ? thing.component : undefined,
      ]);
    expect(links(pages[0])?.toString()).toContain('card');
    expect(JSON.stringify(links(pages[0]))).toContain('Card; 100% = ü');
    const known = editor.page().things.map(({ copyOf }) => copyOf);
    expect(pages[0]?.things.flatMap(({ copyOf }) => copyOf ?? [])).toEqual(
      known.flatMap((id) => id ?? []),
    );
  };
  await Promise.all([check('json'), check('drawio')]);
  expect(newShape('rectangle', thingId('x'), CARD.box).copyOf).toBeUndefined();
});
