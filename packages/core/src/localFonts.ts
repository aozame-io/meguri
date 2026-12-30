/** The fonts of the computer, where the browser tells them once it is allowed to: at first only those made from Chromium. */
import { array, check, custom, maxLength, object, pipe, safeParse, string } from 'valibot';

import { type FontFile, fontFrom } from './fontFile';

const NAME = pipe(string(), maxLength(200));
/** So many a computer has at most: some have thousands. */
const FACES = pipe(
  array(
    object({
      family: NAME,
      style: NAME,
    }),
  ),
  check((all) => all.length <= 50_000),
);
type Face = {
  readonly family: string;
  readonly style: string;
  readonly file: () => Promise<unknown> | undefined;
};

/** The types of the browser do not know it yet. */
const asking = (): (() => Promise<unknown>) | undefined => {
  const all: typeof globalThis & { queryLocalFonts?: () => Promise<unknown> } = globalThis;
  return all.queryLocalFonts?.bind(globalThis);
};
/** Its `blob` has to be called as a part of it. */
const HasBlob = custom<{ blob: () => Promise<unknown> }>(
  (value) =>
    typeof value === 'object' &&
    value !== null &&
    'blob' in value &&
    typeof value.blob === 'function',
);
function fileAt(all: unknown, i: number): Promise<unknown> | undefined {
  const face: unknown = Array.isArray(all) ? all[i] : undefined;
  const read = safeParse(HasBlob, face);
  return read.success ? read.output.blob() : undefined;
}
let faces: readonly Face[] | undefined;

export const canAskFonts = (): boolean => asking() !== undefined && faces === undefined;
/** The names of the fonts, once they were asked for. */
export const localFonts = (): readonly string[] =>
  [...new Set((faces ?? []).map(({ family }) => family))].toSorted((a, b) => a.localeCompare(b));
/** Asks the browser, which asks the reader. `false` when it says nothing. */
export async function askFonts(): Promise<boolean> {
  try {
    const found: unknown = await asking()?.();
    const read = safeParse(FACES, found);
    if (!read.success || read.output.length === 0) return false;
    faces = read.output.map(({ family, style }, i) => ({
      family,
      style,
      file: () => fileAt(found, i),
    }));
    return true;
  } catch {
    return false;
  }
}

/** What a drawing mostly needs of a font. All looks of some would be a hundred files. */
const LOOKS = /^(?:regular|normal|book|roman|w3|bold|w6|italic|bold italic)$/iu;
export const hasLocalFont = (family: string): boolean =>
  (faces ?? []).some((face) => face.family === family);
/** The files of a font of the computer, for the drawing to bring along. */
export async function localFontFiles(family: string): Promise<readonly FontFile[]> {
  const all = (faces ?? []).filter((face) => face.family === family);
  const usual = all.filter(({ style }) => LOOKS.test(style));
  const files = (usual.length === 0 ? all.slice(0, 1) : usual).map(async ({ file }) => {
    const blob = await file();
    return blob instanceof Blob ? fontFrom(blob, family) : undefined;
  });
  const found = await Promise.all(files);
  return found.flatMap((font) => font ?? []);
}
