/** Things that come up on a slide one after the other: their order, how it is changed, and how it is saved. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { comingOn, ENTRANCES, pageAfter, turnsIn, type Entrance } from '../src/entrance';
import { readDiagram, writeDiagram } from '../src/file/open';
import { endAt, type Diagram, type Page, type Shape } from '../src/model';
import { box, deck, line } from './pptxDeck';

const enters = (turn: number, as: Entrance['as'] = 'fade'): { enters: Entrance } => ({
  enters: { turn, as },
});
const pageOf = ({ pages }: Diagram): Page => {
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  return page;
};
const turnsOf = (page: Page): Record<string, number> =>
  Object.fromEntries([...comingOn(page)].map(([id, { turn }]) => [id, turn]));
const seenOn = (page: Page): string[] =>
  page.things.flatMap(({ id, kind, hidden }) => (kind === 'layer' || hidden ? [] : [id]));

describe('the order', () => {
  test('is counted from 1, whatever the numbers are', () => {
    const page = pageOf(
      deck((layer) => [
        box('a', layer, enters(7)),
        box('b', layer),
        box('c', layer, enters(3)),
        box('d', layer, enters(7)),
      ]),
    );
    expect(turnsOf(page)).toEqual({ a: 2, c: 1, d: 2 });
    expect(turnsIn(comingOn(page))).toBe(2);
    expect([0, 1, 2, 9].map((turns) => seenOn(pageAfter(page, turns)))).toEqual([
      ['b'],
      ['b', 'c'],
      ['a', 'b', 'c', 'd'],
      ['a', 'b', 'c', 'd'],
    ]);
  });
  test('what lies in something comes with it, or later', () => {
    const page = pageOf(
      deck((layer) => [
        box('home', layer, { container: true, ...enters(2, 'rise') }),
        box('plain', 'home'),
        box('early', 'home', enters(1)),
        box('late', 'home', enters(3)),
      ]),
    );
    expect(turnsOf(page)).toEqual({ home: 1, plain: 1, early: 1, late: 2 });
    expect(comingOn(page).get('plain')?.as).toBe('rise');
  });
  test('a line comes with the last thing it is tied to', () => {
    const page = pageOf(
      deck((layer) => [
        box('a', layer, enters(1)),
        box('b', layer, enters(2)),
        box('c', layer),
        line('ab', layer, { from: endAt('a'), to: endAt('b') }),
        line('ca', layer, { from: endAt('c'), to: endAt('a'), ...enters(3) }),
        line('cc', layer, { from: endAt('c'), to: endAt('c') }),
      ]),
    );
    expect(turnsOf(page)).toEqual({ a: 1, b: 2, ab: 2, ca: 3 });
  });
  test('two lines that are tied to each other are no endless way', () => {
    const page = pageOf(
      deck((layer) => [
        line('l', layer, { from: endAt('m'), ...enters(1) }),
        line('m', layer, { from: endAt('l') }),
      ]),
    );
    expect(turnsOf(page)).toEqual({ l: 1 });
  });
  test('a page that is no slide has all of it from the beginning', () => {
    const page = pageOf(deck((layer) => [box('a', layer, enters(1))], { slide: undefined }));
    expect(comingOn(page).size).toBe(0);
    expect(pageAfter(page, 0)).toBe(page);
  });
  test('what was hidden stays so', () => {
    const page = pageOf(deck((layer) => [box('a', layer, { hidden: true, ...enters(1) })]));
    expect(seenOn(pageAfter(page, 1))).toEqual([]);
  });
});

describe('files', () => {
  const diagram = deck((layer) => [
    box('a', layer, enters(1, 'once')),
    box('b', layer, enters(2, 'rise')),
    line('l', layer, enters(3)),
    box('c', layer),
  ]);
  test.each(['json', 'drawio'] as const)('%s keeps it', async (format) => {
    const again = await readDiagram(writeDiagram(diagram, format));
    expect(comingOn(pageOf(again))).toEqual(comingOn(pageOf(diagram)));
    expect(writeDiagram(again, format)).toBe(writeDiagram(diagram, format));
  });
  test.each(['fade', 'fade 0x2', 'spin 2', 'fade -1', '2 fade', ''])(
    'a .drawio file with %p has nothing that comes up',
    async (word) => {
      const file = writeDiagram(diagram, 'drawio').replaceAll(
        /meguriEnters=[^;"]*/gu,
        `meguriEnters=${word}`,
      );
      expect(comingOn(pageOf(await readDiagram(file))).size).toBe(0);
    },
  );
  test('a number that is none is made one, and an unknown way is an error', async () => {
    const written = writeDiagram(diagram, 'json');
    const odd = await readDiagram(written.replace('"turn":1', '"turn":-4.2'));
    const [a] = pageOf(odd).things.flatMap((thing) => thing.enters ?? []);
    expect(a?.turn).toBe(1);
    await expect(readDiagram(written.replace('"as":"rise"', '"as":"spin"'))).rejects.toThrow(
      'enters',
    );
  });
});

