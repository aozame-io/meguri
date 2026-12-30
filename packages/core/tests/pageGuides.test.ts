/** Guide lines of a page and the rulers: how they are kept, what lines up with them, and how a ruler is counted. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, double, integer, property } from 'fast-check';

import { snapped, snappedEdges } from '../src/canvas/snapping';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { rulerStep } from '../src/editor/rulerMarks';
import { guidesSeen } from '../src/editor/standing';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import { newDiagram, type Diagram } from '../src/model';
import { NO_GUIDES, withGuide, type PageGuides } from '../src/pageGuides';
import { cells, fileOf, PAIR } from './samples';

const guidesOf = ({ pages: [page] }: Diagram): PageGuides | undefined => page?.guides;
const given = (diagram: Diagram, guides: PageGuides | undefined): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({ ...page, guides })),
});

describe('the lines of a page', () => {
  const page: { guides?: PageGuides | undefined; name: string } = { name: 'One' };
  test('are added, moved in their place, and taken away', () => {
    const one = withGuide(page, { axis: 'x' }, 40);
    const two = withGuide(withGuide(one, { axis: 'x' }, 90), { axis: 'y' }, -10);
    expect(two).toEqual({ name: 'One', guides: { x: [40, 90], y: [-10] } });
    expect(withGuide(two, { axis: 'x', which: 0 }, 50).guides).toEqual({ x: [50, 90], y: [-10] });
    expect(withGuide(two, { axis: 'x', which: 1 }, undefined).guides).toEqual({
      x: [40],
      y: [-10],
    });
    // Nothing of them is left in a file when the last one is gone
    expect(withGuide(one, { axis: 'x', which: 0 }, undefined).guides).toBeUndefined();
    expect(page).toEqual({ name: 'One' });
  });
});

describe('in a file', () => {
  const guides = { x: [100, -20.5], y: [0] };
  test.each(['json', 'drawio'] as const)('%s keeps them', async (form) => {
    const written = writeDiagram(given(await readDrawio(fileOf(cells(PAIR))), guides), form);
    const again = await readDiagram(written);
    expect(guidesOf(again)).toEqual(guides);
    expect(writeDiagram(again, form)).toBe(written);
    const without = writeDiagram(given(again, undefined), form);
    expect(without).not.toMatch(/guides/iu);
    expect(guidesOf(await readDiagram(without))).toBeUndefined();
  });
  test('any places go there and back', async () => {
    const places = array(
      integer({ min: -1e6, max: 1e6 }).map((n) => n / 4),
      { maxLength: 5 },
    );
    await assert(
      property(places, places, constantFrom('json', 'drawio'), async (x, y, form) => {
        const wanted = x.length + y.length === 0 ? undefined : { x, y };
        const text = writeDiagram(given(newDiagram(), wanted), form === 'json' ? 'json' : 'drawio');
        expect(guidesOf(await readDiagram(text))).toEqual(wanted);
      }),
      { numRuns: 40 },
    );
  });
  test('a word that cannot be read stays as it is, and without lines there are none', async () => {
    const file = (said: string): Promise<Diagram> =>
      readDrawio(
        `<mxfile><diagram id="p" name="P"><mxGraphModel><root><object meguriGuides="${said}" id="0"><mxCell/></object><mxCell id="1" parent="0"/></root></mxGraphModel></diagram></mxfile>`,
      );
    const odd = await file('here');
    expect(guidesOf(odd)).toBeUndefined();
    expect(writeDiagram(odd, 'drawio')).toContain('meguriGuides="here"');
    expect(guidesOf(await file('{&quot;x&quot;:[],&quot;y&quot;:[]}'))).toBeUndefined();
    expect(guidesOf(await file('{&quot;y&quot;:[12]}'))).toEqual({ x: [], y: [12] });
  });
  test('our own form says what is wrong with them', async () => {
    const text = writeDiagram(given(newDiagram(), guides), 'json').replace('-20.5', '"left"');
    await expect(readDiagram(text)).rejects.toThrow('guides.x[1]');
  });
});

describe('lining up', () => {
  const box = { x: 0, y: 0, width: 40, height: 20 };
  const axes = ['x', 'y'] as const;
  test('either edge and the middle go to a line, along its own axis only', () => {
    const at = (x: number) =>
      snapped({ ...box, x }, [], { reach: 6, axes, places: { x: [100], y: [] } });
    expect([at(103).x, at(77).x, at(58).x]).toEqual([-3, 3, 2]);
    expect(at(110).x).toBeUndefined();
    expect(at(103)).toMatchObject({ y: undefined, lines: [] });
  });
  test('the nearest wins, be it a shape or a line', () => {
    const other = { x: 100, y: 300, width: 500, height: 10 };
    const to = (place: number) =>
      snapped({ ...box, x: 103 }, [other], {
        reach: 6,
        axes: ['x'],
        places: { x: [place], y: [] },
      });
    expect(to(104).x).toBe(1);
    expect(to(108).x).toBe(-3);
    // The way to the shape is shown, and the line is there already
    expect(to(108).lines).toHaveLength(1);
  });
  test('a pulled edge goes there, and the other one stays', () => {
    const places = { x: [], y: [24] };
    const onto = snappedEdges(box, [], { reach: 6, pulls: { x: 1, y: 1 }, places });
    expect(onto).toEqual({ box: { ...box, height: 24 }, axes: ['y'], lines: [], sizes: [] });
    expect(snappedEdges(box, [], { reach: 3, pulls: { x: 0, y: 1 }, places }).axes).toEqual([]);
  });
  test('what lines up is never moved further than the reach', async () => {
    const near = integer({ min: -50, max: 50 });
    await assert(
      property(near, array(near, { maxLength: 4 }), (x, places) => {
        const by = snapped({ ...box, x }, [], { reach: 6, axes, places: { x: places, y: [] } }).x;
        const ways = [0, 20, 40].flatMap((edge) =>
          places.map((place) => Math.abs(place - x - edge)),
        );
        const least = Math.min(...ways);
        expect(by === undefined ? Infinity : Math.abs(by)).toBe(least <= 6 ? least : Infinity);
      }),
    );
  });
});

describe('whether they are seen', () => {
  const started = (diagram: Diagram) => {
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
  test('they come with a page that has some, and can be put away', () => {
    const guides = { x: [5], y: [] };
    const { editor, commands } = started(given(newDiagram(), guides));
    expect(commands.hasRulers()).toBe(true);
    expect(guidesSeen(editor)).toEqual(guides);
    commands.showRulers(false);
    expect(commands.hasRulers()).toBe(false);
    // What is not seen holds nothing
    expect(guidesSeen(editor)).toEqual(NO_GUIDES);
    editor.set({ rulers: true, fixed: true });
    expect(commands.hasRulers()).toBe(false);
  });
  test('a new one stands in the middle of what is in sight, and is one step back', () => {
    const { editor, commands } = started(newDiagram());
    expect(commands.hasRulers()).toBe(false);
    editor.set({ view: { x: 100, y: 50, scale: 2 } });
    commands.addGuide('x');
    commands.addGuide('y');
    expect(editor.page().guides).toEqual({ x: [300], y: [200] });
    editor.undo();
    expect(editor.page().guides).toEqual({ x: [300], y: [] });
    editor.undo();
    // The rulers stay, though the page has no line any more
    expect([editor.page().guides, commands.hasRulers()]).toEqual([undefined, true]);
  });
});

test('the numbers on a ruler are round, and far enough apart at every zoom', async () => {
  expect([0.1, 0.5, 1, 2, 8].map(rulerStep)).toEqual([1000, 200, 100, 50, 10]);
  await assert(
    property(double({ min: 0.1, max: 8, noNaN: true }), (scale) => {
      const step = rulerStep(scale);
      expect(String(step)).toMatch(/^[125]0*$/u);
      expect(step * scale).toBeGreaterThanOrEqual(60);
      expect(step * scale).toBeLessThan(151);
    }),
  );
});
