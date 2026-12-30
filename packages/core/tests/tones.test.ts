/** How light and how colorful a picture is shown: the numbers, the drawing, the files, the CSS and the edits. */
import { describe, expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withLook } from '../src/editor/edits';
import { EFFECTS } from '../src/effects';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Diagram, Shape } from '../src/model';
import { writeThing } from '../src/painter/flat';
import type { Stamped } from '../src/painter/stamped';
import { matrixFor, soundTone, toned, toneRule, type Tone } from '../src/tone';
import { thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

/** What a dot of that color becomes. */
const seen = (tone: Tone, color: readonly number[] = [200, 100, 40, 255]): number[] => {
  const dots = new Uint8ClampedArray(color);
  toned(dots, matrixFor(tone));
  return [...dots];
};
const read = (style: string, id = 'a'): Promise<Diagram> =>
  readDrawio(
    fileOf(
      cells(
        vertex(
          id,
          '',
          `shape=image;${style}image=data:image/png,ZG90cw==;`,
          'x="0" y="0" width="200" height="100"',
        ) + vertex('box', '', '', 'x="300" y="0" width="200" height="100"'),
      ),
    ),
  );
const shapeOf = ({ pages: [page] }: Diagram, id = 'a'): Shape => {
  const found = page?.things.find((thing) => thing.id === id);
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
};
const open = async (style = '') => {
  const editor = createEditor(await read(style), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.select(thingIds('a'));
  return { editor, commands, shape: (id?: string) => shapeOf(editor.diagram(), id) };
};

describe('the numbers', () => {
  test('nothing changes without a tone, and none is left where nothing changes', () => {
    expect(matrixFor({})).toEqual([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]);
    expect(seen({})).toEqual([200, 100, 40, 255]);
    expect(soundTone({})).toBeUndefined();
    expect(soundTone({ light: 0, warm: 0.0001 })).toBeUndefined();
  });
  test('they stay between -1 and 1', () => {
    expect(soundTone({ light: 5, contrast: -7, color: Number.NaN, warm: 0.12345 })).toEqual({
      light: 1,
      contrast: -1,
      warm: 0.123,
    });
  });
  test('light makes all of it so many times as light', () => {
    expect(seen({ light: -1 })).toEqual([100, 50, 20, 255]);
    expect(seen({ light: 1 })).toEqual([255, 200, 80, 255]);
  });
  test('contrast takes it away from gray or to it', () => {
    expect(seen({ contrast: -1 })).toEqual([128, 128, 128, 255]);
    expect(seen({ contrast: 1 })).toEqual([255, 72, 0, 255]);
  });
  test('without color there is only gray, and gray never gets a color', () => {
    const [red, green, blue] = seen({ color: -1 });
    expect([green, blue]).toEqual([red, red]);
    expect(seen({ color: 1 }, [90, 90, 90, 255])).toEqual([90, 90, 90, 255]);
    const [more = 0, , less = 0] = seen({ color: 0.2 });
    expect(more).toBeGreaterThan(200);
    expect(less).toBeLessThan(40);
  });
  test('warm has more red and less blue, and cold the other way round', () => {
    expect(seen({ warm: 1 }, [100, 100, 100, 255])).toEqual([125, 100, 75, 255]);
    expect(seen({ warm: -1 }, [100, 100, 100, 255])).toEqual([75, 100, 125, 255]);
  });
  test('what shines through goes on doing so', () => {
    expect(seen({ light: 1, contrast: 1 }, [10, 20, 30, 77]).at(-1)).toBe(77);
  });
});

describe('the drawing', () => {
  test('has a filter around the picture, inside of what is cut off', async () => {
    const svg = drawSvg(await read('meguriTone=color -1;clipPath=inset(0% 50% 0% 0%);'));
    const [filter] =
      /<svg width="200" height="100"><g filter="url\(#(?<id>[^)]*)\)"><filter id="\k<id>"[^>]*sRGB"><feColorMatrix type="matrix" values="[^"]*"\/><\/filter><image/u.exec(
        svg,
      ) ?? [''];
    expect(filter).not.toBe('');
  });
  test('has none for a picture as it is', async () => {
    expect(drawSvg(await read(''))).not.toContain('feColorMatrix');
  });
  test('tells the graphics card the same numbers', async () => {
    const { editor } = await open('meguriTone=light 0.5 warm -0.2;');
    const stamps: Stamped[] = [];
    editor.scene().marks.forEach((of, i) => {
      writeThing({ numbers: [], texts: [] }, i, of, {
        isDark: false,
        stamp: (_, stamped) => stamps.push(stamped),
      });
    });
    const tones = stamps.flatMap((one) => (one.kind === 'image' ? [one.tone] : []));
    expect(tones).toEqual([matrixFor({ light: 0.5, warm: -0.2 })]);
  });
});

describe('files', () => {
  test('of both kinds keep it', async () => {
    const { commands, editor } = await open();
    commands.tonePicture({ light: 0.25, color: -0.5 });
    const files = (['json', 'drawio'] as const).map((form) => writeDiagram(editor.diagram(), form));
    expect(files[1]).toContain('meguriTone=light 0.25 color -0.5');
    const all = await Promise.all(files.map((file) => readDiagram(file)));
    all.forEach((again) => {
      expect(shapeOf(again).tone).toEqual({ light: 0.25, color: -0.5 });
    });
  });
  test.each([
    ['', undefined],
    ['loud 3', undefined],
    ['light', undefined],
    ['light much', undefined],
    ['light 9 color  -0.5', { light: 1, color: -0.5 }],
  ])('%j is read as far as it makes sense', async (written, tone) => {
    expect(shapeOf(await read(`meguriTone=${written};`)).tone).toEqual(tone as Tone | undefined);
  });
});

describe('edits', () => {
  test('each way is set by itself, and all go back together', async () => {
    const { commands, shape } = await open();
    commands.tonePicture({ light: 0.4 });
    commands.tonePicture({ contrast: 0.2 });
    expect(shape().tone).toEqual({ light: 0.4, contrast: 0.2 });
    commands.tonePicture({ light: 0 });
    expect(shape().tone).toEqual({ contrast: 0.2 });
    commands.tonePicture(undefined);
    expect(shape().tone).toBeUndefined();
  });
  test('one field is one step to undo, and another shape has no tone', async () => {
    const { commands, editor, shape } = await open();
    editor.select(thingIds('a', 'box'));
    [0.1, 0.2, 0.3].forEach((light) => {
      commands.tonePicture({ light });
    });
    expect(shape('box').tone).toBeUndefined();
    editor.undo();
    expect(shape().tone).toBeUndefined();
  });
  test('the CSS says it, beside a blur', async () => {
    const { commands, editor } = await open();
    commands.tonePicture({ light: 1, color: -0.25, warm: 1 });
    expect(commands.read()?.css).toContain('filter: brightness(2) saturate(0.75);');
    editor.edit((page) => withLook(page, ['a'], { effects: [EFFECTS.blur] }));
    expect(commands.read()?.css).toContain('filter: brightness(2) saturate(0.75) blur(');
    expect(toneRule({ warm: 1 })).toBeUndefined();
  });
});
