/** What build.ts puts into the tool: made small, and as text. */
import { promisify } from 'node:util';
import { brotliDecompress } from 'node:zlib';

declare const RESVG: string;
declare const PAGE: string;
declare const ICON: string;
/** As JSON: the files of each font, by its name. */
declare const FONTS: string;

/** The fonts that come with the tool, and their files: the upright one first. */
export const OWN_FONTS = {
  arimo: ['400Regular', '700Bold', '400Regular_Italic', '700Bold_Italic'].map(
    (look) => `@expo-google-fonts/arimo/${look}/Arimo_${look}.ttf`,
  ),
  'noto-sans-jp': ['400Regular', '700Bold'].map(
    (look) => `@expo-google-fonts/noto-sans-jp/${look}/NotoSansJP_${look}.ttf`,
  ),
} as const;
export type OwnFont = keyof typeof OWN_FONTS;

const unpacked = async (text: string): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await promisify(brotliDecompress)(Buffer.from(text, 'base64')));

/** The page of `packages/page` that shows a drawing, with none in it. It is there only once the tool is built. */
export const emptyPage = async (): Promise<string> =>
  new TextDecoder().decode(await unpacked(PAGE));
/** What an app of drawings looks like among others, when it has no icon of its own. */
export const appIcon = (): Promise<Uint8Array> => unpacked(ICON);
/** The program that draws PNG files. From the sources it is read from where it is installed. */
export async function resvgProgram(): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof RESVG === 'string') return unpacked(RESVG);
  const { readFile } = await import('node:fs/promises');
  return new Uint8Array(
    await readFile(new URL(import.meta.resolve('@resvg/resvg-wasm/index_bg.wasm'))),
  );
}
/** One font, only when a picture needs it. From the sources it has all of its letters: see build.ts. */
export async function ownFont(name: OwnFont): Promise<readonly Uint8Array[]> {
  if (typeof FONTS === 'string') {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- build.ts wrote it into this same file
    const files = JSON.parse(FONTS) as Readonly<Record<OwnFont, readonly string[]>>;
    return Promise.all(files[name].map(unpacked));
  }
  const { readFile } = await import('node:fs/promises');
  return Promise.all(
    OWN_FONTS[name].map(
      async (file) => new Uint8Array(await readFile(new URL(import.meta.resolve(file)))),
    ),
  );
}
