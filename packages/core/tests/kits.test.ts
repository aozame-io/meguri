/** Kits: components and styles of another drawing, taken into this one and renewed. */
import { describe, expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { componentsOf } from '../src/editor/components';
import { createEditor } from '../src/editor/editor';
import { withLook, withText } from '../src/editor/edits';
import { isBareKit, kitFrom, kitOnce } from '../src/editor/kits';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Kit } from '../src/kit';
import { newDiagram, plain, richOf, type Diagram, type Shape, type Thing } from '../src/model';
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
  return { editor, commands };
};
/** A drawing with a red button that goes by a style, a card that holds a copy of it, and a shape that is no component. */
function source(): Diagram {
  const { editor, commands } = open(
    drawing([
      made(thingId('button'), [80, 40], {
        parent: thingId('layer'),
        text: richOf('Buy'),
      }),
      made(thingId('card'), [200, 120], { parent: thingId('layer'), container: true }),
      made(thingId('inner'), [80, 40], {
        parent: thingId('card'),
        copyOf: thingId('button'),
        text: richOf('Buy'),
      }),
      made(thingId('other'), [80, 40], { parent: thingId('layer') }),
    ]),
  );
  ['button', 'card'].forEach((id) => {
    editor.select(thingIds(id));
    commands.makeComponent();
  });
  editor.edit((page) => withLook(page, ['button'], { fill: '#ff0000' }));
  editor.select(thingIds('button'));
  commands.makeStyle('fill', 'Main');
  return editor.diagram();
}
const kitNow = (diagram: Diagram): Kit => kitFrom({ id: 'shop', name: 'Shop', diagram });
/** The same drawing with a blue style and another text on the button. */
function newer(before: Diagram): Diagram {
  const { editor, commands } = open(before);
  commands.changeColorStyle(commands.styles().colors[0]?.id ?? '', { color: '#0000ff' });
  editor.edit((page) => withText(page, 'button', richOf('Add')));
  return editor.diagram();
}
const thingsOf = (kit: Kit, name: string): readonly Thing[] =>
  componentsOf({ pages: [kit.page], kept: undefined }).find(({ id }) => id === `shop/${name}`)
    ?.things ?? [];
const shapesOf = (diagram: Diagram): Shape[] =>
  (diagram.pages[0]?.things ?? []).flatMap((thing) => (thing.kind === 'shape' ? [thing] : []));
const textsOf = (diagram: Diagram): string[] => shapesOf(diagram).map(({ text }) => plain(text));

describe('taking a kit', () => {
  test('it has the components with what lies in them, and nothing else', () => {
    const kit = kitNow(source());
    expect(kit.page.things.map(({ id }) => id)).toEqual(
      thingIds('shop/', 'shop/button', 'shop/card', 'shop/inner'),
    );
    expect(get(kit.page, 'shop/inner')).toMatchObject({
      parent: 'shop/card',
      copyOf: 'shop/button',
      look: { fill: '#ff0000' },
    });
    expect(kit.styles.colors[0]).toMatchObject({ name: 'Main', color: '#ff0000' });
    expect(get(kit.page, 'shop/button').styled?.fill).toBe(kit.styles.colors[0]?.id);
    expect(isBareKit(kit)).toBe(false);
    expect(isBareKit(kitNow(newDiagram()))).toBe(true);
  });
  test('an offered one comes along with the first of its components, in one step', () => {
    const { editor, commands } = open(newDiagram());
    const kit = kitNow(source());
    commands.offerKits([kit]);
    expect(commands.kits()).toEqual([{ kit, isTaken: false, newer: undefined }]);
    commands.stamp(thingsOf(kit, 'card'));
    expect(commands.kits()).toEqual([{ kit, isTaken: true, newer: undefined }]);
    expect(shapesOf(editor.diagram())).toMatchObject([
      { copyOf: 'shop/card', component: undefined },
      { copyOf: 'shop/inner', component: undefined },
    ]);
    expect(commands.component()).toMatchObject({ kind: 'copy', kit: 'Shop' });
    // Its own list stays empty, and there is no page to show the component on
    expect(componentsOf(editor.diagram())).toEqual([]);
    commands.showComponent();
    expect(editor.selection()).toEqual([thingId(shapesOf(editor.diagram())[0]?.id ?? '')]);
    editor.undo();
    expect(editor.diagram().kits).toBeUndefined();
    expect(shapesOf(editor.diagram())).toEqual([]);
  });
  test('what a drawing has from kits itself does not come along', () => {
    const { editor, commands } = open(newDiagram());
    commands.takeKit(kitNow(source()));
    commands.stamp(thingsOf(kitNow(source()), 'button'));
    const [copy] = shapesOf(editor.diagram());
    editor.edit((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.id === copy?.id
          ? { ...copy, component: { name: 'Mine' }, link: `data:page/id,${page.id}` }
          : thing,
      ),
    }));
    const kit = kitFrom({ id: 'second', name: 'Second', diagram: editor.diagram() });
    expect(shapesOf({ pages: [kit.page], kept: undefined })).toMatchObject([
      {
        component: { name: 'Mine' },
        copyOf: undefined,
        link: undefined,
        look: { fill: '#ff0000' },
      },
    ]);
    expect(kit.styles.colors).toEqual([]);
  });
});

