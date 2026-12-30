/** Sections around screens: how they are made, what still counts as a screen in them, and where a line to one leads. */
import { afterEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { boundsOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { isFrame } from '../src/editor/frames';
import { stampOf } from '../src/editor/templates';
import { readOwn } from '../src/file/ownRead';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { newDiagram, plain, type Page, type Shape, type Thing } from '../src/model';
import { createPlayer, type Player } from '../src/play/player';
import { familyOf } from '../src/shapes/place';
import { hostOf } from './handSamples';
import { thingId, thingIds } from './ids';
import { line, of, pageOf, shape } from './playSamples';

setupDom();

function opened(things: readonly Thing[] = []) {
  const editor = createEditor(
    { ...newDiagram(), pages: [pageOf(...things)] },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const at = (id: string): Shape => {
    const found = editor.page().things.find((thing) => thing.id === id);
    if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
    return found;
  };
  const chosen = (): Shape => at(editor.selection()[0] ?? '');
  const placeOf = (id: string) => boundsOf(editor.scene(), thingId(id));
  return { editor, commands, at, chosen, placeOf };
}
const frame = (id: string, x: number, more: Partial<Shape> = {}): Shape =>
  shape(thingId(id), x, { container: true, clips: true, name: id, text: [], ...more });
const section = (id: string, x: number, more: Partial<Shape> = {}): Shape =>
  shape(thingId(id), x, {
    container: true,
    section: true,
    box: { x, y: -100, width: 600, height: 600 },
    ...more,
  });

describe('a section around the chosen things', () => {
  test('they stay where they are, and it lies behind all of them with its title', () => {
    const { editor, commands, chosen, at, placeOf } = opened([
      frame('a', 0),
      frame('b', 300),
      frame('c', 900),
    ]);
    const before = ['a', 'b', 'c'].map(placeOf);
    editor.select(thingIds('a', 'b'));
    expect(commands.canSection()).toBe(true);
    commands.section('Orders');
    const made = chosen();
    expect(made).toMatchObject({ section: true, container: true, foldable: true });
    expect(plain(made.text)).toBe('Orders');
    expect(made.box).toEqual({ x: -40, y: -100, width: 580, height: 540 });
    expect([at('a').parent, at('b').parent, at('c').parent]).toEqual([
      made.id,
      made.id,
      thingId('layer'),
    ]);
    expect(['a', 'b', 'c'].map(placeOf)).toEqual(before);
    expect(editor.scene().order.find(({ kind }) => kind === 'shape')?.id).toBe(made.id);
    editor.undo();
    expect(at('a').parent).toBe(thingId('layer'));
    expect(
      editor.page().things.some((thing) => thing.kind === 'shape' && thing.section === true),
    ).toBe(false);
  });
  test('one in another section makes that larger where it has no room', () => {
    const { editor, commands, chosen, at } = opened([
      section('outer', -50),
      frame('a', 300, {
        parent: thingId('outer'),
        box: { x: 380, y: 180, width: 200, height: 400 },
      }),
    ]);
    editor.select(thingIds('a'));
    commands.section('Inner');
    const made = chosen();
    expect(made.parent).toBe(thingId('outer'));
    expect(at('outer').box).toMatchObject({ width: 660, height: 660 });
  });
  test('there is none around what lies in a frame, or around things of two sections', () => {
    const { editor, commands } = opened([
      frame('a', 0),
      shape(thingId('in'), 10, { parent: thingId('a') }),
      section('one', 1000),
      frame('b', 10, { parent: thingId('one') }),
    ]);
    const before = editor.page();
    editor.select(thingIds('in'));
    expect(commands.canSection()).toBe(false);
    editor.select(thingIds('a', 'b'));
    expect(commands.canSection()).toBe(false);
    commands.section('Nothing');
    editor.select([]);
    commands.section('Nothing');
    expect(editor.page()).toBe(before);
  });
});

describe('screens in a section', () => {
  test('are screens as on the sheet, in sections of sections too, and what holds them is none', () => {
    const things = [
      section('outer', 0),
      section('inner', 0, { parent: thingId('outer') }),
      frame('a', 0, { parent: thingId('inner') }),
      frame('b', 0, { parent: thingId('a') }),
      frame('card', 900),
      section('odd', 0, { parent: thingId('card') }),
      frame('c', 0, { parent: thingId('odd') }),
    ];
    const { things: all } = pageOf(...things);
    const family = familyOf(all);
    expect(all.filter((thing) => isFrame(family, thing)).map(({ id }) => id)).toEqual(
      thingIds('a', 'card'),
    );
  });
  test('a copy stands beside the others in it, and it gets the room for that', () => {
    const { editor, commands, chosen, at, placeOf } = opened([
      section('s', 0),
      frame('a', 40, {
        parent: thingId('s'),
        box: { x: 40, y: 80, width: 200, height: 400 },
      }),
      frame('b', 320, {
        parent: thingId('s'),
        box: { x: 320, y: 80, width: 200, height: 400 },
      }),
    ]);
    editor.select(thingIds('a'));
    commands.duplicate();
    const copy = chosen();
    expect(copy.parent).toBe(thingId('s'));
    expect(copy.box.x).toBe(600);
    expect(copy.box.y).toBe(80);
    expect(at('s').box).toMatchObject({ x: 0, width: 840, height: 600 });
    expect(placeOf('b')).toMatchObject({ x: 320 });
  });
  test('a new one goes into the chosen section, below its title, and the next beside it', () => {
    const { editor, commands, chosen, at } = opened();
    const add = (kind: string, name: string): Shape => {
      const what = stampOf(kind, name);
      if (typeof what !== 'string') commands.addScreen(what);
      return chosen();
    };
    const home = add('section', 'Shop');
    expect(home).toMatchObject({ section: true, foldable: true });
    expect(home.name).toBeUndefined();
    const one = add('phoneScreen', 'Phone');
    expect(one).toMatchObject({ parent: home.id, box: { x: 40, y: 100 } });
    const two = add('phoneScreen', 'Phone');
    expect(two).toMatchObject({ parent: home.id, name: 'Phone 2', box: { y: 100 } });
    expect(two.box.x).toBeGreaterThanOrEqual(one.box.x + one.box.width + 80);
    const { width } = at(home.id).box;
    expect(width).toBeGreaterThanOrEqual(two.box.x + two.box.width + 40);
    // A section is put beside the other one, and not into it
    const other = add('section', 'Orders');
    expect(other.parent).not.toBe(home.id);
    expect(other.box.x).toBeGreaterThan(at(home.id).box.x + width);
    editor.select([]);
    expect(add('phoneScreen', 'Phone').parent).toBe(other.parent);
  });
});

describe('in a file', () => {
  const page: Page = pageOf(section('s', 0), frame('a', 0, { parent: thingId('s') }));
  const sections = ({ things }: Page): string[] =>
    things.flatMap((thing) => (thing.kind === 'shape' && thing.section === true ? [thing.id] : []));
  test('both forms keep it', async () => {
    const diagram = { ...newDiagram(), pages: [page] };
    const own = readOwn(JSON.parse(writeOwn(diagram)));
    const drawio = await readDrawio(writeDrawio(diagram));
    expect([own, drawio].map(({ pages }) => pages.map(sections))).toEqual([[['s']], [['s']]]);
  });
});

describe('a line to a section', () => {
  const inShop = (x: number): Partial<Shape> => ({
    parent: thingId('shop'),
    box: { x, y: 100, width: 200, height: 400 },
  });
  const things = [
    frame('home', 0),
    shape(thingId('tab'), 20, {
      box: { x: 20, y: 20, width: 80, height: 30 },
      text: [{ text: 'Shop' }],
    }),
    section('shop', 1000),
    frame('list', 20, inShop(20)),
    frame('tea', 300, inShop(300)),
  ];
  const lines = [line('tab', 'shop'), line('list', 'tea'), line('tea', 'home')];
  test('leads to its first screen, or to the one that a reader begins with', () => {
    const { from } = of(...things, ...lines);
    expect(from(thingId('home'))).toMatchObject([
      { to: 'list', among: ['list', 'tea'], label: 'Shop' },
    ]);
    const starting = things.with(4, frame('tea', 300, { ...inShop(300), starts: true }));
    expect(of(...starting, ...lines).from(thingId('home'))).toMatchObject([{ to: 'tea' }]);
  });
  test('it begins nowhere, leads nowhere from inside, and to nothing when it is empty', () => {
    const { from } = of(...things, line('shop', 'home'), line('list', 'shop'));
    expect(thingIds('shop', 'list', 'home').flatMap(from)).toEqual([]);
    expect(
      of(frame('home', 0), section('none', 900), line('home', 'none')).from(thingId('home')),
    ).toEqual([]);
    expect(of(...things, ...lines).start(thingId('shop'))).toBe(thingId('list'));
  });

  let player: Player | undefined;
  afterEach(() => {
    player?.destroy();
    document.body.replaceChildren();
  });
  test('comes back to the screen that was seen last there, until all begins anew', () => {
    const played = createPlayer(hostOf(), {
      page: pageOf(...things, ...lines),
      start: thingId('home'),
    });
    player = played;
    const go = (): string | undefined => {
      const [move] = played.moves();
      if (move !== undefined) played.go(move);
      return played.now()?.id;
    };
    expect([go(), go(), go(), go()]).toEqual(['list', 'tea', 'home', 'tea']);
    played.restart();
    expect(played.now()?.id).toBe('home');
    expect(go()).toBe('list');
  });
});
