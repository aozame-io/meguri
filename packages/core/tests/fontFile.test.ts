import { expect, test } from 'bun:test';

import { drawHtml } from '../src/draw/html';
import { drawSvg } from '../src/draw/svg';
import { DiagramError } from '../src/file/error';
import { readDiagram, writeDiagram } from '../src/file/open';
import { fontFrom, quoted, withFonts, type FontFile } from '../src/fontFile';
import type { Diagram } from '../src/model';

const FONT: FontFile = {
  id: 'f',
  family: 'M PLUS 1p',
  weight: '400',
  italic: false,
  file: 'data:font/ttf;base64,AAEAAA==',
};
const drawing = async (family = FONT.family): Promise<Diagram> => {
  const page = {
    id: 'p',
    name: 'P',
    things: [
      { id: 'a', shape: 'rectangle', text: 'あ', box: [0, 0, 80, 40], textLook: { family } },
    ],
  };
  const read = await readDiagram(JSON.stringify({ type: 'meguri', version: 1, pages: [page] }));
  return { ...read, fonts: [FONT] };
};

test('the fonts stay in both forms of a file', async () => {
  const diagram = await drawing();
  await Promise.all(
    (['json', 'drawio'] as const).map(async (form) => {
      const again = await readDiagram(writeDiagram(diagram, form));
      expect(again.fonts).toEqual([FONT]);
    }),
  );
});

test('a font from elsewhere is refused', async () => {
  const file = {
    type: 'meguri',
    version: 1,
    fonts: [{ ...FONT, file: 'https://a.example/f.ttf' }],
  };
  const read = readDiagram(
    JSON.stringify({ ...file, pages: [{ id: 'p', name: 'P', things: [] }] }),
  );
  await expect(read).rejects.toThrow(DiagramError);
});

test('a picture has the fonts that its texts need, and only those', async () => {
  const [with1, without] = await Promise.all([drawing(), drawing('Georgia')]);
  expect(drawSvg(with1)).toContain("@font-face{font-family:'M PLUS 1p'");
  expect(drawSvg(with1)).toContain(`font-family="'M PLUS 1p', Arial, sans-serif"`);
  expect(drawSvg(with1, { fonts: false })).not.toContain('@font-face');
  expect(drawSvg(without)).not.toContain('@font-face');
  expect(drawHtml(with1, { embed: false }).split('@font-face')).toHaveLength(2);
});

test('names that are no plain words get quotes', () => {
  expect(['Yu Gothic', 'M PLUS 1p', '游ゴシック', 'Arial, serif'].map(quoted)).toEqual([
    'Yu Gothic',
    "'M PLUS 1p'",
    '游ゴシック',
    'Arial, serif',
  ]);
});

test('another file for the same look takes the place of the one before', () => {
  const bold = { ...FONT, id: 'b', weight: '700' };
  const newer = { ...FONT, id: 'n' };
  expect(withFonts([FONT, bold], [newer])).toEqual([newer, bold]);
});

test('what is no font is not taken', async () => {
  expect(await fontFrom(new Blob(['this is a text']))).toBeUndefined();
});