describe('a newer one', () => {
  test('copies and styled things follow it, and keep what is their own', () => {
    const before = source();
    const { editor, commands } = open(
      drawing([made(thingId('a'), [80, 40], { parent: thingId('layer') })]),
    );
    const kit = kitNow(before);
    commands.takeKit(kit);
    editor.select(thingIds('a'));
    commands.applyStyle('fill', kit.styles.colors[0]?.id);
    commands.stamp(thingsOf(kit, 'button'));
    commands.stamp(thingsOf(kit, 'card'));
    commands.stamp(thingsOf(kit, 'button'));
    const own = editor.selection()[0] ?? '';
    editor.edit((page) => withText(page, own, richOf('Mine')));
    expect(shapesOf(editor.diagram()).map(({ look }) => look.fill)).toEqual([
      '#ff0000',
      '#ff0000',
      '#ffffff',
      '#ff0000',
      '#ff0000',
    ]);
    const next = kitOnce({ id: 'shop', name: 'Shop', diagram: newer(before) });
    commands.offerKits([next]);
    expect(commands.kits()).toMatchObject([{ kit, isTaken: true, newer: next }]);
    commands.takeKit(next);
    expect(commands.kits()[0]?.newer).toBeUndefined();
    expect(shapesOf(editor.diagram()).map(({ look }) => look.fill)).toEqual([
      '#0000ff',
      '#0000ff',
      '#ffffff',
      '#0000ff',
      '#0000ff',
    ]);
    expect(textsOf(editor.diagram())).toEqual(['', 'Add', '', 'Add', 'Mine']);
    editor.undo();
    expect(textsOf(editor.diagram())).toEqual(['', 'Buy', '', 'Buy', 'Mine']);
  });
  test('without the kit its copies are normal shapes, and look as before', () => {
    const { editor, commands } = open(newDiagram());
    const kit = kitNow(source());
    commands.takeKit(kit);
    commands.stamp(thingsOf(kit, 'card'));
    commands.removeKit('shop');
    expect(editor.diagram().kits).toBeUndefined();
    expect(shapesOf(editor.diagram())).toMatchObject([
      { copyOf: undefined },
      { copyOf: undefined, styled: undefined, look: { fill: '#ff0000' } },
    ]);
  });
});

describe('in a file', () => {
  const withCopy = (): Diagram => {
    const { editor, commands } = open(newDiagram());
    const kit = kitNow(source());
    commands.takeKit(kit);
    commands.stamp(thingsOf(kit, 'card'));
    return editor.diagram();
  };
  test.each(['json', 'drawio'] as const)('%s keeps it, and it is no other one', async (format) => {
    const diagram = withCopy();
    const text = writeDiagram(diagram, format);
    const back = await readDiagram(text);
    expect(writeDiagram(back, format)).toBe(text);
    expect(back.kits?.[0]?.page.things.map(({ id }) => id)).toEqual(
      diagram.kits?.[0]?.page.things.map(({ id }) => id),
    );
    const { editor, commands } = open(back);
    commands.offerKits([kitNow(await readDiagram(writeDiagram(source(), 'drawio')))]);
    expect(commands.kits()).toMatchObject([{ isTaken: true }]);
    expect(commands.kits()[0]?.newer === undefined).toBe(false);
    commands.takeKit(kitNow(newer(source())));
    expect(textsOf(editor.diagram())).toEqual(['', 'Add']);
    commands.removeKit('shop');
    expect(writeDiagram(editor.diagram(), format)).not.toMatch(/kits/iu);
  });
  test('its ids are those of the drawing it comes from, and a bad one is refused or left', async () => {
    const text = writeDiagram(withCopy());
    const file: unknown = JSON.parse(text);
    expect(file).toMatchObject({
      kits: [
        {
          id: 'shop',
          name: 'Shop',
          things: [
            { id: 'button', component: { name: '' } },
            { id: 'card' },
            { id: 'inner', parent: 'card', copyOf: 'button' },
          ],
        },
      ],
    });
    await expect(readDiagram(text.replace('"name": "Shop"', '"name": 1'))).rejects.toThrow(
      'kits[0].name has to be a text',
    );
    const drawio = writeDiagram(withCopy(), 'drawio').replace(
      /meguriKits="[^"]*"/u,
      'meguriKits="?"',
    );
    const { editor } = open(await readDiagram(drawio));
    expect(editor.diagram().kits).toBeUndefined();
    editor.edit((page) => ({ ...page, name: 'Else' }));
    expect(writeDiagram(editor.diagram())).toContain('meguriKits=');
  });
});
