/** The fonts that the letters of a drawing need, as there is no browser that finds them: ours, and those of the computer. */
import { readdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

import { ownFont, type OwnFont } from './packed';

const FOLDERS = [
  '/usr/share/fonts',
  '/usr/local/share/fonts',
  join(homedir(), '.fonts'),
  join(homedir(), '.local/share/fonts'),
  '/System/Library/Fonts',
  '/Library/Fonts',
  String.raw`C:\Windows\Fonts`,
];
/** Those with many letters first, in a look that goes with the others. */
const MANY = [
  /Noto.*CJK.*Regular/iu,
  /Hiragino.*W3/iu,
  /YuGoth/iu,
  /AppleSDGothic|malgun/iu,
  /wqy|gothic/iu,
  /Regular/iu,
];
/** Names of a font that a computer has under another one. They are as wide, or look about the same. */
const ALIKE: Readonly<Record<string, readonly RegExp[]>> = {
  'courier new': [/^cour(?:ier ?new)?(?:bd|i|bi)?\./iu, /^LiberationMono/iu, /^DejaVuSansMono/iu],
  monospace: [/^LiberationMono/iu, /^DejaVuSansMono/iu, /^Menlo/iu, /^consola/iu, /^cour/iu],
  'times new roman': [/^times/iu, /^LiberationSerif/iu, /^DejaVuSerif/iu],
  georgia: [/^georgia/iu, /^DejaVuSerif/iu, /^LiberationSerif/iu],
  serif: [/^times/iu, /^LiberationSerif/iu, /^DejaVuSerif/iu],
  verdana: [/^verdana/iu, /^DejaVuSans(?:-|\.)/iu],
};

async function filesIn(folder: string): Promise<string[]> {
  try {
    const names = await readdir(folder, { recursive: true });
    return names
      .filter((name) => /\.(?:ttf|otf|ttc)$/iu.test(name))
      .map((name) => join(folder, name));
  } catch {
    return [];
  }
}
const rank = (file: string, order: readonly RegExp[]): number => {
  const at = order.findIndex((one) => one.test(file));
  return at === -1 ? order.length : at;
};

const count = (length: number): number[] => Array.from({ length }, (_, i) => i);

type Reaches = readonly (readonly [from: number, to: number])[];
type Table = { readonly view: DataView; readonly at: number };
/** Of several fonts in one file, the first. */
function tableOf(bytes: Uint8Array, name: string): Table | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = view.getUint32(0) === 0x74_74_63_66 ? view.getUint32(12) : 0;
  const found = count(view.getUint16(start + 4))
    .map((i) => start + 12 + i * 16)
    .find((at) => String.fromCodePoint(...bytes.subarray(at, at + 4)) === name);
  return found === undefined ? undefined : { view, at: view.getUint32(found + 8) };
}
/** Which letters a font has, as its table `cmap` tells it. */
function lettersOf(bytes: Uint8Array): Reaches {
  const table = tableOf(bytes, 'cmap');
  if (table === undefined) return [];
  const { view, at: cmap } = table;
  return count(view.getUint16(cmap + 2)).flatMap((i): [number, number][] => {
    const at = cmap + view.getUint32(cmap + 8 + i * 8);
    const format = view.getUint16(at);
    if (format === 12)
      return count(view.getUint32(at + 12)).map((group) => {
        const from = at + 16 + group * 12;
        return [view.getUint32(from), view.getUint32(from + 4)];
      });
    if (format !== 4) return [];
    const twice = view.getUint16(at + 6);
    return count(twice / 2).map((one) => [
      view.getUint16(at + 16 + twice + one * 2),
      view.getUint16(at + 14 + one * 2),
    ]);
  });
}
/** The name by which an SVG file asks for it. */
function familyOf(bytes: Uint8Array): string | undefined {
  const table = tableOf(bytes, 'name');
  if (table === undefined) return undefined;
  const { view, at } = table;
  const letters = at + view.getUint16(at + 4);
  const names = count(view.getUint16(at + 2)).flatMap((i) => {
    const [platform, , language, id, length, from] = count(6).map((n) =>
      view.getUint16(at + 6 + i * 12 + n * 2),
    );
    // In English, as Windows writes it
    if (platform !== 3 || language !== 0x4_09 || length === undefined || from === undefined)
      return [];
    const text = count(length / 2).map((n) => view.getUint16(letters + from + n * 2));
    return [{ id, text: String.fromCodePoint(...text) }];
  });
  return (names.find(({ id }) => id === 16) ?? names.find(({ id }) => id === 1))?.text;
}

