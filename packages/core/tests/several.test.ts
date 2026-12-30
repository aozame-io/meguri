/** Several things at once: chosen by what they share, written on together, named in a row, and set apart by a gap. */
import { describe, expect, test } from 'bun:test';

import { array, assert, integer, property, tuple } from 'fast-check';

import type { Box } from '../src/canvas/geometry';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { nameFrom, type Alike } from '../src/editor/several';
import { readDrawio } from '../src/file/read';
import { plain } from '../src/model';
import { SLIDE_SIZES } from '../src/slide';
import { thingId, thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

const box = (id: string, place: readonly number[], style = '', text = id, parent = '1'): string => {
  const [x = 0, y = 0, width = 40, height = 20] = place;
  const at = `x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}"`;
  return vertex(id, text, style, at).replace('parent="1"', `parent="${parent}"`);
};
async function started(inside: string, slide = false) {
  const diagram = await readDrawio(fileOf(cells(inside)));
  const pages = diagram.pages.map((page) =>
    slide ? Object.assign(page, { slide: SLIDE_SIZES.wide }) : page,
  );
  const editor = createEditor(
    { ...diagram, pages },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const boxOf = (id: string): Box | undefined => editor.scene().placed.get(thingId(id))?.box;
  const thing = (id: string) => {
    const found = editor.page().things.find((one) => one.id === id);
    if (found === undefined) throw new Error(`no ${id}`);
    return found;
  };
  return { editor, commands, boxOf, thing };
}

describe('choosing what is alike', () => {
  const RED = 'fillColor=#ff0000;';
  const THICK = 'strokeWidth=4;strokeColor=#00ff00;';
  const LINE = (id: string, style: string): string =>
    `<mxCell id="${id}" style="${style}" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>`;
  const ALL = [
    box('a', [0, 0], `${RED}${THICK}`),
    box('b', [100, 0], `${RED}fontStyle=1;`),
    box('c', [200, 0], `ellipse;${THICK}${RED}`),
    box('d', [300, 0], `${THICK}${RED}`, 'another text'),
    box('locked', [400, 0], `${RED}${THICK}locked=1;`),
    box('group', [0, 200, 200, 100], 'group'),
    box('inside', [10, 10], `${THICK}${RED}`, '', 'group'),
    LINE('l', THICK),
    LINE('m', `${THICK}endArrow=none;`),
  ].join('');

  test.each<[Alike, string[]]>([
    // What it says and where it lies is no part of the look
    ['look', ['a', 'c', 'd', 'inside']],
    ['fill', ['a', 'b', 'c', 'd', 'inside']],
    ['stroke', ['a', 'c', 'd', 'inside']],
    ['letters', ['a', 'c', 'd', 'inside']],
    ['form', ['a', 'b', 'd', 'inside']],
  ])('by its %s', async (by, wanted) => {
    const { editor, commands } = await started(ALL);
    editor.select(thingIds('a'));
    commands.selectAlike(by);
    const found = editor.selection().filter((id) => id !== 'group');
    expect<readonly string[]>(found.toSorted()).toEqual(wanted.toSorted());
  });
  test('lines are only like lines', async () => {
    const { editor, commands } = await started(ALL);
    editor.select(thingIds('l'));
    commands.selectAlike('stroke');
    expect(editor.selection()).toEqual(thingIds('l', 'm'));
    editor.select(thingIds('l'));
    commands.selectAlike('form');
    expect(editor.selection()).toEqual(thingIds('l'));
  });
  test('what is like any of several, and nothing while nothing is chosen', async () => {
    const { editor, commands } = await started(ALL);
    editor.select(thingIds('b', 'c'));
    commands.selectAlike('form');
    expect(editor.selection().toSorted()).toEqual(thingIds('a', 'b', 'c', 'd', 'inside'));
    editor.select([]);
    commands.selectAlike('look');
    expect(editor.selection()).toEqual([]);
  });
});

describe('writing on all', () => {
  test('says the text they share, and changes all in one step', async () => {
    const group = box('g', [0, 100, 90, 90], 'group', '');
    const { editor, commands, thing } = await started(
      box('a', [0, 0], '', 'One') +
        box('b', [90, 0], '', 'Two') +
        group +
        box('c', [0, 0], '', 'Three', 'g'),
    );
    editor.select(thingIds('a', 'b', 'g'));
    expect(commands.textOfAll()).toBeUndefined();
    commands.writeAll('B');
    commands.writeAll('Both');
    expect(['a', 'b', 'g', 'c'].map((id) => plain(thing(id).text))).toEqual([
      'Both',
      'Both',
      '',
      'Three',
    ]);
    expect(commands.textOfAll()).toBe('Both');
    editor.undo();
    expect(plain(thing('b').text)).toBe('Two');
  });
});

describe('naming', () => {
  test.each([
    ['Card #', 'Card 7'],
    ['### of *', '007 of old'],
    ['* copy', 'old copy'],
    ['  plain ', 'plain'],
    ['', ''],
  ])('“%s”', (pattern, name) => {
    expect(nameFrom(pattern, 'old', 7)).toBe(name);
  });
  test('counts in the order of the page, and takes the name or the text of now', async () => {
    const { editor, commands, thing } = await started(
      box('a', [0, 0], '', 'First line') +
        box('b', [90, 0], 'meguriTitle=B;', '') +
        box('c', [180, 0]),
    );
    editor.select(thingIds('b', 'a'));
    commands.nameAll('# *');
    const before = thing('b').name;
    expect(thing('a').name).toBe('1 First line');
    expect(before).toMatch(/^2/u);
    expect(thing('c').name).toBeUndefined();
    // Nothing to name them with leaves them alone
    commands.nameAll('   ');
    expect(thing('b').name).toBe(before);
    editor.undo();
    expect(thing('a').name).toBeUndefined();
  });
  test('a component gets the name that its list shows', async () => {
    const { editor, commands, thing } = await started(box('a', [0, 0]) + box('b', [90, 0]));
    editor.select(thingIds('a'));
    commands.makeComponent();
    const [id = ''] = editor.selection();
    editor.select(thingIds(id, 'b'));
    commands.nameAll('Button #');
    expect(thing(id)).toMatchObject({ component: { name: 'Button 1' } });
    expect(thing('b').name).toBe('Button 2');
  });
});

describe('gaps', () => {
  const ROW = box('b', [100, 5]) + box('a', [0, 0]) + box('c', [160, 9, 10, 20]);
  test('are told in the order of the places, only along the axis they stand along', async () => {
    const { editor, commands } = await started(ROW);
    editor.select(thingIds('a', 'b', 'c'));
    expect(commands.gaps('x')).toEqual([60, 20]);
    expect(commands.gaps('y')).toBeUndefined();
    editor.select(thingIds('a'));
    expect(commands.gaps('x')).toBeUndefined();
  });
  test('one gap for all keeps the first where it is, and the other axis', async () => {
    const { editor, commands, boxOf } = await started(ROW);
    editor.select(thingIds('a', 'b', 'c'));
    commands.space('x', 1);
    commands.space('x', 12);
    expect(['a', 'b', 'c'].map((id) => [boxOf(id)?.x, boxOf(id)?.y])).toEqual([
      [0, 0],
      [52, 5],
      [104, 9],
    ]);
    expect(commands.gaps('x')).toEqual([12, 12]);
    editor.undo();
    expect(commands.gaps('x')).toEqual([60, 20]);
  });
  test('any shapes come out with the gap that was asked for', async () => {
    const places = array(tuple(integer({ min: -500, max: 500 }), integer({ min: 1, max: 200 })), {
      minLength: 2,
      maxLength: 6,
    });
    await assert(
      property(places, integer({ min: 0, max: 90 }), async (all, gap) => {
        const { editor, commands } = await started(
          all.map(([y, height], i) => box(`s${String(i)}`, [0, y, 30, height])).join(''),
        );
        editor.select(all.map((_, i) => thingId(`s${String(i)}`)));
        commands.space('y', gap);
        expect(commands.gaps('y')).toEqual(all.slice(1).map(() => gap));
      }),
      { numRuns: 40 },
    );
  });
});

describe('lining one up with what it lies in', () => {
  const HOME = 'container=1;collapsible=0;';
  test('goes to the edges and the middle of its frame', async () => {
    const { editor, commands, boxOf } = await started(
      box('f', [100, 50, 200, 100], HOME) + box('a', [7, 9], '', 'a', 'f'),
    );
    editor.select(thingIds('a'));
    expect(commands.hasFrame()).toBe(true);
    commands.align('right');
    commands.align('middle');
    expect(boxOf('a')).toMatchObject({ x: 260, y: 90 });
    commands.align('left');
    commands.align('bottom');
    expect(boxOf('a')).toMatchObject({ x: 100, y: 130 });
  });
  test('on a slide it goes by the slide', async () => {
    const { editor, commands, boxOf } = await started(box('a', [7, 9]), true);
    editor.select(thingIds('a'));
    commands.align('center');
    expect(boxOf('a')?.x).toBe(SLIDE_SIZES.wide.width / 2 - 20);
  });
  test.each([
    ['on a page without an end', box('a', [0, 0])],
    ['in a group', box('g', [0, 0, 90, 90], 'group') + box('a', [5, 5], '', 'a', 'g')],
    [
      'in a turned frame',
      box('g', [0, 0, 90, 90], `${HOME}rotation=30;`) + box('a', [5, 5], '', 'a', 'g'),
    ],
  ])('there is nothing to go by %s', async (_, inside) => {
    const { editor, commands, boxOf } = await started(inside);
    editor.select(thingIds('a'));
    const before = boxOf('a');
    expect(commands.hasFrame()).toBe(false);
    commands.align('right');
    expect(boxOf('a')).toEqual(before);
  });
  test('two in a frame go by each other, as they did', async () => {
    const { editor, commands, boxOf } = await started(
      box('f', [0, 0, 300, 100], HOME) +
        box('a', [10, 9], '', 'a', 'f') +
        box('b', [90, 40], '', 'b', 'f'),
    );
    editor.select(thingIds('a', 'b'));
    expect(commands.hasFrame()).toBe(false);
    commands.align('right');
    expect([boxOf('a')?.x, boxOf('b')?.x]).toEqual([90, 90]);
  });
});
