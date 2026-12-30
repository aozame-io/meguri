/** Fonts from the web: what is read of a style sheet, what is fetched, and what a picture carries. */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { drawSvg } from '../src/draw/svg';
import { familyOf, guessed } from '../src/draw/text';
import {
  fontHostsFrom,
  fontRules,
  fontsOf,
  loadFonts,
  onFonts,
  partsIn,
  rangesIn,
} from '../src/draw/webFonts';
import { readDiagram, writeDiagram } from '../src/file/open';
import { cells, fileOf } from './samples';

setupDom();
const ends: (() => void)[] = [];
afterEach(() => {
  ends.splice(0).forEach((end) => {
    end();
  });
});

const SOURCE = 'https://fonts.example/css?family=Some+Font:400,700';
const drawn = (family: string, source = SOURCE, text = 'Hello') =>
  readDiagram(
    fileOf(
      cells(
        `<mxCell id="a" value="${text}" style="html=1;fontFamily=${family};fontSource=${encodeURIComponent(source)};" vertex="1" parent="1"><mxGeometry width="80" height="40" as="geometry"/></mxCell>`,
      ),
    ),
  );
const face = (name: string, range?: string): string =>
  `@font-face {\n font-family: 'Some Font';\n font-style: normal;\n font-weight: 700;\n src: url(https://files.example/${name}.woff2) format('woff2');${range === undefined ? '' : `\n unicode-range: ${range};`}\n}`;

/** A web with these files, and a browser that takes every font. */
function web(files: Readonly<Record<string, string>>): string[] {
  const asked: string[] = [];
  const answers = spyOn(globalThis, 'fetch').mockImplementation(((address: string) => {
    asked.push(address);
    const text = files[address];
    return Promise.resolve(new Response(text ?? '', { status: text === undefined ? 404 : 200 }));
  }) as typeof fetch);
  class Face {
    load = (): Promise<this> => Promise.resolve(this);
  }
  const before = globalThis.FontFace;
  Object.assign(globalThis, { FontFace: Face });
  Object.defineProperty(document, 'fonts', { value: new Set(), configurable: true });
  ends.push(() => {
    answers.mockRestore();
    Object.assign(globalThis, { FontFace: before });
  });
  return asked;
}

describe('a style sheet', () => {
  test('tells of its files, each with the letters in it', () => {
    expect(partsIn(`${face('one', 'U+0-FF, U+4??')}\n${face('two')}`)).toEqual([
      {
        url: 'https://files.example/one.woff2',
        weight: '700',
        style: 'normal',
        ranges: [
          [0, 255],
          [0x4_00, 0x4_ff],
        ],
      },
      {
        url: 'https://files.example/two.woff2',
        weight: '700',
        style: 'normal',
        ranges: undefined,
      },
    ]);
    expect(rangesIn('nothing')).toEqual([]);
  });
  test('gives none that anybody could change on the way', () => {
    expect(partsIn(face('one').replace('https:', 'http:'))).toEqual([]);
  });
});

test('only the files with the letters are fetched, once, and are in the picture', async () => {
  const [latin, kana] = ['one', 'two'].map((name) => `https://files.example/${name}.woff2`);
  const asked = web({
    [SOURCE]: `${face('one', 'U+20-7E')}${face('two', 'U+3040-30FF')}`,
    [latin ?? '']: 'latin',
    [kana ?? '']: 'kana',
  });
  const diagram = await drawn('Some Font');
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  let times = 0;
  ends.push(
    onFonts(() => {
      times += 1;
    }),
  );
  expect(drawSvg(diagram, { measure: guessed })).not.toContain('@font-face');
  expect(await loadFonts(fontsOf(diagram))).toEqual([]);
  expect(asked).toEqual([SOURCE, latin ?? '']);
  expect(times).toBe(1);
  expect(await loadFonts(fontsOf(diagram))).toEqual([]);
  expect(asked).toHaveLength(2);
  expect(times).toBe(1);
  expect(drawSvg(diagram, { measure: guessed })).toContain(
    `src:url(data:application/octet-stream;base64,${btoa('latin')})`,
  );
  // Another letter needs another file
  await loadFonts(fontsOf(await drawn('Some Font', SOURCE, 'かな')));
  expect(asked.at(-1)).toBe(kana ?? '');
  expect(fontRules(page)).not.toContain(btoa('kana'));
});
test('one that is not there is told of, and is asked for again', async () => {
  const asked = web({});
  const wanted = fontsOf(await drawn('Gone', 'https://fonts.example/gone.woff2'));
  expect(await loadFonts(wanted)).toEqual(['Gone']);
  expect(await loadFonts(wanted)).toEqual(['Gone']);
  expect(asked).toHaveLength(2);
});

describe('in a file', () => {
  test('the address is where diagrams.net has it', async () => {
    const diagram = await drawn('Some Font');
    const [thing] = diagram.pages[0]?.things.filter(({ kind }) => kind === 'shape') ?? [];
    expect(thing?.kind === 'shape' ? thing.textLook.fontSource : undefined).toBe(SOURCE);
    expect(writeDiagram(diagram)).toContain(`fontSource=${encodeURIComponent(SOURCE)}`);
  });
  test('any other address is none', async () => {
    expect(fontsOf(await drawn('Some Font', 'http://fonts.example/a.woff2'))).toEqual([]);
    expect(fontsOf(await drawn('Some Font', 'data:font/woff2,a'))).toEqual([]);
  });
});
test('a name with a word that begins with a number is put in quotes', () => {
  expect(familyOf('M PLUS 1p')).toBe("'M PLUS 1p', Arial, sans-serif");
  expect(familyOf('Times New Roman')).toBe('Times New Roman, Arial, sans-serif');
});
test('the sites that were allowed come back, and nothing else', () => {
  expect(fontHostsFrom('["a.example"]')).toEqual(['a.example']);
  expect(fontHostsFrom('{"a":1}')).toEqual([]);
  expect(fontHostsFrom('no')).toEqual([]);
  expect(fontHostsFrom(null)).toEqual([]);
});
