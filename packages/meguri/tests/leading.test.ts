/** Choosing the screen that a press leads to, in place of drawing the line, and the prototype to begin with. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { sceneOf } from '../../core/src/draw/scene';
import { guessed } from '../../core/src/draw/text';
import { readDrawio } from '../../core/src/file/read';
import type { Line } from '../../core/src/model';
import { prototypeOf } from '../../core/src/play/moves';
import { drawnAlone } from '../../core/src/templates/drawnAlone';
import { TEMPLATES } from '../../core/src/templates/templates';
import { thingId, thingIds } from '../../core/tests/ids';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import {
  canvas,
  clear,
  click,
  key,
  open,
  press,
  thing,
  thingsOf,
  type Opened,
} from './editorStage';

setupDom();
afterEach(clear);

const SCREEN = 'container=1;collapsible=0;meguriClip=1;';
const at = (x: number, width: number, height: number): string =>
  `x="${String(x)}" y="0" width="${String(width)}" height="${String(height)}"`;
const start = async (): Promise<Opened> => {
  const button = vertex('go', 'Go', '', 'x="20" y="20" width="80" height="40"');
  const editor = await open({
    defaultDiagram: await readDrawio(
      fileOf(
        cells(
          vertex('one', '', `${SCREEN}meguriTitle=First;`, at(0, 200, 400)) +
            vertex('two', '', `${SCREEN}meguriTitle=Second;`, at(300, 200, 400)) +
            vertex('ask', '', `${SCREEN}meguriTitle=Question;`, at(600, 180, 100)) +
            button.replace('parent="1"', 'parent="one"'),
        ),
      ),
    ),
  });
  await press(thing('go'), 60, 40);
  return editor;
};
const found = (): HTMLSelectElement | undefined =>
  all('label')
    .find((label) => label.textContent.startsWith('A press leads to'))
    ?.querySelector('select') ?? undefined;
const field = (): HTMLSelectElement => {
  const select = found();
  if (select === undefined) throw new Error('no field for the screen');
  return select;
};
const choose = async (id: string): Promise<void> => {
  // The panel is drawn after the drawing
  await waitFor(() => found() !== undefined);
  const select = field();
  select.value = id;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
const linesOf = ({ now }: Opened): Line[] =>
  thingsOf(now()).flatMap((one_) => (one_.kind === 'line' ? [one_] : []));

describe('a press leads to', () => {
  test('another screen, by its name: the line is drawn, led elsewhere, and taken away', async () => {
    const editor = await start();
    await waitFor(() => found() !== undefined);
    const options = [...field().options].map(({ textContent }) => textContent);
    // Its own screen is none of them
    expect(options).toEqual(['None', 'Second', 'Question']);
    await choose('two');
    const [line] = linesOf(editor);
    expect([line?.from.thing, line?.to.thing, line?.passage]).toEqual([
      thingId('go'),
      thingId('two'),
      undefined,
    ]);
    await waitFor(() => found()?.value === 'two');
    await choose('ask');
    expect(linesOf(editor).map(({ id, to }) => [id, to.thing])).toEqual([
      thingIds(line?.id ?? '', 'ask'),
    ]);
    await choose('');
    expect(linesOf(editor)).toEqual([]);
    expect(editor.edits()).toBe(3);
  });
  test('a dialog, which then comes on top of the screen', async () => {
    const editor = await start();
    await choose('ask');
    expect(linesOf(editor)[0]?.passage?.as).toBe('over');
  });
  test('is not asked of a screen itself', async () => {
    await start();
    await press(thing('two'), 400, 390);
    expect(() => field()).toThrow('no field');
  });
});

describe('the prototype to begin with', () => {
  test('leads from screen to screen, and back to the first', () => {
    const template = TEMPLATES.find(({ words }) => words.en[0] === 'Prototype of an app');
    const page = template === undefined ? undefined : drawnAlone(template, 'en').pages[0];
    if (page === undefined) throw new Error('no template');
    const { from, start: first } = prototypeOf(sceneOf(page, { measure: guessed, live: false }));
    const home = first() ?? '';
    const ways = (id: string): string[] => from(thingId(id)).map(({ to }) => to);
    const [item = ''] = ways(home);
    const [back, ask = ''] = ways(item);
    expect(back).toBe(home);
    const [done = ''] = ways(ask);
    expect(ways(done)).toEqual([home]);
  });
  test('is tried right after it was put on the page', async () => {
    await open();
    all('button:not([role="menuitem"])')
      .find(({ textContent }) => textContent === 'Insert a template')
      ?.click();
    // The drawings are read when the window is opened
    await waitFor(() => all('dialog li img').length > 0);
    await click('Prototype of an app');
    // Alone on the page nothing of it is chosen
    expect(all('section[aria-label="While you try the screens"]')).toHaveLength(0);
    canvas().focus();
    await key('a', { ctrlKey: true });
    // Shapes and lines are chosen: what happens while they are tried stands there once, for the lines
    const parts = all('section').map((part) => part.getAttribute('aria-label'));
    expect(parts.filter((name) => name === 'While you try the screens')).toHaveLength(1);
    await click('Try the screens');
    await waitFor(() => all('dialog[open] [role="status"]')[0]?.textContent === 'Tea shop');
  });
});
