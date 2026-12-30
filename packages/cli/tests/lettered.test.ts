import { expect, test } from 'bun:test';

import { japaneseFont, plainFont } from '../src/fonts';
import { lettered } from '../src/lettered';

const svgOf = (inside: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Helvetica, Arial, sans-serif">${inside}</text></svg>`;

test('Latin letters beside Japanese ones look as they do alone', async () => {
  const { drawn, missing } = await lettered(svgOf('予約 API &amp; （S3）'));
  expect(drawn).toContain('<tspan font-family="Noto Sans JP">予約 </tspan>');
  expect(drawn).toContain('<tspan font-family="Arimo">API &amp; </tspan>');
  expect(missing).toEqual([]);
});

test('only what is needed is read', async () => {
  const { files } = await lettered(svgOf('API'));
  const plain = await plainFont();
  expect(files).toEqual([...plain.files]);
});

test('texts that are not drawn stay as they are', async () => {
  const svg = '<svg><style>.a{color:red}</style><title>予約</title></svg>';
  const { drawn } = await lettered(svg);
  expect(drawn).toBe(svg);
});

test('the fonts that come with the tool are read', async () => {
  const [plain, japanese] = await Promise.all([plainFont(), japaneseFont()]);
  expect([plain.family, japanese.family]).toEqual(['Arimo', 'Noto Sans JP']);
  expect([plain.has('A'), plain.has('漢'), japanese.has('漢')]).toEqual([true, false, true]);
});