describe('commands', () => {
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
    const turns = (): string[] =>
      commands.turns().map((things) => things.map(({ id }) => id).join('+'));
    return { editor, commands, turns };
  };
  const four = deck((layer) => ['a', 'b', 'c', 'd'].map((id) => box(id, layer)));

  test('put the chosen things last, and one step goes back', () => {
    const { editor, commands, turns } = open(four);
    expect(commands.entering()).toBeUndefined();
    editor.select(['b']);
    expect(commands.entering()).toEqual({
      as: 'none',
      turn: undefined,
      turns: 0,
      together: false,
    });
    commands.enter('fade');
    editor.select(['a', 'c']);
    commands.enter('rise');
    expect(turns()).toEqual(['b', 'a+c']);
    expect(commands.entering()).toEqual({ as: 'rise', turn: 2, turns: 2, together: false });
    editor.undo();
    expect(turns()).toEqual(['b']);
  });
  test('change how something comes, and leave its place', () => {
    const { editor, commands, turns } = open(four);
    ['a', 'b', 'c'].forEach((id) => {
      editor.select([id]);
      commands.enter('fade');
    });
    editor.select(['a']);
    commands.enter('once');
    expect(turns()).toEqual(['a', 'b', 'c']);
    editor.select(['a', 'b']);
    expect(commands.entering()?.as).toBeUndefined();
    editor.select(['a']);
    commands.enter(undefined);
    expect(turns()).toEqual(['b', 'c']);
    expect(editor.page().things.find(({ id }) => id === 'b')?.enters?.turn).toBe(1);
  });
  test('go earlier and later, and stop at the ends', () => {
    const { editor, commands, turns } = open(four);
    ['a', 'b', 'c'].forEach((id) => {
      editor.select([id]);
      commands.enter('fade');
    });
    commands.enterEarlier(1);
    expect(turns()).toEqual(['a', 'c', 'b']);
    commands.enterEarlier(1);
    commands.enterEarlier(1);
    expect(turns()).toEqual(['c', 'a', 'b']);
    commands.enterEarlier(-1);
    expect(turns()).toEqual(['a', 'c', 'b']);
  });
  test('come with those before, and alone again', () => {
    const { editor, commands, turns } = open(four);
    ['a', 'b', 'c'].forEach((id) => {
      editor.select([id]);
      commands.enter('fade');
    });
    editor.select(['b']);
    commands.enterTogether(true);
    expect(turns()).toEqual(['a+b', 'c']);
    expect(commands.entering()).toMatchObject({ turn: 1, turns: 2, together: true });
    commands.enterTogether(false);
    expect(turns()).toEqual(['a', 'b', 'c']);
    editor.select(['a']);
    commands.enterTogether(true);
    expect(turns()).toEqual(['a', 'b', 'c']);
  });
  test('are not there on a page that is no slide', () => {
    const { editor, commands } = open(
      deck((layer) => [box('a', layer, enters(1))], { slide: undefined }),
    );
    editor.select(['a']);
    expect(commands.entering()).toBeUndefined();
    expect(commands.turns()).toEqual([]);
  });
  test('whatever is done, the turns are 1, 2, 3 and so on, and undo leads back', async () => {
    const ids = ['a', 'b', 'c', 'd'];
    const move = constantFrom('enter', 'leave', 'earlier', 'later', 'join', 'part');
    await assert(
      property(
        array(tuple(move, nat(15), constantFrom(...ENTRANCES)), { maxLength: 12 }),
        (all) => {
          const { editor, commands } = open(four);
          all.forEach(([what, some, as]) => {
            editor.select(ids.filter((_, i) => Math.floor(some / 2 ** i) % 2 === 1));
            if (what === 'enter') commands.enter(as);
            else if (what === 'leave') commands.enter(undefined);
            else if (what === 'earlier' || what === 'later')
              commands.enterEarlier(what === 'earlier' ? 1 : -1);
            else commands.enterTogether(what === 'join');
            const shapes = editor.page().things.filter((one): one is Shape => one.kind === 'shape');
            const numbers = new Set(shapes.flatMap(({ enters: one }) => one?.turn ?? []));
            expect([...numbers].toSorted((a, b) => a - b)).toEqual(
              Array.from({ length: numbers.size }, (_, i) => i + 1),
            );
          });
          all.forEach(() => {
            editor.undo();
          });
          expect(editor.page()).toEqual(pageOf(four));
        },
      ),
      { numRuns: 100 },
    );
  });
});
