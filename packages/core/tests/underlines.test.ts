/** The kinds of lines under letters: in pictures, on the graphics card, in CSS, PowerPoint files and styles of texts. */
import { describe, expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withTextLook } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { richOf, type Diagram, type Page, type RichText, type TextLook } from '../src/model';
import { drawLines } from '../src/painter/letterLines';
import { lettersLines, UNDERLINES } from '../src/textFlow';
import { slideWith, shapeAt, sp } from './deckSamples';
import { deck, box } from './pptxDeck';
import { called, only, slideOf } from './pptxFile';
import { drawing, get, made } from './stackSamples';

const holding = (change: Partial<TextLook>, text: RichText = richOf('hi')): Diagram => {
  const all = drawing([made('a', [120, 60], { parent: 'layer', text })]);
  return { ...all, pages: all.pages.map((page) => withTextLook(page, ['a'], change)) };
};
const pageOf = ({ pages: [page] }: Diagram): Page => {
  if (page === undefined) throw new Error('no page');
  return page;
};

describe('in a picture', () => {
  test('a kind says something only where there is a line', () => {
    const none = { underline: false, strike: false };
    expect(lettersLines(none, { underlineAs: 'wavy' })).toBeUndefined();
    expect(lettersLines({ ...none, strike: true }, { underlineAs: 'wavy' })).toBe('line-through');
    expect(lettersLines({ ...none, underline: true }, {})).toBe('underline');
    expect(lettersLines({ underline: true, strike: true }, { underlineAs: 'dotted' })).toBe(
      'underline line-through dotted',
    );
  });
  test.each([...UNDERLINES])('%s', (underlineAs) => {
    expect(drawSvg(holding({ underline: true, underlineAs }))).toContain(
      `text-decoration="underline ${underlineAs}"`,
    );
  });
  test('one part of a text can have it alone', () => {
    const text = [{ text: 'a ' }, { text: 'b', underline: true }];
    const svg = drawSvg(holding({ underlineAs: 'double' }, text));
    expect(svg.match(/text-decoration="[^"]*"/gu)).toEqual(['text-decoration="underline double"']);
  });
});

/** What a canvas was told, with numbers to a tenth. */
function told(lines: string, width = 100): string[] {
  const said: string[] = [];
  const note =
    (name: string) =>
    (...all: readonly unknown[]): void => {
      const numbers = all.flat().map((one) => (typeof one === 'number' ? one.toFixed(1) : ''));
      said.push(`${name} ${numbers.join(' ')}`.trim());
    };
  const names =
    'save restore beginPath rect clip moveTo lineTo quadraticCurveTo stroke setLineDash';
  const pen: object = Object.fromEntries(names.split(' ').map((name) => [name, note(name)]));
  drawLines(pen as CanvasRenderingContext2D, lines, { x: 10, base: 50, width }, 20);
  return said;
}
describe('on the graphics card', () => {
  test('a plain line is under the letters, and one through them above', () => {
    expect(told('underline')).toContain('moveTo 10.0 52.0');
    expect(told('underline')).toContain('lineTo 110.0 52.0');
    expect(told('line-through')).toContain('moveTo 10.0 43.8');
    expect(told('underline line-through').filter((one) => one === 'stroke')).toHaveLength(2);
    expect(told('')).toEqual([]);
  });
  test('two lines stand below each other', () => {
    expect(told('underline double').filter((one) => one.startsWith('moveTo'))).toEqual([
      'moveTo 10.0 52.0',
      'moveTo 10.0 54.8',
    ]);
  });
  test('dots are as long as they are thick, and dashes longer, and both end with the line', () => {
    expect(told('underline dotted')[0]).toBe('setLineDash 1.4 1.4');
    expect(told('underline dashed')[0]).toBe('setLineDash 4.2 2.8');
    expect(told('underline dotted').at(-1)).toBe('setLineDash');
  });
  test('waves go up and down, to the end of the letters and not over it', () => {
    const all = told('underline wavy', 24);
    expect(all).toContain('rect 10.0 33.4 24.0 40.0');
    const waves = all.filter((one) => one.startsWith('quadraticCurveTo'));
    expect(waves).toHaveLength(4);
    const ups = waves.map((one) => Number(one.split(' ')[2]) - 53.4);
    expect(ups.map(Math.sign)).toEqual([-1, 1, -1, 1]);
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
        const shape = box('a', layer, { text: [{ text: 'Hi' }] });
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
      drawing(['a', 'b'].map((id) => made(id, [80, 40], { parent: 'layer', text: richOf(id) }))),
      { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
    );
    const commands = createCommands(editor, {
      screen: () => ({ width: 800, height: 600 }),
      newText: () => 'Text',
      visit: () => undefined,
    });
    const change = { underline: true, underlineAs: 'wavy', letterCase: 'upper', paragraphGap: 9 };
    editor.edit((page) => withTextLook(page, ['a'], change as Partial<TextLook>));
    editor.select(['a']);
    commands.makeStyle('text', 'Loud');
    const id = commands.styles().texts[0]?.id ?? '';
    const look = (of: string): TextLook => get(editor.page(), of).textLook;
    return { editor, commands, id, look, change };
  };
  test('gives them to what goes by it, and takes them back', () => {
    const { editor, commands, id, look, change } = styled();
    editor.select(['b']);
    commands.applyStyle('text', id);
    expect(look('b')).toMatchObject(change);
    commands.changeTextStyle(id, { underlineAs: undefined, letterCase: undefined });
    expect([look('a').underlineAs, look('b').letterCase]).toEqual([undefined, undefined]);
    expect(look('b').paragraphGap).toBe(9);
    // Both still go by it
    expect(get(editor.page(), 'a').styled?.text).toBe(id);
  });
  test('is gone by no longer once one of them is another', () => {
    const { editor } = styled();
    editor.edit((page) => withTextLook(page, ['a'], { letterCase: 'lower' }));
    expect(get(editor.page(), 'a').styled).toBeUndefined();
  });
  test('stays as it is in files of both kinds, in every mode', async () => {
    const { editor, commands, id } = styled();
    commands.addMode('Dark');
    const mode = commands.styles().modes?.at(-1)?.id ?? '';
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
      expect(get(pageOf(diagram), 'a').styled?.text).toBe(id);
    });
  });
});
