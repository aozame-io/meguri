/** The list of shapes: its kinds, looking for a name, and what each shape is on the page and in a file. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { sceneOf } from '../../core/src/draw/scene';
import { guessed } from '../../core/src/draw/text';
import { aimAt } from '../../core/src/editor/ports';
import { stampOf } from '../../core/src/editor/templates';
import { newLine } from '../../core/src/file/fresh';
import { readDrawio } from '../../core/src/file/read';
import { writeDrawio } from '../../core/src/file/write';
import { routeOf } from '../../core/src/lines/route';
import { endAt, newDiagram, plain, type Shape, type Thing } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { open as withoutScreen } from '../../core/tests/toldEditor';
import { OFFERED, shapesFor } from '../src/offered';
import { OFTEN } from '../src/seldom';
import { wordsOf } from '../src/words';
import { clear, click, open, shape, thingsOf } from './editorStage';

setupDom();
afterEach(clear);
const SHAPES = OFFERED.flatMap(([, shapes]) => shapes);
const titles = (): string[] =>
  all('aside button[title]').flatMap((el) => (el.closest('[hidden]') === null ? [el.title] : []));

describe('the list', () => {
  test('the button for a picture is found by what it is for', async () => {
    await open({ diagram: newDiagram() });
    const field = one('aside input[aria-label="Find a shape"]');
    if (!(field instanceof HTMLInputElement)) throw new Error('no field');
    field.value = 'photo';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    expect(titles()).toContain('Picture or video from a file');
    expect(one('aside [role="status"]').textContent).toBe('');
  });
  test('a template is found by its name, and stands on an empty page without being chosen', async () => {
    const opened = await open({ diagram: newDiagram() });
    const field = one('aside input[aria-label="Find a shape"]');
    if (!(field instanceof HTMLInputElement)) throw new Error('no field');
    field.value = 'organi';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await waitFor(() => all('aside section[aria-label="Templates"] button').length > 0);
    expect(one('aside [role="status"]').textContent).toBe('');
    all('aside section[aria-label="Templates"] button')[0]?.click();
    await flush();
    expect(thingsOf(opened.now()).length).toBeGreaterThan(5);
    expect(all('aside section[aria-label="Position and size"]')).toHaveLength(0);
  });
  test('every shape stands there once, with a name in each language', () => {
    expect(new Set(SHAPES).size).toBe(SHAPES.length);
    ['en', 'ja', 'zh'].forEach((locale) => {
      const { shapeNames } = wordsOf(locale, undefined);
      const names = SHAPES.map((name) => shapeNames[name]);
      expect(names).not.toContain(undefined);
      expect(new Set(names).size).toBe(names.length);
    });
  });
  test.each(SHAPES)('%s is the same shape again when it was written and read', async (name) => {
    // Without a screen: with the whole editor drawn for each of them, this takes more than a minute
    const { editor, commands } = withoutScreen(newDiagram());
    commands.addToMiddle(stampOf(name, wordsOf('en', undefined).shapeNames[name] ?? ''));
    const made = thingsOf(editor.diagram());
    const [first] = made;
    expect(first?.kind).toBe('shape');
    const again = thingsOf(await readDrawio(writeDrawio(editor.diagram())));
    // A second space in a row is written as one that HTML keeps
    const spaced = ({ text }: Thing) =>
      text.map((run) => ({ ...run, text: run.text.replaceAll('\u00A0', ' ') }));
    const known = (things: typeof made): unknown[] =>
      things.map((thing) => ({ ...thing, text: spaced(thing), kept: undefined }));
    expect(known(again)).toEqual(known(made));
  });
  test('a class has a title, fields and methods, which move with it', async () => {
    const editor = await open({ diagram: newDiagram() });
    await click('Class');
    const [lane, ...rows] = thingsOf(editor.now());
    expect(lane).toMatchObject({ shape: 'swimlane', container: true, params: { startSize: 26 } });
    expect(rows.map(({ parent }) => parent)).toEqual([lane?.id, lane?.id, lane?.id]);
    expect(rows.map(({ text }) => plain(text))).toEqual(['+ field: type', '', '+ method(): type']);
  });
});

describe('looking for a shape', () => {
  const kinds = (): HTMLElement[] =>
    all('aside summary').filter(
      (el) =>
        el.closest('[hidden]') === null &&
        Object.values(wordsOf('en', undefined).shapeKinds).includes(el.textContent),
    );
  const [en, ja] = [wordsOf('en', undefined), wordsOf('ja', undefined)];
  test('by its name, by what it is used for, and in English in any language', () => {
    expect(shapesFor('decision', en)).toEqual(['rhombus']);
    expect(shapesFor('  ARROW double ', en)).toEqual(['doubleArrow']);
    // Two letters begin a word: there are many with `er` in them
    const entities = OFFERED.find(([kind]) => kind === 'entities')?.[1] ?? [];
    expect(shapesFor('ER', ja)).toEqual(['titledTable', 'umlClass', ...entities]);
    expect(shapesFor('クラウド', ja)).toEqual(['cloud']);
    expect(shapesFor('データベース', ja)).toEqual(['cylinder', 'dataTable', 'netDatabaseServer']);
    expect(shapesFor('ﾗｲﾌﾗｲﾝ', ja)).toEqual(['umlLifeline']);
    expect(shapesFor('lifeline', ja)).toEqual(['umlLifeline']);
    expect(shapesFor('undefined', en)).toEqual([]);
  });
  test('by the words that people have for the parts of a cloud', () => {
    expect(shapesFor('API Gateway', ja)).toEqual(['cloudApi', 'cloudGateway']);
    expect(shapesFor('WAF', ja)).toEqual(['netFirewall']);
    expect(shapesFor('LB', ja)).toEqual(['netLoadBalancer']);
    expect(shapesFor('サブネット', ja)).toContain('swimlane');
    expect(shapesFor('ユーザー', ja)).toContain('netUser');
    expect(shapesFor('スタート', ja)).toEqual(['terminator']);
  });
  test('what is found takes the place of the kinds, until the field is empty', async () => {
    const editor = await open({ diagram: newDiagram() });
    const field = one('[aria-label="Find a shape"]');
    const type = async (text: string): Promise<void> => {
      if (field instanceof HTMLInputElement) field.value = text;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await flush();
    };
    expect(kinds()).toHaveLength(OFTEN.length);
    await type('envelope');
    await waitFor(() => kinds().length === 0);
    expect(titles()).toContain('Envelope');
    expect(titles()).not.toContain('Rectangle');
    await click('Envelope');
    expect(thingsOf(editor.now())).toMatchObject([{ shape: 'message' }]);
    // Enter takes the first, and the next name can be typed at once
    const enter = async (init: KeyboardEventInit = {}): Promise<void> => {
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, ...init }));
      await flush();
    };
    await enter();
    expect(thingsOf(editor.now())).toHaveLength(2);
    await enter({ isComposing: true });
    expect(thingsOf(editor.now())).toHaveLength(2);
    await enter({ altKey: true });
    expect(thingsOf(editor.now()).filter(({ kind }) => kind === 'line')).toHaveLength(1);
    await type('nothing like it');
    await waitFor(() => all('aside [role="status"]')[0]?.textContent !== '');
    await type('');
    await waitFor(() => kinds().length === OFTEN.length);
  });
});

test('the signs of the flowchart library are known, and one that is not stays a name', async () => {
  const read = async (style: string): Promise<Shape> =>
    shape(await readDrawio(fileOf(cells(vertex('v', '', style, 'width="80" height="40"')))), 'v');
  const signs = ['decision', 'or', 'transfer'].map((name) =>
    read(`shape=mxgraph.flowchart.${name};`),
  );
  const known = await Promise.all(signs);
  expect(known.map((sign) => sign.shape)).toEqual([
    'rhombus',
    'orEllipse',
    'mxgraph.flowchart.transfer',
  ]);
  // The tab of a folder is on its right when a file says nothing
  const folders = ['', 'tabPosition=left;'].map((tab) => read(`shape=folder;${tab}`));
  const tabs = await Promise.all(folders);
  expect(tabs.map((folder) => folder.params)).toEqual([{ tabOnRight: 1 }, {}]);
});

describe('a lifeline', () => {
  const SIZE = 'width="100" height="300"';
  const STYLE = 'shape=umlLifeline;size=40;';
  const two = async () => {
    const file = fileOf(
      cells(
        vertex('a', '', STYLE, `x="0" y="0" ${SIZE}`) +
          vertex('b', '', STYLE, `x="200" y="0" ${SIZE}`),
      ),
    );
    const { pages } = await readDrawio(file);
    const [page] = pages;
    if (page === undefined) throw new Error('no page');
    return sceneOf(page, { measure: guessed, live: false });
  };
  const near = { near: 5, grid: 10, scale: 1 };
  test('takes a line at the height where it is let go, and on its head as a whole', async () => {
    const scene = await two();
    expect(aimAt(scene, { x: 230, y: 118 }, near).end).toEqual(
      endAt(thingId('b'), { x: 0.5, y: 0.4 }),
    );
    expect(aimAt(scene, { x: 220, y: 20 }, near).end).toEqual(endAt(thingId('b')));
  });
  test('a message goes straight from stem to stem, to the right and to the left', async () => {
    const scene = await two();
    const at = { x: 0.5, y: 0.4 };
    const way = (from: string, to: string, low = at) =>
      routeOf(
        newLine(thingId('1'), endAt(thingId(from), at), endAt(thingId(to), low), 'orthogonal'),
        (id) => scene.placed.get(id),
      );
    const [left, right] = [
      { x: 50, y: 120 },
      { x: 250, y: 120 },
    ];
    expect(way('a', 'b')).toEqual([left, right]);
    expect(way('b', 'a')).toEqual([right, left]);
    // To itself: out to one side and back
    const own = way('a', 'a', { x: 0.5, y: 0.5 });
    expect(own).toHaveLength(4);
    expect(own[0]).toEqual(left);
    expect(own.at(-1)).toEqual({ x: 50, y: 150 });
  });
});
