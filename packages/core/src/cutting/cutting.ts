/**
 * Fonts with only the letters that a drawing writes in them, so that they are small enough to go along with it. What cuts them
 * is HarfBuzz, which is loaded with the first font that is cut.
 */
import { bytesOf } from '../bytes';
import { fontAddress, fontRights, type FontFile } from '../fontFile';
import type { Diagram } from '../model';
import { lettersIn, pointsOf } from './letters';

type Program = {
  readonly memory: WebAssembly.Memory;
  readonly _initialize: () => void;
  readonly malloc: (size: number) => number;
  readonly hb_blob_create: (at: number, size: number, mode: number, a: 0, b: 0) => number;
  readonly hb_blob_get_data: (blob: number, size: 0) => number;
  readonly hb_blob_get_length: (blob: number) => number;
  readonly hb_face_create: (blob: number, index: number) => number;
  readonly hb_face_reference_blob: (face: number) => number;
  readonly hb_set_add: (set: number, one: number) => void;
  readonly hb_subset_input_create_or_fail: () => number;
  readonly hb_subset_input_set: (input: number, kind: number) => number;
  readonly hb_subset_input_set_flags: (input: number, flags: number) => void;
  readonly hb_subset_input_unicode_set: (input: number) => number;
  readonly hb_subset_or_fail: (face: number, input: number) => number;
};
const isProgram = (value: unknown): value is Program =>
  typeof value === 'object' && value !== null && 'hb_subset_or_fail' in value;

const WRITABLE = 2;
const FORMS = 6;
const NO_HINTS = 1;
/** Forms of letters that nobody asks for by name: how kana stand when a text goes down, and small letters of their own. */
const MORE_FORMS = ['palt', 'vpal', 'vkrn'];
const tagOf = (name: string): number => pointsOf(name).reduce((tag, point) => tag * 256 + point, 0);

/** One for each time: its memory only grows, and goes with it. */
async function started(): Promise<Program> {
  const { HARFBUZZ } = await import('./harfbuzz');
  const whole = new Blob([bytesOf(HARFBUZZ)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const { instance } = await WebAssembly.instantiate(await new Response(whole).arrayBuffer());
  const { exports } = instance;
  if (!isProgram(exports)) throw new Error('not the program for fonts');
  // oxlint-disable-next-line no-underscore-dangle -- its name in every program that is made without a start of its own
  exports._initialize();
  return exports;
}

function cutFont(
  hb: Program,
  font: Uint8Array,
  letters: string,
  forms: readonly string[],
): Uint8Array | undefined {
  const place = hb.malloc(font.length);
  const heap = (): Uint8Array => new Uint8Array(hb.memory.buffer);
  heap().set(font, place);
  const face = hb.hb_face_create(hb.hb_blob_create(place, font.length, WRITABLE, 0, 0), 0);
  const input = hb.hb_subset_input_create_or_fail();
  if (input === 0) return undefined;
  const all = hb.hb_subset_input_unicode_set(input);
  pointsOf(letters).forEach((point) => hb.hb_set_add(all, point));
  const kept = hb.hb_subset_input_set(input, FORMS);
  [...MORE_FORMS, ...forms].forEach((name) => hb.hb_set_add(kept, tagOf(name)));
  hb.hb_subset_input_set_flags(input, NO_HINTS);
  const cut = hb.hb_subset_or_fail(face, input);
  if (cut === 0) return undefined;
  const made = hb.hb_face_reference_blob(cut);
  const at = hb.hb_blob_get_data(made, 0);
  const bytes = heap().slice(at, at + hb.hb_blob_get_length(made));
  return bytes.length === 0 ? undefined : bytes;
}

export type CutFonts = {
  readonly diagram: Diagram;
  /** Names of fonts that are in it whole: their makers want them so, or they are packed for the web. */
  readonly whole: readonly string[];
  /** Names of those that are not in it any more, as their makers do not let them be passed on. */
  readonly left: readonly string[];
};
type Used = { readonly font: FontFile; readonly written: ReturnType<typeof lettersIn> };
const isLeft = ({ font }: Used): boolean => fontRights(font) === 'none';
/** The font with the letters, or as it is where that cannot be. */
function less(hb: Program, { font, written: { letters, forms } }: Used): FontFile {
  if (fontRights(font) !== 'cut') return font;
  // One that was cut before has no more than it had then
  const had = font.letters === undefined ? undefined : new Set(pointsOf(font.letters));
  const own = String.fromCodePoint(
    ...pointsOf(letters).filter((point) => had?.has(point) !== false),
  );
  try {
    const bytes = cutFont(hb, bytesOf(font.file.slice(font.file.indexOf(',') + 1)), own, forms);
    return bytes === undefined ? font : { ...font, letters: own, file: fontAddress(bytes) };
  } catch {
    return font;
  }
}
/** The drawing with less of its fonts, to be given to others. A font that no text is written in is left out. */
export async function cutFonts(diagram: Diagram): Promise<CutFonts> {
  const used = (diagram.fonts ?? [])
    .map((font): Used => ({ font, written: lettersIn(diagram, font.family) }))
    .filter(({ written }) => written.letters !== '');
  const given = used.filter((one) => !isLeft(one));
  let made = given.map(({ font }) => font);
  if (made.some((font) => fontRights(font) === 'cut')) {
    try {
      const hb = await started();
      made = given.map((one) => less(hb, one));
    } catch {
      // Not allowed on this page: the fonts are given whole
    }
  }
  const whole = made.filter(({ letters }) => letters === undefined).map(({ family }) => family);
  const left = used.filter(isLeft).map(({ font }) => font.family);
  return {
    diagram: { ...diagram, fonts: made.length === 0 ? undefined : made },
    whole: [...new Set(whole)],
    left: [...new Set(left)],
  };
}
