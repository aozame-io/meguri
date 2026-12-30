/** Components: what goes along to their copies, and what a copy keeps. */
import { describe, expect, test } from 'bun:test';

import { PageId, sure } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands, type Commands } from '../src/editor/commands';
import { componentsOf } from '../src/editor/components';
import { createEditor, type Editor } from '../src/editor/editor';
import { inserted, ordered, patched, removed, withLook, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import {
  endAt,
  plain,
  richOf,
  type Diagram,
  type Page,
  type Shape,
  type Thing,
} from '../src/model';
import { drawing, frame, get, HUG, made } from './stackSamples';

const open = (diagram: Diagram): { editor: Editor; commands: Commands } => {
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  return { editor, commands };
};
const CARD = made('card', [200, 100], { parent: 'layer', container: true, text: richOf('Card') });
const inCard = (id: string, x: number, change: Partial<Shape> = {}): Shape =>
  made(id, [50, 20], { parent: 'card', box: { x, y: 10, width: 50, height: 20 }, ...change });
/** A card that is a component, with one copy of it. */
function twoCards(things: readonly Shape[] = [CARD, inCard('a', 10), inCard('b', 80)]) {
  const { editor, commands } = open(drawing(things));
  editor.select([things[0]?.id ?? '']);
  commands.makeComponent();
  commands.duplicate();
  const [copy = ''] = editor.selection();
  return { editor, commands, copy };
}
const partOf = (page: Page, copy: string, original: string): Thing | undefined => {
  const inside = (thing: Thing): boolean =>
    thing.parent === copy || page.things.some((one) => one.id === thing.parent && inside(one));
  return page.things.find((thing) => thing.copyOf === original && inside(thing));
};
const shapeOf = (page: Page, copy: string, original: string): Shape =>
  get(page, partOf(page, copy, original)?.id ?? '');
const said = (thing: Thing | undefined): string => plain(thing?.text ?? []);
const fill = (page: Page, id: string, color: string): Page => withLook(page, [id], { fill: color });

describe('copies', () => {
  test('a second one of a component is a copy, and a copy of that is one of the component', () => {
    const { editor, commands, copy } = twoCards();
    expect(get(editor.page(), copy)).toMatchObject({ copyOf: 'card', component: undefined });
    expect(get(editor.page(), 'card').component).toEqual({ name: '' });
    commands.duplicate();
    const [third = ''] = editor.selection();
    expect(get(editor.page(), third).copyOf).toBe('card');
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
      const line = { ...newLine('card', endAt('a'), endAt('c'), 'straight'), id: 'l' };
      return inserted(page, [inCard('c', 140), line]);
    });
    expect(parts()).toEqual(['a', 'b', 'c', 'l']);
    const line = partOf(editor.page(), copy, 'l');
    expect(line?.kind === 'line' && line.from.thing).toBe(shapeOf(editor.page(), copy, 'a').id);
    editor.edit((page) => ordered(page, ['c'], 'back'));
    expect(parts()).toEqual(['c', 'a', 'b', 'l']);
    editor.edit((page) => removed(page, ['c']));
    expect(parts()).toEqual(['a', 'b']);
  });
  test('what was taken out of a copy stays out, and comes back when it is reset', () => {
    const { editor, commands, copy } = twoCards();
    editor.edit((page) => removed(page, [shapeOf(page, copy, 'a').id]));
    editor.edit((page) => fill(page, 'a', '#00ff00'));
    expect(partOf(editor.page(), copy, 'a')).toBeUndefined();
    editor.edit((page) => fill(page, copy, '#0000ff'));
    editor.select([copy]);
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
    expect(get(editor.page(), copy).copyOf).toBe('card');
    const [one, two] = editor.diagram().pages;
    editor.showPage(one?.id ?? '');
    editor.draft(fill(editor.page(), 'card', '#ff0000'));
    const shown = [...editor.scene().placed.values()].map(({ shape }) => shape);
    expect(shown.filter(({ look }) => look.fill === '#ff0000')).toHaveLength(2);
    editor.edit((page) => fill(page, 'card', '#ff0000'));
    editor.showPage(two?.id ?? '');
    expect(get(editor.page(), copy).look.fill).toBe('#ff0000');
    editor.select([copy]);
    commands.showComponent();
    expect(editor.selection()).toEqual(['card']);
    expect(editor.page().id === one?.id).toBe(true);
    editor.removePage(one?.id ?? '');
    expect(get(editor.page(), copy).copyOf).toBeUndefined();
  });
});

