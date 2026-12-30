/** Variants of a component: made from it, and what a copy keeps when it becomes another one. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { componentsOf } from '../src/editor/components';
import { createEditor } from '../src/editor/editor';
import { inserted, patched, removed, withLook, withText } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { plain, richOf, type Diagram, type Shape } from '../src/model';
import { thingId, thingIds } from './ids';
import { drawing, get, made } from './stackSamples';

const open = (diagram: Diagram) => {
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
  const inside = (parent: string): Shape[] =>
    editor
      .page()
      .things.filter((one): one is Shape => one.kind === 'shape' && one.parent === parent);
  const texts = (parent: string): string[] => inside(parent).map(({ text }) => plain(text));
  return { editor, commands, inside, texts };
};
const part = (id: string, y: number, text: string, parent = thingId('button')): Shape =>
  made(thingId(id), [60, 20], {
    parent,
    box: { x: 0, y, width: 60, height: 20 },
    text: richOf(text),
  });
/** A button with an icon and a label, a gray variant of it that has a lock and no icon, and a copy. */
function buttons() {
  const all = open(
    drawing([
      made(thingId('button'), [100, 60], { parent: thingId('layer'), container: true }),
      part('icon', 0, '*'),
      part('label', 20, 'Buy'),
    ]),
  );
  const { editor, commands, inside } = all;
  editor.select(thingIds('button'));
  commands.makeComponent();
  commands.addVariant('Off', 'Default');
  const [off = ''] = editor.selection();
  const [icon, label] = inside(off);
  editor.edit((page) => {
    const gray = withLook(page, [off, label?.id ?? ''], { fill: '#cccccc' });
    return inserted(removed(gray, thingIds(icon?.id ?? '')), [part('lock', 40, 'x', thingId(off))]);
  });
  editor.select(thingIds('button'));
  commands.duplicate();
  const [copy = ''] = editor.selection();
  return { ...all, off, copy };
}

