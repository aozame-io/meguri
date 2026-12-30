/** Lines and outlines that draw themselves, and lines that move at all. */
import { describe, expect, test } from 'bun:test';

import { boundsOfAll } from '../src/draw/bounds';
import { sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Diagram, Line } from '../src/model';
import { LINE_KINDS, motionLike } from '../src/motion';
import { pageAt } from '../src/shapes/motions';
import { CLOSE, flattened, jump, line, partOfPath, pathText } from '../src/shapes/path';
import { thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

const square = [jump(0, 0), line(10, 0), line(10, 10), line(0, 10), CLOSE];

describe('the first part of a path', () => {
  test('goes as far as its share, around corners and through the closing side', () => {
    expect(pathText(partOfPath(square, 0.25))).toBe('M0 0L10 0');
    expect(pathText(partOfPath(square, 0.375))).toBe('M0 0L10 0L10 5');
    expect(flattened(partOfPath(square, 1)).at(-1)).toEqual({ x: 0, y: 0 });
    expect(partOfPath(square, 0)).toEqual([]);
  });

  test('goes on to the second stroke when the first is done', () => {
    const two = [jump(0, 0), line(10, 0), jump(0, 5), line(30, 5)];
    expect(pathText(partOfPath(two, 0.25))).toBe('M0 0L10 0');
    expect(pathText(partOfPath(two, 0.5))).toBe('M0 0L10 0M0 5L10 5');
  });
});

const FILE = fileOf(
  cells(
    `${vertex('a', 'One', 'strokeColor=#ff0000;', 'x="0" y="0" width="80" height="40"')}${vertex('b', '', '', 'x="280" y="0" width="80" height="40"')}<mxCell id="l" value="says" style="html=1;" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>`,
  ),
);
async function editing(id: string) {
  const editor = createEditor(await readDrawio(FILE), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.select(thingIds(id));
  return { editor, commands };
}
const lineIn = ({ pages }: Diagram): Line | undefined =>
  pages[0]?.things.find((thing) => thing.kind === 'line');

describe('a line', () => {
  test('has the motions that need no place, and they are in both files', async () => {
    expect(LINE_KINDS).toEqual(['appear', 'draw', 'vanish', 'blink']);
    const { editor, commands } = await editing('l');
    commands.moveLike('draw');
    expect(commands.moving().map(({ id }) => id)).toEqual(thingIds('l'));
    const motion = lineIn(editor.diagram())?.motion;
    expect(motion).toEqual(motionLike('draw'));
    const drawio = await readDrawio(writeDiagram(editor.diagram(), 'drawio'));
    expect(lineIn(drawio)?.motion).toEqual(motion);
    const own = await readDiagram(new File([writeDiagram(editor.diagram(), 'json')], 'a.megu'));
    expect(lineIn(own)?.motion).toEqual(motion);
  });

  test('is drawn from its start, with its sign at the end that goes on', async () => {
    const { editor, commands } = await editing('l');
    commands.moveLike('draw');
    const page = editor.page();
    const svgAt = (time: number): string =>
      drawSvg(editor.diagram(), { time, measure: guessed, margin: 0 });
    // Those of the two shapes come first
    const waysAt = (time: number): string[] =>
      [...svgAt(time).matchAll(/ d="(?<way>M[^"]+)"/gu)]
        .flatMap((found) => found[1] ?? [])
        .slice(2);
    expect(waysAt(0)).toHaveLength(0);
    // The way and the sign
    expect(waysAt(1000)).toHaveLength(2);
    expect(waysAt(1000)[0]).toMatch(/^M80 20L1[67]\d/u);
    expect(waysAt(2000)).toEqual(waysAt(1e6));
    expect(svgAt(0)).toContain('>says<');
    const scene = sceneOf(pageAt(page, 1000), { measure: guessed, live: false });
    expect(boundsOfAll(scene, thingIds('l'))?.width).toBe(200);
  });

  test('stays where its ends are, whatever its motion says of its place', async () => {
    const { editor, commands } = await editing('l');
    commands.moveLike('draw');
    commands.setMotion('x', 100);
    expect(pageAt(editor.page(), 2000).things).toEqual([...editor.page().things]);
  });

  test('draws itself in an SVG that moves, one moment after the other', async () => {
    const { editor, commands } = await editing('l');
    commands.moveLike('draw');
    const text = drawSvg(editor.diagram(), { moves: true, measure: guessed });
    expect(text.split('class="meguri-f"').length - 1).toBe(51);
    commands.moveLike('blink');
    const faint = drawSvg(editor.diagram(), { moves: true, measure: guessed });
    expect(faint).not.toContain('class="meguri-f"');
    expect(faint).toContain('opacity: 0.2');
  });
});

describe('a shape', () => {
  test('has its outline drawn over its fill, and all of it at the end as ever', async () => {
    const { editor, commands } = await editing('a');
    const before = drawSvg(editor.diagram(), { measure: guessed });
    commands.moveLike('draw');
    const half = drawSvg(editor.diagram(), { time: 1000, measure: guessed });
    // 120 of the 240 around it
    expect(half).toContain('d="M0 0L80 0L80 40"');
    expect(half).toContain('>One<');
    expect(drawSvg(editor.diagram(), { time: 2000, measure: guessed })).toBe(before);
  });
});
