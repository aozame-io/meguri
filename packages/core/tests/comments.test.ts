/** Comments in the files and in the steps of the editor. */
import { describe, expect, test } from 'bun:test';

import { CommentId, sure } from '../src/brands';
import type { Comment } from '../src/comment';
import { sceneOf } from '../src/draw/scene';
import { createEditor } from '../src/editor/editor';
import { placeAt, spotOfComment } from '../src/editor/pins';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Diagram } from '../src/model';
import { thingId } from './ids';
import { BOX, cells, fileOf, PAIR } from './samples';

const said = (id: CommentId, more: Partial<Comment> = {}): Comment => ({
  id,
  by: 'Mika',
  at: '2026-12-24T09:30:00.000Z',
  text: 'Too "small" <b>\n次の行',
  place: { x: 40, y: -20 },
  replies: [],
  ...more,
});
const COMMENTS = [
  said(sure(CommentId, 'one'), {
    on: thingId('a'),
    place: { x: 1, y: 0.25 },
    replies: [said(sure(CommentId, 'reply'))].map(({ id, by, at, text }) => ({
      id,
      by,
      at,
      text,
      as: 'objection',
    })),
  }),
  said(sure(CommentId, 'two'), { done: true, as: 'decision' }),
];
const commented = (diagram: Diagram, comments?: readonly Comment[]): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({ ...page, comments })),
});
const FLOW = JSON.stringify({ nodes: [{ id: 'a', data: { label: 'A' } }], edges: [] });
const pair = (): Promise<Diagram> => readDrawio(fileOf(cells(PAIR)));

describe('in a file', () => {
  test.each(['json', 'drawio', 'flow'] as const)('come back from %p', async (format) => {
    const diagram = format === 'flow' ? await readDiagram(FLOW) : { ...(await pair()), format };
    const text = writeDiagram(commented(diagram, COMMENTS));
    const back = await readDiagram(text);
    expect(back.pages[0]?.comments).toEqual(COMMENTS);
    expect(writeDiagram(back)).toBe(text);
    const without = await readDiagram(writeDiagram(commented(back)));
    expect(without.pages[0]?.comments).toBeUndefined();
  });
  test('a text of another program in their place in a `.drawio` file stays', async () => {
    const file = fileOf(cells(PAIR)).replace(
      '<mxCell id="0"/>',
      '<UserObject id="0" label="" meguriComments="none"><mxCell/></UserObject>',
    );
    expect(file).toContain('meguriComments');
    const diagram = await readDrawio(file);
    expect(diagram.pages[0]?.comments).toBeUndefined();
    expect(writeDiagram(diagram)).toContain('meguriComments="none"');
  });
});

describe('in the editor', () => {
  const measure = (): number => 10;
  const opened = async () => {
    const seen: Diagram[] = [];
    const editor = createEditor(await pair(), {
      measure,
      onChange: (next) => {
        seen.push(next);
      },
      onDraw: () => undefined,
    });
    return { editor, seen };
  };
  test('undo and redo leave them', async () => {
    const { editor } = await opened();
    const { things } = editor.page();
    editor.edit((page) => ({ ...page, things: page.things.slice(0, -1) }));
    editor.comment(() => COMMENTS);
    editor.undo();
    expect(editor.page().things).toEqual(things);
    expect(editor.page().comments).toBe(COMMENTS);
    editor.comment((all) => all.slice(1));
    editor.redo();
    expect(editor.page().things).toHaveLength(things.length - 1);
    expect(editor.page().comments).toEqual(COMMENTS.slice(1));
  });
  test('can be written while the drawing is only looked at, and are told', async () => {
    const { editor, seen } = await opened();
    editor.set({ fixed: true });
    editor.comment(() => COMMENTS);
    expect(seen.at(-1)?.pages[0]?.comments).toBe(COMMENTS);
    expect(editor.canUndo()).toBe(false);
  });
});

test('one on a turned shape stays at its place on the shape', async () => {
  const diagram = await readDrawio(
    fileOf(
      cells(
        `<mxCell id="a" style="rotation=90;" vertex="1" parent="1"><mxGeometry ${BOX} as="geometry"/></mxCell>`,
      ),
    ),
  );
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  const scene = sceneOf(page, { measure: () => 10, live: true });
  const box = scene.placed.get(thingId('a'))?.box;
  if (box === undefined) throw new Error('no shape');
  // A quarter turn puts the lower right corner at the lower left
  const at = {
    x: box.x + box.width / 2 - box.height / 2,
    y: box.y + box.height / 2 + box.width / 2,
  };
  const place = placeAt(scene, thingId('a'), at);
  expect(place).toEqual({ on: thingId('a'), place: { x: 1, y: 1 } });
  const spot = spotOfComment(scene, place);
  expect(spot?.x).toBeCloseTo(at.x);
  expect(spot?.y).toBeCloseTo(at.y);
  expect(spotOfComment(scene, { on: thingId('gone'), place: { x: 0, y: 0 } })).toBeUndefined();
});