test('a variant is a component of its own beside the first, and a list has the two as one', () => {
  const { editor, commands, off } = buttons();
  const [first, second] = ['button', off].map((id) => get(editor.page(), id));
  expect(second?.component).toMatchObject({ kind: 'Off', set: first?.component?.set });
  expect(first?.component).toMatchObject({ name: '*', kind: 'Default' });
  expect(second?.box.y).toBeGreaterThanOrEqual(100);
  expect(second?.copyOf).toBeUndefined();
  expect(componentsOf(editor.diagram()).map(({ id }) => id)).toEqual(['button']);
  editor.select(thingIds(off));
  commands.describeComponent({ name: 'Button' });
  commands.nameVariant('Disabled');
  expect(get(editor.page(), 'button').component).toMatchObject({ name: 'Button', kind: 'Default' });
  expect(commands.variants()?.all.map(({ kind }) => kind)).toEqual(['Default', 'Disabled']);
});
test('a copy keeps what was changed in it, and gets the rest of the other variant', () => {
  const { editor, commands, inside, texts, off, copy } = buttons();
  const label = inside(copy)[1]?.id ?? '';
  editor.edit((page) => withText(page, label, richOf('Sell')));
  editor.select(thingIds(copy));
  commands.switchVariant(off);
  expect(texts(copy)).toEqual(['Sell', 'x']);
  expect(get(editor.page(), copy)).toMatchObject({ copyOf: off, look: { fill: '#cccccc' } });
  expect(get(editor.page(), label).look.fill).toBe('#cccccc');
  commands.switchVariant('button');
  expect(texts(copy)).toEqual(['*', 'Sell']);
  expect(get(editor.page(), copy).look.fill).toBe('#ffffff');
  editor.edit((page) => withLook(page, ['label'], { fill: '#ff0000' }));
  expect(get(editor.page(), label).look.fill).toBe('#ff0000');
  editor.undo();
  editor.undo();
  expect(texts(copy)).toEqual(['Sell', 'x']);
});
test('the button in one copy of a card is another variant, and the reset brings back that of the card', () => {
  const { editor, commands, inside, texts, off, copy } = buttons();
  const card = made(thingId('card'), [200, 200], {
    parent: thingId('layer'),
    container: true,
  });
  editor.edit((page) =>
    patched(inserted(page, [card]), [copy], (thing) => ({
      ...thing,
      parent: thingId('card'),
    })),
  );
  editor.select(thingIds('card'));
  commands.makeComponent();
  commands.duplicate();
  const [second = ''] = editor.selection();
  const button = inside(second)[0]?.id ?? '';
  editor.select([thingId(inside(button)[0]?.id ?? '')]);
  expect(commands.variants()?.now).toBe('button');
  commands.switchVariant(off);
  expect(texts(button)).toEqual(['Buy', 'x']);
  expect(texts(copy)).toEqual(['*', 'Buy']);
  editor.edit((page) => withLook(page, ['lock'], { fill: '#ff0000' }));
  expect(inside(button)[1]?.look.fill).toBe('#ff0000');
  editor.select(thingIds(second));
  commands.resetCopy();
  expect(inside(second)).toHaveLength(1);
  expect(texts(inside(second)[0]?.id ?? '')).toEqual(['*', 'Buy']);
  // A change in the card itself goes to its copies
  editor.select(thingIds(copy));
  commands.switchVariant(off);
  expect(texts(inside(second)[0]?.id ?? '')).toEqual(['Buy', 'x']);
});
test('files, and other drawings that both are pasted into, keep what belongs together', async () => {
  const { editor, commands, off, copy } = buttons();
  const check = async (format: 'json' | 'drawio'): Promise<void> => {
    const again = open(await readDiagram(writeDiagram(editor.diagram(), format)));
    again.editor.select(thingIds(copy));
    again.commands.switchVariant(off);
    expect(again.texts(copy)).toEqual(['Buy', 'x']);
  };
  await Promise.all([check('json'), check('drawio')]);
  editor.select(thingIds('button', off, copy));
  const text = commands.copied() ?? '';
  const other = open(drawing([]));
  await other.commands.paste(text);
  const things = other.inside('layer');
  expect(things).toHaveLength(3);
  const last = things.find(({ copyOf }) => copyOf !== undefined)?.id ?? '';
  other.editor.select(thingIds(last));
  const { all = [], now } = other.commands.variants() ?? {};
  expect(all).toHaveLength(2);
  other.commands.switchVariant(all.find(({ id }) => id !== now)?.id ?? '');
  expect(other.texts(last)).toEqual(['Buy', 'x']);
});
test('what a press and the pointer do goes into files, and along with copies of the variants', async () => {
  const { editor, commands, off } = buttons();
  editor.select(thingIds('button'));
  commands.turnTo('hover', off);
  editor.select(thingIds(off));
  commands.turnTo('press', 'button');
  expect(commands.variants()?.turns).toEqual({ press: 'button', hover: undefined });
  const back = await Promise.all(
    (['json', 'drawio'] as const).map((form) => readDiagram(writeDiagram(editor.diagram(), form))),
  );
  back.forEach(({ pages }) => {
    const things = new Map(pages[0]?.things.map((thing) => [thing.id, thing]));
    expect(things.get(thingId('button'))).toMatchObject({ component: { hover: off } });
    expect(things.get(thingId(off))).toMatchObject({ component: { press: 'button' } });
  });
  editor.select(thingIds('button', off));
  const other = open(drawing([]));
  await other.commands.paste(commands.copied() ?? '');
  const [first, second] = other.inside('layer');
  expect(first?.component?.hover).toBe(second?.id);
  expect(second?.component?.press).toBe(first?.id);
  editor.select(thingIds('button'));
  commands.turnTo('hover', undefined);
  expect(commands.variants()?.turns.hover).toBeUndefined();
});

test('a variant stands in the screen of the first one, and on the right of it where there is no room', () => {
  const small = { width: 60, height: 40 };
  const { editor, commands } = open(
    drawing([
      made(thingId('screen'), [200, 200], {
        parent: thingId('layer'),
        container: true,
        clips: true,
        box: { x: 100, y: 0, width: 200, height: 200 },
      }),
      made(thingId('one'), [60, 40], {
        parent: thingId('screen'),
        box: { x: 20, y: 60, ...small },
      }),
    ]),
  );
  editor.select(thingIds('one'));
  commands.makeComponent();
  commands.addVariant('Off', 'Default');
  const [off = ''] = editor.selection();
  expect(get(editor.page(), off)).toMatchObject({
    parent: thingId('screen'),
    box: { x: 20, y: 140, ...small },
  });
  commands.addVariant('Third', 'Default');
  const [third = ''] = editor.selection();
  expect(get(editor.page(), third)).toMatchObject({ parent: thingId('layer') });
  expect(get(editor.page(), third).box.x).toBeGreaterThanOrEqual(300);
});