describe('auto layout', () => {
  test('a copy with a longer text of its own has its own size', () => {
    const text = (id: string): Shape =>
      made(id, [40, 20], { sizing: HUG, text: richOf('Buy'), parent: 'frame' });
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

describe('components in components', () => {
  /** A list with a copy of the card in it, that is a component too, and a copy of the list. */
  function lists() {
    const list = made('list', [400, 300], { parent: 'layer', container: true });
    const { editor, commands, copy } = twoCards([
      CARD,
      inCard('a', 10),
      { ...list, box: { x: 400, y: 0, width: 400, height: 300 } },
    ]);
    editor.edit((page) => patched(page, [copy], (thing) => ({ ...thing, parent: 'list' })));
    editor.select(['list']);
    commands.makeComponent();
    commands.duplicate();
    const [second = ''] = editor.selection();
    return { editor, commands, copy, second };
  }
  test('a change goes through all of them', () => {
    const { editor, copy, second } = lists();
    const inner = shapeOf(editor.page(), second, copy);
    expect(inner.copyOf).toBe(copy);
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
    editor.select([second]);
    commands.detach();
    expect(get(editor.page(), second).copyOf).toBeUndefined();
    expect(get(editor.page(), inner).copyOf).toBe('card');
    editor.edit((page) => fill(page, 'a', '#ff0000'));
    expect(shapeOf(editor.page(), inner, 'a').look.fill).toBe('#ff0000');
  });
  test('a component that gets a copy of itself does not go on forever', () => {
    const { editor, copy, second } = lists();
    editor.edit((page) => patched(page, [second], (thing) => ({ ...thing, parent: 'card' })));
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
    editor.edit((page) => removed(page, ['card']));
    expect(get(editor.page(), copy)).toMatchObject({ copyOf: undefined, text: CARD.text });
    expect(editor.page().things.every((thing) => thing.copyOf === undefined)).toBe(true);
    editor.undo();
    editor.select(['card']);
    commands.detach();
    expect(get(editor.page(), copy).copyOf).toBeUndefined();
    expect(componentsOf(editor.diagram())).toEqual([]);
  });
  test('one that is cut and pasted is a component again', async () => {
    const { editor, commands } = twoCards();
    editor.select(['card']);
    const text = commands.copied() ?? '';
    await commands.paste(text);
    expect(get(editor.page(), editor.selection()[0] ?? '').copyOf).toBe('card');
    editor.edit((page) => removed(page, ['card']));
    await commands.paste(text);
    expect(get(editor.page(), editor.selection()[0] ?? '')).toMatchObject({
      component: { name: '' },
      copyOf: undefined,
    });
  });
});

describe('making one', () => {
  test('several things become a group; a line, or what lies in a copy, cannot be one', () => {
    const line = { ...newLine('layer', endAt('a'), endAt('b'), 'straight'), id: 'l' };
    const [a, b] = ['a', 'b'].map((id) => made(id, [10, 10], { parent: 'layer' }));
    if (a === undefined || b === undefined) throw new Error('two shapes');
    const before = drawing([a, b]);
    const { editor, commands } = open({
      ...before,
      pages: before.pages.map((page) => inserted(page, [line])),
    });
    editor.select(['l']);
    expect(commands.canMakeComponent()).toBe(false);
    editor.select(['a', 'b']);
    commands.makeComponent();
    const [group = ''] = editor.selection();
    expect(get(editor.page(), group)).toMatchObject({ shape: 'group', component: { name: '' } });
    editor.select(['a']);
    expect(commands.canMakeComponent()).toBe(false);
  });
  test('an id that another page has too is given up', () => {
    const before = drawing([CARD, inCard('a', 10)]);
    const [page] = before.pages;
    if (page === undefined) throw new Error('no page');
    const second = { ...page, id: sure(PageId, 'second') };
    const { editor, commands } = open({ ...before, pages: [page, second] });
    editor.select(['card']);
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
  expect(newShape('rectangle', 'x', CARD.box).copyOf).toBeUndefined();
});
