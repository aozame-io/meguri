/** The kinds of lines under letters: in pictures, in CSS, PowerPoint files and styles of texts. */
import { describe, expect, test } from 'bun:test';

import { ModeId, StyleId, sure } from '../src/brands';
import type { Mark } from '../src/canvas/marks';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { underline } from '../src/draw/underlines';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withTextLook } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { richOf, type Diagram, type Page, type RichText, type TextLook } from '../src/model';
import { lettersLines, UNDERLINES } from '../src/textFlow';
import { slideWith, shapeAt, sp } from './deckSamples';
import { thingId, thingIds } from './ids';
import { deck, box } from './pptxDeck';
import { called, only, slideOf } from './pptxFile';
import { drawing, get, made } from './stackSamples';

const holding = (change: Partial<TextLook>, text: RichText = richOf('hi')): Diagram => {
  const all = drawing([made(thingId('a'), [120, 60], { parent: thingId('layer'), text })]);
  return { ...all, pages: all.pages.map((page) => withTextLook(page, ['a'], change)) };
};
const pageOf = ({ pages: [page] }: Diagram): Page => {
  if (page === undefined) throw new Error('no page');
  return page;
};

describe('in a picture', () => {
  test('as CSS, a kind says something only where there is a line', () => {
    const none = { underline: false, strike: false };
    expect(lettersLines(none, { underlineAs: 'wavy' })).toBeUndefined();
    expect(lettersLines({ ...none, strike: true }, { underlineAs: 'wavy' })).toBe('line-through');
    expect(lettersLines({ ...none, underline: true }, {})).toBe('underline');
    expect(lettersLines({ ...none, underline: true }, { underlineAs: 'dotted' })).toBe(
      'underline dotted',
    );
  });
  const pathsIn = (diagram: Diagram): string[] =>
    [...drawSvg(diagram).matchAll(/<path [^>]*fill="none"[^>]*>/gu)].map(([one]) => one);
  test.each([...UNDERLINES])('%s is a shape, and no plain line is there', (underlineAs) => {
    const diagram = holding({ underline: true, underlineAs, color: '#123456' });
    expect(pathsIn(diagram)).toHaveLength(1);
    expect(pathsIn(diagram)[0]).toContain('stroke="#123456"');
    expect(drawSvg(diagram)).not.toContain('text-decoration');
  });
  test('a plain one is that of the letters', () => {
    const diagram = holding({ underline: true });
    expect(pathsIn(diagram)).toHaveLength(0);
    expect(drawSvg(diagram)).toContain('text-decoration="underline"');
  });
  test('the line through the letters stays a plain one', () => {
    const svg = drawSvg(holding({ underline: true, strike: true, underlineAs: 'wavy' }));
    expect(svg).toContain('text-decoration="line-through"');
  });
  test('one part of a text can have it alone, in its color and where it stands', () => {
    const text: RichText = [{ text: 'aaaa' }, { text: 'b', underline: true, color: '#ff0000' }];
    const [path = '', ...more] = pathsIn(holding({ underlineAs: 'dotted', align: 'left' }, text));
    expect(more).toEqual([]);
    expect(path).toContain('stroke="#ff0000"');
    expect(Number(/d="M([\d.]+)/u.exec(path)?.[1])).toBeGreaterThan(20);
  });
  test('each line of a text has its own', () => {
    const two = holding({ underline: true, underlineAs: 'double' }, richOf('one\ntwo'));
    expect(pathsIn(two)).toHaveLength(2);
  });
});

describe('the shape of it', () => {
  const drawn = (as: (typeof UNDERLINES)[number], width = 100): Mark['attrs'] =>
    underline({ underlineAs: as }, { x: 10, base: 50, width }, 20, '#ff0000').attrs;
  test('two lines stand below each other', () => {
    expect(drawn('double')['d']).toBe('M10 52H110M10 54.8H110');
    expect(drawn('double')['stroke-dasharray']).toBeUndefined();
  });
  test('dots are as long as they are thick, and dashes longer', () => {
    expect(drawn('dotted')).toMatchObject({ d: 'M10 52H110', 'stroke-dasharray': '1.4 1.4' });
    expect(drawn('dashed')).toMatchObject({ d: 'M10 52H110', 'stroke-dasharray': '4.2 2.8' });
  });
  test('waves go up and down, and end even where the letters do', () => {
    const steps = String(drawn('wavy', 40)['d']).split('q').slice(1);
    const numbers = steps.map((step) => step.split(' ').map(Number));
    expect(numbers).toHaveLength(6);
    expect(numbers.map(([, up = 0]) => Math.sign(up))).toEqual([-1, 1, -1, 1, -1, 1]);
    expect(numbers.reduce((sum, step) => sum + (step[2] ?? 0), 0)).toBeCloseTo(40, 0);
    // A short letter has a whole wave too
    expect(String(drawn('wavy', 2)['d']).match(/q/gu)).toHaveLength(2);
  });
});

describe('in other files', () => {
  test.each([
    ['double', 'dbl'],
    ['dotted', 'dotted'],
    ['dashed', 'dash'],
    ['wavy', 'wavy'],
    [undefined, 'sng'],
  ] as const)('%s in PowerPoint', async (underlineAs, name) => {
    const slide = await slideOf(
      deck((layer) => {
        const shape = box(thingId('a'), layer, { text: [{ text: 'Hi' }] });
        return [{ ...shape, textLook: { ...shape.textLook, underline: true, underlineAs } }];
      }),
    );
    expect(only(called(slide, 'a'), 'a:rPr').attrs['u']).toBe(name);
  });
  test.each([
    ['sng', undefined],
    ['heavy', undefined],
    ['dbl', 'double'],
    ['dottedHeavy', 'dotted'],
    ['dotDash', 'dashed'],
    ['dashLongHeavy', 'dashed'],
    ['wavyDbl', 'wavy'],
  ] as const)('%s from PowerPoint', async (name, underlineAs) => {
    const text = `<a:p><a:r><a:rPr u="${name}"/><a:t>Hi</a:t></a:r></a:p>`;
    const page = await slideWith(sp(2, { box: [10, 20, 200, 100], text }));
    const { textLook } = shapeAt(page, 's2');
    expect(textLook.underline).toBe(true);
    expect(textLook.underlineAs).toBe(underlineAs);
  });
});

describe('a style of a text', () => {
  const styled = () => {
    const editor = createEditor(
      drawing(
        ['a', 'b'].map((id) =>
          made(thingId(id), [80, 40], { parent: thingId('layer'), text: richOf(id) }),
        ),
      ),
      { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
    );
    const commands = createCommands(editor, {
      screen: () => ({ width: 800, height: 600 }),
      newText: () => 'Text',
      visit: () => undefined,
    });
    const change = { underline: true, underlineAs: 'wavy', letterCase: 'upper', paragraphGap: 9 };
    editor.edit((page) => withTextLook(page, ['a'], change as Partial<TextLook>));
    editor.select(thingIds('a'));
    commands.makeStyle('text', 'Loud');
    const id = commands.styles().texts[0]?.id ?? '';
    const look = (of: string): TextLook => get(editor.page(), of).textLook;
    return { editor, commands, id, look, change };
  };
  test('gives them to what goes by it, and takes them back', () => {
    const { editor, commands, id, look, change } = styled();
    editor.select(thingIds('b'));
    commands.applyStyle('text', sure(StyleId, id));
    expect(look('b')).toMatchObject(change);
    commands.changeTextStyle(id, { underlineAs: undefined, letterCase: undefined });
    expect([look('a').underlineAs, look('b').letterCase]).toEqual([undefined, undefined]);
    expect(look('b').paragraphGap).toBe(9);
    // Both still go by it
    expect(get(editor.page(), 'a').styled?.text).toBe(sure(StyleId, id));
  });
  test('is gone by no longer once one of them is another', () => {
    const { editor } = styled();
    editor.edit((page) => withTextLook(page, ['a'], { letterCase: 'lower' }));
    expect(get(editor.page(), 'a').styled).toBeUndefined();
  });
  test('stays as it is in files of both kinds, in every mode', async () => {
    const { editor, commands, id } = styled();
    commands.addMode('Dark');
    const mode = commands.styles().modes?.at(-1)?.id ?? sure(ModeId, '');
    commands.changeTextStyle(id, { underlineAs: 'dotted' });
    const kept = editor.diagram().styles?.texts ?? [];
    expect(kept[0]?.modes?.[mode]).toMatchObject({ underlineAs: 'dotted' });
    const all = await Promise.all(
      (['json', 'drawio'] as const).map((format) =>
        readDiagram(writeDiagram(editor.diagram(), format)),
      ),
    );
    all.forEach((diagram) => {
      expect(diagram.styles?.texts).toEqual(kept);
      expect(get(pageOf(diagram), 'a').styled?.text).toBe(sure(StyleId, id));
    });
  });
  test('it is as thick, as far below and of the color that is asked for', () => {
    const own = { underlineThick: 4, underlineBelow: 6, underlineColor: '#00ff00' } as const;
    expect(underline(own, { x: 10, base: 50, width: 100 }, 20, '#ff0000').attrs).toMatchObject({
      d: 'M10 58H110',
      stroke: '#00ff00',
      'stroke-width': 4,
    });
  });
});
