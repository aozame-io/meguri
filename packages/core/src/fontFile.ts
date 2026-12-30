/** Files of fonts that a drawing brings along, so that its letters are the same for whoever opens it. */
import { base64Of, bytesOf } from './bytes';
import { newId } from './id';
import { MOST } from './outside';

export type FontFile = {
  readonly id: string;
  /** The name that the texts ask for. */
  readonly family: string;
  /** How bold it is, or from where to where one with an axis for it goes, such as `100 900`. */
  readonly weight: string;
  readonly italic: boolean;
  /** The file, as a `data:` address. */
  readonly file: string;
  /** The letters that are in it, where it came with a part of them only. */
  readonly letters?: string | undefined;
};

/** The largest file, in bytes. One with all Japanese letters has about 10 MB. */
const LARGEST_FONT = 30_000_000;
const KINDS: Readonly<Record<string, string>> = {
  '0,1,0,0': 'ttf',
  true: 'ttf',
  OTTO: 'otf',
  wOFF: 'woff',
  wOF2: 'woff2',
};
/** A name that can stand in a style sheet between quotes, whoever wrote it. */
export const isFamily = (name: string): boolean =>
  name.trim() !== '' && name.length < 200 && !/["'\\<>{};,&\p{C}]/u.test(name);
export const isWeight = (weight: string): boolean => /^\d{1,4}(?: \d{1,4})?$/u.test(weight);
export const isFontAddress = (file: string): boolean =>
  file.length <= MOST.file && /^data:font\/(?:ttf|otf|woff2?);base64,[\w+/]+=*$/u.test(file);

const count = (length: number): number[] => Array.from({ length }, (_, i) => i);
type Table = { readonly view: DataView; readonly at: number };
/** Of several fonts in one file, the first. */
export function fontTable(bytes: Uint8Array, name: string): Table | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = view.getUint32(0) === 0x74_74_63_66 ? view.getUint32(12) : 0;
  const found = count(view.getUint16(start + 4))
    .map((i) => start + 12 + i * 16)
    .find((at) => String.fromCodePoint(...bytes.subarray(at, at + 4)) === name);
  return found === undefined ? undefined : { view, at: view.getUint32(found + 8) };
}
/** The name by which a style sheet asks for it: in English, as Windows writes it. */
export function fontFamily(bytes: Uint8Array): string | undefined {
  const table = fontTable(bytes, 'name');
  if (table === undefined) return undefined;
  const { view, at } = table;
  const letters = at + view.getUint16(at + 4);
  const names = count(view.getUint16(at + 2)).flatMap((i) => {
    const [platform, , language, id, length = 0, from = 0] = count(6).map((n) =>
      view.getUint16(at + 6 + i * 12 + n * 2),
    );
    if (platform !== 3 || language !== 0x4_09 || (id !== 1 && id !== 16)) return [];
    const codes = count(length / 2).map((n) => view.getUint16(letters + from + n * 2));
    return [{ id, text: new TextDecoder('utf-16').decode(Uint16Array.from(codes)) }];
  });
  return (names.find(({ id }) => id === 16) ?? names[0])?.text;
}
/** From where to where the axis for the weight goes, where the font has one. */
function weightAxis(bytes: Uint8Array): string | undefined {
  const table = fontTable(bytes, 'fvar');
  if (table === undefined) return undefined;
  const { view, at } = table;
  const [first, size] = [at + view.getUint16(at + 4), view.getUint16(at + 10)];
  const axis = count(view.getUint16(at + 8))
    .map((i) => first + i * size)
    .find((one) => view.getUint32(one) === 0x77_67_68_74);
  if (axis === undefined) return undefined;
  return `${String(view.getInt16(axis + 4))} ${String(view.getInt16(axis + 12))}`;
}

const inFile = ({ file }: FontFile): Uint8Array<ArrayBuffer> =>
  bytesOf(file.slice(file.indexOf(',') + 1));
export type FontRights = 'cut' | 'whole' | 'none';
const rights = new WeakMap<FontFile, FontRights>();
/**
 * What its maker lets others do with it, as the file says: give it on with some of its letters, only as it is, or not at all. One
 * that is packed for the web does not say, and stays as it is.
 */
export function fontRights(font: FontFile): FontRights {
  const known = rights.get(font);
  if (known !== undefined) return known;
  const read = (): FontRights => {
    if (!/^data:font\/(?:ttf|otf);/u.test(font.file)) return 'whole';
    try {
      const table = fontTable(inFile(font), 'OS/2');
      if (table === undefined) return 'cut';
      const signs = table.view.getUint16(table.at + 8);
      // Of several signs, the one that allows the most counts. The next says that only pictures of its letters may go along
      if ((signs & 0b1110) === 0b10 || (signs & 0x2_00) !== 0) return 'none';
      return (signs & 0x1_00) === 0 ? 'cut' : 'whole';
    } catch {
      return 'whole';
    }
  };
  const found = read();
  rights.set(font, found);
  return found;
}
/** The address of a font that was made here. */
export const fontAddress = (bytes: Uint8Array): string =>
  `data:font/${bytes[0] === 0x4f ? 'otf' : 'ttf'};base64,${base64Of(bytes)}`;