export type Font = {
  readonly family: string;
  /** Regular, bold and so on. */
  readonly files: readonly Uint8Array[];
  readonly has: (letter: string) => boolean;
};
/** Nothing where the files cannot be read. */
function fontOf(files: readonly Uint8Array[]): Font | undefined {
  const [first] = files;
  if (first === undefined) return undefined;
  try {
    const [family, reaches] = [familyOf(first), lettersOf(first)];
    if (family === undefined) return undefined;
    const has = (letter: string): boolean => {
      const code = letter.codePointAt(0) ?? 0;
      return reaches.some(([from, to]) => code >= from && code <= to);
    };
    return { family, files, has };
  } catch {
    return undefined;
  }
}

/** Those that come with the tool, so that a picture is the same on every computer. */
const own = async (name: OwnFont): Promise<Font> => {
  const font = fontOf(await ownFont(name));
  if (font === undefined) throw new Error(`the font ${name} is damaged`);
  return font;
};
/** Is as wide as Arial and Helvetica, letter by letter. */
export const plainFont = (): Promise<Font> => own('arimo');
export const japaneseFont = (): Promise<Font> => own('noto-sans-jp');

const bytesOf = async (file: string) => new Uint8Array(await readFile(file));
async function everyFile(): Promise<string[]> {
  const found = await Promise.all(FOLDERS.map(filesIn));
  // Folders are read in any order
  return found.flat().toSorted();
}

const PLAIN = /^(?:arial|arimo|helvetica|helvetica neue|liberation sans|sans-serif)$/iu;
const plain = (text: string): string => text.toLowerCase().replaceAll(/[\s_-]/gu, '');
/** The upright one of a family says which letters there are. */
const upright = (file: string): number => (/-?Regular\./iu.test(file) ? 0 : 1);
/** Signs that no usual font has may be in the last. */
const isLast = (file: string): number => (/unifont/iu.test(file) ? 1 : 0);

/** Of the fonts that a text asks for, the first that is here. */
export async function fontNamed(names: readonly string[]): Promise<Font | undefined> {
  const [name, ...others] = names;
  if (name === undefined || PLAIN.test(name)) return undefined;
  if (/^noto sans (?:cjk )?jp$/iu.test(name)) return japaneseFont();
  const all = await everyFile();
  const isNamed = (file: string): boolean =>
    plain(basename(file).replace(/(?:-[a-z]+)?\.\w+$/iu, '')) === plain(name);
  const ways = [
    isNamed,
    ...(ALIKE[name.toLowerCase()] ?? []).map((way) => (file: string) => way.test(basename(file))),
  ];
  const files = ways.map((way) => all.filter(way)).find((found) => found.length > 0) ?? [];
  const usual = files.filter(
    (file) =>
      /-(?:Regular|Bold|Italic|BoldItalic|Oblique|BoldOblique)\./iu.test(file) ||
      !basename(file).includes('-'),
  );
  const read = await Promise.all(usual.toSorted((a, b) => upright(a) - upright(b)).map(bytesOf));
  return fontOf(read) ?? fontNamed(others);
}

/** Fonts of the computer for letters that ours do not have, such as those of Korean. */
export async function fontsWith(letters: readonly string[]): Promise<readonly Font[]> {
  if (letters.length === 0) return [];
  const all = await everyFile();
  const usual = all.filter(
    (file) => !/Italic|Oblique|Emoji|Bold|Black|Light|Thin|Mono/iu.test(basename(file)),
  );
  const files = usual.toSorted((a, b) => isLast(a) - isLast(b) || rank(a, MANY) - rank(b, MANY));
  const found: Font[] = [];
  let left = letters;
  // oxlint-disable-next-line no-restricted-syntax -- fonts are large: they are read one by one, and no more than are needed
  for (const file of files) {
    if (left.length === 0) break;
    // oxlint-disable-next-line no-await-in-loop -- as above
    const font = fontOf([await bytesOf(file)]);
    if (font === undefined || !left.some(font.has)) continue;
    left = left.filter((letter) => !font.has(letter));
    found.push(font);
  }
  return found;
}
