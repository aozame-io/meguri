/** Links that do something on the page instead of leading away from it. */
import { expect, test } from 'bun:test';

import { PageId, sure } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { actionsOf, toToggle } from '../src/file/actions';
import { readDiagram, writeDiagram } from '../src/file/open';
import { thingIds } from './ids';
import { cells, fileOf } from './samples';

const quoted = (text: string): string => text.replaceAll('"', '&quot;');
const cell = (id: string, more: string, isHidden = false): string =>
  `<object id="${id}" label="${id}" ${more}><mxCell style="html=1;" vertex="1" parent="1"${isHidden ? ' visible="0"' : ''}><mxGeometry width="80" height="40" as="geometry"/></mxCell></object>`;
const doing = (...actions: readonly unknown[]): string =>
  `data:action/json,${JSON.stringify({ actions })}`;

/** `press` has the link; `a` is hidden, `a` and `b` have the tag. */
async function open(link: string, fixed: boolean) {
  const things =
    cell('press', `link="${quoted(link)}"`) +
    cell('a', 'tags="part"', true) +
    cell('b', 'tags="part"');
  const diagram = await readDiagram(fileOf(cells(things), cells(cell('z', ''))));
  const visited: string[] = [];
  const changes: unknown[] = [];
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: (next) => {
      changes.push(next);
    },
    onDraw: () => undefined,
  });
  editor.set({ fixed });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: (address) => {
      visited.push(address);
    },
  });
  const seen = (): string[] =>
    editor.scene().order.flatMap(({ id, kind }) => (kind === 'layer' ? [] : [id]));
  return { editor, commands, visited, changes, seen };
}

test('who only looks shows and hides things, and the drawing stays as it is', async () => {
  const { editor, commands, changes, seen } = await open(toToggle('part'), true);
  const before = editor.diagram();
  expect(seen()).toEqual(['press', 'b']);
  expect(commands.hasLink('press')).toBe(true);
  editor.select(thingIds('b'));
  expect(commands.follow('press')).toBe(true);
  expect(seen()).toEqual(['press', 'a']);
  expect(editor.selection()).toEqual([]);
  commands.follow('press');
  expect(seen()).toEqual(['press', 'b']);
  commands.follow('press');
  expect(editor.diagram()).toBe(before);
  expect(changes).toEqual([]);
  // Another page and back: it begins anew
  editor.showPage('p1');
  editor.showPage('p0');
  expect(seen()).toEqual(['press', 'b']);
});

test('what comes up out of sight brings the whole page into sight', async () => {
  const { editor, commands } = await open(toToggle('part'), true);
  editor.set({ view: { x: 0, y: 0, scale: 1 } });
  commands.follow('press');
  expect(editor.state().view).toEqual({ x: 0, y: 0, scale: 1 });
  commands.follow('press');
  editor.set({ view: { x: 900, y: 0, scale: 1 } });
  commands.follow('press');
  expect(editor.state().view.x).toBeLessThan(0);
});

test('in the editor it is an edit, with a step back', async () => {
  const { editor, commands, seen } = await open(toToggle('part'), false);
  commands.follow('press');
  expect(seen()).toEqual(['press', 'a']);
  editor.undo();
  expect(seen()).toEqual(['press', 'b']);
});

test('the actions come one after the other, and what is not known is passed over', async () => {
  const link = doing(
    { show: { cells: ['*'], excludeCells: ['b'] } },
    { highlight: { cells: ['a'] } },
    { hide: { cells: ['b'] } },
    { select: { tags: ['part'] } },
    { open: 'https://example.com/' },
  );
  const { editor, commands, visited, seen } = await open(link, true);
  commands.follow('press');
  expect(seen()).toEqual(['press', 'a']);
  expect(editor.selection()).toEqual(thingIds('a'));
  expect(visited).toEqual(['https://example.com/']);
  expect(writeDiagram(editor.diagram(), 'drawio')).toContain(quoted('{"highlight":'));
});

test('an action opens no more than a link may, and leads to other pages', async () => {
  const bad = await open(doing({ open: 'file:///etc/hosts' }), true);
  expect(bad.commands.hasLink('press')).toBe(false);
  expect(bad.commands.follow('press')).toBe(false);
  const twice = await open(doing({ open: toToggle('part') }), true);
  expect(twice.commands.follow('press')).toBe(false);
  const page = await open(doing({ open: 'data:page/id,p1' }), true);
  page.commands.follow('press');
  expect(page.editor.page().id).toBe(sure(PageId, 'p1'));
});

test('what is no list of actions is no such link', () => {
  ['', '{', '[]', 'null', '{"actions":{}}', '{"actions":[1,{"wait":3}]}'].forEach((text) => {
    expect(actionsOf(`data:action/json,${text}`)).toBeUndefined();
  });
  expect(actionsOf('https://example.com')).toBeUndefined();
});