const WEIGHTS: readonly (readonly [RegExp, number])[] = [
  [/thin|hairline/iu, 100],
  [/(?:extra|ultra)[ _-]?light/iu, 200],
  [/light/iu, 300],
  [/medium/iu, 500],
  [/(?:semi|demi)[ _-]?bold/iu, 600],
  [/(?:extra|ultra)[ _-]?bold/iu, 800],
  [/black|heavy/iu, 900],
  [/bold/iu, 700],
];
const LOOK =
  /[ _-]+(?:(?:extra|ultra|semi|demi)[ _-]?)?(?:thin|hairline|light|regular|normal|medium|bold|black|heavy|italic|oblique|variablefont.*|latin.*|japanese.*|\d00)$/iu;
/** The name without what it says of the look. */
const bareName = (name: string): string => {
  const bare = name.replace(LOOK, '');
  return bare === name || bare === '' ? name : bareName(bare);
};
/** What a file says of itself, or else its name: one for the web is packed, and nothing can be read in it. */
function told(bytes: Uint8Array, name: string): Pick<FontFile, 'family' | 'weight' | 'italic'> {
  const bare = name.replace(/\.\w+$/u, '');
  const named = {
    family: bareName(bare)
      .replaceAll(/[_\s]+/gu, ' ')
      .trim(),
    weight: String(WEIGHTS.find(([look]) => look.test(bare))?.[1] ?? 400),
    italic: /italic|oblique/iu.test(bare),
  };
  try {
    const about = fontTable(bytes, 'OS/2');
    if (about === undefined) return named;
    const { view, at } = about;
    return {
      family: fontFamily(bytes) ?? named.family,
      weight: weightAxis(bytes) ?? String(Math.max(1, Math.min(1000, view.getUint16(at + 4)))),
      italic: view.getUint16(at + 62) % 2 === 1,
    };
  } catch {
    return named;
  }
}

/** `family`: under which name, where the file does not have to say it. Nothing for a file that is no font, or too large. */
export async function fontFrom(
  file: Blob & { readonly name?: string },
  family?: string,
): Promise<FontFile | undefined> {
  if (file.size > LARGEST_FONT || file.size < 12) return undefined;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const first = bytes.subarray(0, 4);
  const kind = KINDS[first.join(',')] ?? KINDS[String.fromCodePoint(...first)];
  if (kind === undefined) return undefined;
  const about = told(bytes, file.name ?? '');
  const named = (family ?? about.family).replaceAll(/["'\\<>{};,&\p{C}]/gu, ' ').trim();
  if (!isFamily(named)) return undefined;
  return {
    ...about,
    id: newId(),
    family: named,
    file: `data:font/${kind};base64,${base64Of(bytes)}`,
  };
}

/** The fonts with more of them. One with the same name and look takes the place of the one before. */
export function withFonts(
  before: readonly FontFile[],
  more: readonly FontFile[],
): readonly FontFile[] {
  const keyOf = ({ family, weight, italic }: FontFile): string =>
    `${family.toLowerCase()}\n${weight}\n${String(italic)}`;
  const known = new Map([...before, ...more].map((font) => [keyOf(font), font]));
  return [...known.values()];
}
/** What a style sheet says of a font, for a file of its own or in the page. */
export const fontFace = ({ family, weight, italic, file }: FontFile, address = file): string =>
  `@font-face{font-family:'${family}';font-weight:${weight};font-style:${italic ? 'italic' : 'normal'};src:url(${address})}`;
/** Those whose names are in the text of a picture. */
export const fontsIn = (
  text: string,
  fonts: readonly FontFile[] | undefined = [],
): readonly FontFile[] => {
  const all = text.toLowerCase();
  return fonts.filter(({ family }) => all.includes(family.toLowerCase()));
};

/** A name that is no plain word, such as “M PLUS 1p”, needs quotes: without them the browser hears none of the names. */
export const quoted = (family: string): string =>
  family
    .split(',')
    .map((name) =>
      /["']/u.test(name) ||
      /^\s*(?:-?[a-z_\u0080-\uFFFF][\w\u0080-\uFFFF-]*(?:\s+|$))+$/iu.test(name)
        ? name
        : `'${name.replaceAll('\\', '').trim()}'`,
    )
    .join(',');
