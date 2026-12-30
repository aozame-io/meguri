/** The way through the screens of an app: screens that are only a name at first, and lines that say what is done and when. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { endsTyping, isJustNamed } from '../src/editor/drafts';
import { createEditor } from '../src/editor/editor';
import { freshShape, NAMED_SCREEN } from '../src/editor/newShapes';
import { stampOf } from '../src/editor/templates';
import { checkFile, readDiagram, type Diagram } from '../src/index';
import { newDiagram, plain, richOf, type Shape, type Thing } from '../src/model';
import { looseOn } from '../src/play/loose';
import { prototypeOf } from '../src/play/moves';
import { createPlayer, type Player } from '../src/play/player';
import { saidBy, saying } from '../src/play/saying';
import { thingId, thingIds } from './ids';
import { all, line, one, pageOf, part, shape } from './playSamples';

setupDom();
let player: Player | undefined;
afterEach(() => {
  player?.destroy();
  document.body.replaceChildren();
});
const nothing = (): void => undefined;

describe('what a line says', () => {
  test.each([
    ['Sign in', 'Sign in', ''],
    ['Sign in [it worked]', 'Sign in', 'it worked'],
    ['ログイン\n［正しいとき］', 'ログイン', '正しいとき'],
    ['[after a minute]', '', 'after a minute'],
    ['Take a[1] first', 'Take a[1] first', ''],
  ])('%s', (text, does, when) => {
    expect(saidBy(richOf(text))).toEqual({ does, when });
  });
  test('one part changes, and the other stays', () => {
    const said = line('a', 'b', { text: richOf('Sign in [it worked]') });
    expect(plain(saying(said, { does: 'Go' }))).toBe('Go\n[it worked]');
    expect(plain(saying(said, { when: '' }))).toBe('Sign in');
    expect(plain(saying(said, { does: '' }))).toBe('[it worked]');
  });
});

describe('screens that are drawn one after another', () => {
  const start = () => {
    const editor = createEditor(newDiagram(), {
      measure: guessed,
      onChange: nothing,
      onDraw: nothing,
    });
    const commands = createCommands(editor, {
      screen: () => ({ width: 800, height: 600 }),
      newText: () => 'Text',
      visit: nothing,
    });
    commands.add(stampOf(NAMED_SCREEN, 'Screen'), { x: 300, y: 300 });
    const chosen = (): Shape => {
      const [thing] = editor.chosen();
      if (thing?.kind !== 'shape') throw new Error('no shape');
      return thing;
    };
    return { editor, commands, chosen, first: chosen() };
  };
  test('the next one is as large, has no name yet, and is joined', () => {
    const { editor, commands, chosen, first } = start();
    commands.continue('e');
    const next = chosen();
    expect(next.text).toEqual([]);
    expect(next.box).toMatchObject({ y: first.box.y, width: 200, height: 140 });
    expect(next.box.x).toBeGreaterThan(first.box.x + first.box.width + 100);
    const lines = editor.page().things.flatMap((thing) => (thing.kind === 'line' ? [thing] : []));
    expect(lines.map(({ from, to }) => [from.thing, to.thing])).toEqual([[first.id, next.id]]);
  });
  test('Tab goes on to the next one after the name was ended with Enter, and only right after it', () => {
    const { editor, first } = start();
    const press = (key: string): boolean =>
      isJustNamed(editor, new KeyboardEvent('keydown', { key }));
    const enter = new KeyboardEvent('keydown', { key: 'Enter' });
    expect(endsTyping(editor, first.id, enter)).toBe(true);
    expect(press('Tab')).toBe(true);
    expect(press('Tab')).toBe(false);
    endsTyping(editor, first.id, enter);
    expect(press('ArrowUp')).toBe(false);
    expect(press('Tab')).toBe(false);
  });
  test('the name stands in the middle, and above as soon as something comes in', () => {
    const { editor, first } = start();
    expect(first.textLook.beside).toEqual({ x: 0, y: 0 });
    const button = freshShape('rectangle', first.id, { x: 20, y: 20, width: 80, height: 30 });
    editor.edit((page) => ({ ...page, things: [...page.things, button] }));
    const filled = editor.page().things.find(({ id }) => id === first.id);
    expect(filled?.kind === 'shape' && filled.textLook.beside).toEqual({ x: 0, y: -1 });
    expect(filled?.kind === 'shape' && plain(filled.text)).toBe('Screen');
  });
});

const frame = { container: true, clips: true } as const;
const looseIn = (...things: Thing[]) =>
  looseOn(sceneOf(pageOf(...things), { measure: guessed, live: false }));
describe('screens that are not joined', () => {
  const [a, b, c] = thingIds('a', 'b', 'c').map((id, i) => shape(id, i * 400, frame));
  if (a === undefined || b === undefined || c === undefined) throw new Error('no screens');
  test('are not told as long as there is no way at all', () => {
    expect(looseIn(a, b, c)).toEqual({ unreached: [], last: [] });
  });
  test('one that no line leads to, and those that nothing leads on from', () => {
    expect(looseIn(a, b, c, line('a', 'b'))).toEqual({ unreached: thingIds('c'), last: [b.id] });
    expect(looseIn(a, b, c, line('a', 'b'), line('b', 'c'), line('c', 'a'))).toEqual({
      unreached: [],
      last: [],
    });
  });
  test('one that readers begin with too is reached', () => {
    const begins = { ...c, starts: true };
    const { unreached } = looseIn(a, b, begins, line('a', 'b'), line('c', 'a'));
    expect(unreached).toEqual([]);
  });
  test('boxes that are no screens are left alone', () => {
    const plainBox = shape(thingId('box'), 1200);
    expect(looseIn(a, b, plainBox, line('a', 'b')).unreached).toEqual([]);
  });
});

test('where several lines begin at one place, a press asks which way', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  player = createPlayer(host, {
    page: pageOf(
      shape(thingId('login'), 0, frame),
      { ...part('go', 20, 300), parent: thingId('login') },
      shape(thingId('home'), 400, frame),
      shape(thingId('wrong'), 800, frame),
      line('go', 'home', { text: richOf('Sign in\n[it worked]') }),
      line('go', 'wrong', { text: richOf('Sign in\n[it did not]') }),
    ),
    start: thingId('login'),
  });
  await flush();
  expect(all('.meguri-play > button')).toHaveLength(1);
  one('.meguri-play > button').click();
  const ways = all('.meguri-play-way');
  expect(ways.map(({ textContent }) => textContent)).toEqual(['it worked', 'it did not']);
  ways[1]?.click();
  await flush();
  expect(player.now()?.id).toBe('wrong');
});

describe('written by an AI', () => {
  const FLOW = JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      {
        id: 'p',
        name: 'P',
        arrange: 'right',
        things: [
          { id: 'login', shape: 'screen', text: 'Sign in' },
          { id: 'go', parent: 'login', text: 'Sign in' },
          { id: 'home', shape: 'screen', text: 'Home' },
          { id: 'item', shape: 'phoneScreen', text: 'Item' },
          { id: 'help', shape: 'screen', text: 'Help' },
          { from: 'go', to: 'home', text: 'Sign in [it worked]' },
          { from: 'home', to: 'item', text: 'Choose one' },
          { from: 'item', to: 'home', text: 'Back' },
        ],
      },
    ],
  });
  const shapesOf = ({ pages }: Diagram): ReadonlyMap<string, Shape> =>
    new Map((pages[0]?.things ?? []).flatMap((it) => (it.kind === 'shape' ? [[it.id, it]] : [])));
  test('a short screen is a frame that can be tried, and its name stands where it can be read', async () => {
    const diagram = await readDiagram(FLOW);
    const shapes = shapesOf(diagram);
    expect(shapes.get('home')).toMatchObject({ shape: 'rectangle', container: true, clips: true });
    expect(shapes.get('home')?.textLook.beside).toEqual({ x: 0, y: 0 });
    expect(shapes.get('login')?.textLook.beside).toEqual({ x: 0, y: -1 });
    const [page] = diagram.pages;
    if (page === undefined) throw new Error('no page');
    const { from } = prototypeOf(sceneOf(page, { measure: guessed, live: false }));
    expect(from(thingId('login')).map(({ to, label }) => [to, label])).toEqual([
      [thingId('home'), 'Sign in [it worked]'],
    ]);
  });
  test('a line that leads back goes below the row', async () => {
    const { pages } = await readDiagram(FLOW);
    const back = pages[0]?.things.find(({ id }) => id === 'item-home');
    expect(back).toMatchObject({ from: { at: { y: 1 } }, to: { at: { y: 1 } } });
  });
  test('the check tells the screen that nobody gets to', async () => {
    const { findings } = await checkFile(FLOW, 'flow.megu');
    expect(findings.map(({ ids, text }) => [ids, text])).toEqual([
      [['help'], 'no line leads to this screen from the first one'],
    ]);
  });
});
