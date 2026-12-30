/** Variants that differ in more than one way, such as the state and the size of a button. */
import { expect, test } from 'bun:test';

import type { Component } from '../src/component';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram } from '../src/model';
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
const component = (kind: string, size?: string, change: Partial<Component> = {}): Component => ({
  name: 'Button',
  set: thingId('button'),
  kind,
  ...(size === undefined ? {} : { kindName: 'State', also: [{ name: 'Size', value: size }] }),
  ...change,
});
const variant = (id: string, own: Component) =>
  made(thingId(id), [80, 40], { parent: thingId('layer'), component: own });
/** Two states in two sizes, though there is no small one that is off. */
const buttons = () =>
  open(
    drawing([
      variant('large', component('On', 'Large')),
      variant('small', component('On', 'Small')),
      variant('off', component('Off', 'Large')),
      made(thingId('copy'), [80, 40], {
        parent: thingId('layer'),
        copyOf: thingId('large'),
      }),
    ]),
  );

test('a copy goes to the variant with the chosen value that is otherwise like it', () => {
  const { editor, commands } = buttons();
  const copyOf = () => get(editor.page(), 'copy').copyOf;
  editor.select(thingIds('copy'));
  expect(commands.variants()?.traits).toEqual([
    { at: 0, name: 'State', now: 'On', values: ['On', 'Off'] },
    { at: 1, name: 'Size', now: 'Large', values: ['Large', 'Small'] },
  ]);
  commands.switchTrait(1, 'Small');
  expect(copyOf()).toBe(thingId('small'));
  // Off and small does not exist: the state that was asked for counts
  commands.switchTrait(0, 'Off');
  expect(copyOf()).toBe(thingId('off'));
  commands.switchTrait(0, 'On');
  expect(copyOf()).toBe(thingId('large'));
  commands.switchTrait(0, 'Unknown');
  expect(copyOf()).toBe(thingId('large'));
});

test('a second way to differ goes to all variants, and can be named, filled in and taken away', () => {
  const { editor, commands } = open(
    drawing([variant('one', component('On')), variant('two', component('Off'))]),
  );
  const of = (id: string) => get(editor.page(), id).component;
  editor.select(thingIds('two'));
  commands.removeTrait(0);
  expect(of('two')?.kind).toBe('Off');
  commands.addTrait('Size', 'Default');
  commands.nameTrait(0, 'State');
  commands.nameVariant('Small', 1);
  expect(of('one')).toMatchObject({ kind: 'On', also: [{ name: 'Size', value: 'Default' }] });
  expect(of('two')).toMatchObject(component('Off', 'Small'));
  expect(commands.variants()?.all.map(({ kind }) => kind)).toEqual(['On / Default', 'Off / Small']);
  commands.addVariant('New', 'Default');
  const [added = ''] = editor.selection();
  expect(of(added)).toMatchObject(component('New', 'Small'));
  expect(commands.variants()?.hasTwin).toBe(false);
  commands.nameVariant('Off');
  expect(commands.variants()?.hasTwin).toBe(true);
  commands.removeTrait(0);
  expect(of('one')).toMatchObject({ kind: 'Default', kindName: 'Size' });
  expect(of('one')?.also).toBeUndefined();
  editor.undo();
  expect(of('one')).toMatchObject(component('On', 'Default'));
});

test('both kinds of files keep them, whatever signs they have', async () => {
  const own = component('a=1; b&c', '大 + 50%', { kindName: 'State;=' });
  const diagram = drawing([variant('one', own), variant('two', component('x', ''))]);
  const back = await Promise.all(
    (['json', 'drawio'] as const).map((form) => readDiagram(writeDiagram(diagram, form))),
  );
  back.forEach(({ pages }) => {
    const [page] = pages;
    if (page === undefined) throw new Error('no page');
    expect(get(page, 'one').component).toMatchObject(own);
    expect(get(page, 'two').component?.also).toEqual([{ name: 'Size', value: '' }]);
  });
});
