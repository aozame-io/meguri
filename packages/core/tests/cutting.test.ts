/** Fonts with only the letters that a drawing writes in them. */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

import { bytesOf } from '../src/bytes';
import { cutFonts } from '../src/cutting/cutting';
import { HARFBUZZ } from '../src/cutting/harfbuzz';
import { lettersIn, lettersMissing } from '../src/cutting/letters';
import { readDiagram, writeDiagram } from '../src/file/open';
import { fontAddress, fontFrom, fontRights, fontTable, type FontFile } from '../src/fontFile';
import type { Diagram } from '../src/model';

const FONT = '@expo-google-fonts/arimo/400Regular/Arimo_400Regular.ttf';
const read = await fontFrom(Bun.file(await Bun.resolve(FONT, join(import.meta.dir, '../../cli'))));
if (read === undefined) throw new Error('no font to try');
const whole: FontFile = read;
const { family } = whole;
const bytesIn = ({ file }: FontFile): Uint8Array => bytesOf(file.slice(file.indexOf(',') + 1));
/** The same font, whose maker says something else about it. */
function saying(signs: number): FontFile {
  const bytes = bytesIn(whole);
  const table = fontTable(bytes, 'OS/2');
  table?.view.setUint16(table.at + 8, signs);
  return { ...whole, file: fontAddress(bytes) };
}
const drawing = async (text: unknown, look: object, font: FontFile): Promise<Diagram> => {
  const things = [
    { id: 'a', text, textLook: look },
    { id: 'b', text: 'Other XYZ', textLook: { family: 'Georgia' } },
  ];
  const told = { type: 'meguri', version: 1, pages: [{ id: 'p', name: 'P', things }] };
  return { ...(await readDiagram(JSON.stringify(told))), fonts: [font] };
};

test('the program is that of the package', async () => {
  const program = await Bun.resolve('harfbuzzjs/dist/harfbuzz-subset.wasm', import.meta.dir);
  expect(
    Buffer.from(Bun.gunzipSync(bytesOf(HARFBUZZ))).equals(await Bun.file(program).bytes()),
  ).toBe(true);
});

test('only the letters in the font stay, and a file keeps which', async () => {
  const diagram = await drawing('Tea', { family }, whole);
  const cut = await cutFonts(diagram);
  const [font] = cut.diagram.fonts ?? [];
  if (font === undefined) throw new Error('no font');
  expect([cut.whole, cut.left]).toEqual([[], []]);
  expect(font.file.length).toBeLessThan(whole.file.length / 10);
  expect(font.letters).toContain('T');
  expect(font.letters).not.toContain('X');
  const again = await readDiagram(writeDiagram(cut.diagram));
  expect(again.fonts).toEqual([font]);
  // What is typed there later is told of
  expect(lettersMissing(await drawing('Tea box', { family }, font), font)).toBe('BOXbox');
  // Cut once more, it has no more than before
  const more = await cutFonts(await drawing('Tax', { family }, font));
  expect(more.diagram.fonts?.[0]?.letters).not.toContain('x');
});

test('a piece of a text in another font counts by itself', async () => {
  const diagram = await drawing(
    [{ text: 'No ' }, { text: 'go', family }],
    { family: 'Georgia' },
    whole,
  );
  expect(lettersIn(diagram, family).letters).toMatch(/G.*O.*g.*o/u);
  expect(lettersIn(diagram, family).letters).not.toContain('N');
});

test('what the maker of a font wants is kept', async () => {
  const [barred, asItIs, free] = [saying(0b10), saying(0x1_00), saying(0b1000)];
  expect([barred, asItIs, free].map(fontRights)).toEqual(['none', 'whole', 'cut']);
  const without = await cutFonts(await drawing('Tea', { family }, barred));
  expect([without.diagram.fonts, without.left]).toEqual([undefined, [family]]);
  const kept = await cutFonts(await drawing('Tea', { family }, asItIs));
  expect([kept.diagram.fonts, kept.whole]).toEqual([[asItIs], [family]]);
});

test('a font that no text is in does not go along', async () => {
  const { diagram, left } = await cutFonts(await drawing('Tea', { family: 'Georgia' }, whole));
  expect([diagram.fonts, left]).toEqual([undefined, []]);
});
